import fs from 'fs';
import path from 'path';
import { Purchase } from '../models/Purchase.js';
import { Supplier } from '../models/Supplier.js';
import { Plot } from '../models/Plot.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { relativeUploadPath } from '../middleware/purchaseUpload.js';

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toNumber(value, fallback = 0) {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function nextCode() {
  const n = await Purchase.countDocuments();
  return `PUR-${String(n + 1).padStart(5, '0')}`;
}

function paymentDue(total, paid) {
  return Math.max(0, toNumber(total, 0) - toNumber(paid, 0));
}

async function toResponse(doc) {
  const supplier = doc.supplierId
    ? await Supplier.findById(doc.supplierId).select('name code prefix primaryContact previousBalance').lean()
    : null;
  let plotLabel = '';
  if (doc.plotId) {
    const plot = await Plot.findById(doc.plotId).populate('societyId', 'name').select('block plotNo societyId').lean();
    if (plot) {
      const societyName = plot.societyId?.name || '';
      plotLabel = `${plot.block} / ${plot.plotNo}${societyName ? ` — ${societyName}` : ''}`;
    }
  }

  const attachmentPublic =
    doc.attachmentPath && doc.attachmentPath.length > 0 ? `/uploads/${doc.attachmentPath}` : '';

  return {
    id: doc._id.toString(),
    code: doc.code,
    supplierId: doc.supplierId?.toString() || '',
    supplierName: supplier ? [supplier.prefix, supplier.name].filter(Boolean).join(' ').trim() : '',
    supplierCode: supplier?.code || '',
    supplierPreviousBalance: doc.supplierPreviousBalance ?? 0,
    plotId: doc.plotId ? doc.plotId.toString() : '',
    plotLabel,
    date: doc.date,
    paymentType: doc.paymentType,
    paymentAccount: doc.paymentAccount,
    totalAmount: doc.totalAmount ?? 0,
    paidAmount: doc.paidAmount ?? 0,
    paymentDue: paymentDue(doc.totalAmount, doc.paidAmount),
    description: doc.description || '',
    attachmentUrl: attachmentPublic,
    attachmentOriginalName: doc.attachmentOriginalName || '',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const listPurchases = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
  const skip = (page - 1) * limit;
  const q = cleanText(req.query.q);

  const filter = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    const suppliers = await Supplier.find({ $or: [{ name: rx }, { code: rx }] }).select('_id').lean();
    const supplierIds = suppliers.map((s) => s._id);
    filter.$or = [{ code: rx }, { supplierId: { $in: supplierIds } }];
  }

  const [rows, total] = await Promise.all([
    Purchase.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Purchase.countDocuments(filter),
  ]);

  const items = [];
  for (const doc of rows) {
    items.push(await toResponse(doc));
  }

  res.json({
    success: true,
    data: {
      items,
      pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    },
  });
});

export const getPurchaseById = asyncHandler(async (req, res) => {
  const doc = await Purchase.findById(req.params.id).lean();
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Purchase not found' });
  }
  res.json({ success: true, data: { purchase: await toResponse(doc) } });
});

function parsePurchaseBody(req) {
  return {
    supplierId: cleanText(req.body.supplierId),
    plotId: cleanText(req.body.plotId) || null,
    date: req.body.date ? new Date(req.body.date) : new Date(),
    paymentType: cleanText(req.body.paymentType),
    paymentAccount: cleanText(req.body.paymentAccount),
    totalAmount: toNumber(req.body.totalAmount, 0),
    paidAmount: toNumber(req.body.paidAmount, 0),
    description: cleanText(req.body.description),
  };
}

export const createPurchase = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  const body = parsePurchaseBody(req);

  if (!body.supplierId) {
    return res.status(400).json({ success: false, message: 'Supplier is required' });
  }
  if (!body.paymentType) {
    return res.status(400).json({ success: false, message: 'Payment type is required' });
  }
  if (!body.paymentAccount) {
    return res.status(400).json({ success: false, message: 'Payment account is required' });
  }
  if (body.totalAmount <= 0) {
    return res.status(400).json({ success: false, message: 'Total amount must be greater than zero' });
  }

  const supplier = await Supplier.findById(body.supplierId).select('previousBalance').lean();
  if (!supplier) {
    return res.status(400).json({ success: false, message: 'Invalid supplier' });
  }

  if (body.plotId) {
    const plotExists = await Plot.findById(body.plotId).select('_id').lean();
    if (!plotExists) {
      return res.status(400).json({ success: false, message: 'Invalid plot' });
    }
  }

  let attachmentPath = '';
  let attachmentOriginalName = '';
  if (req.file) {
    attachmentPath = relativeUploadPath(req.file.filename);
    attachmentOriginalName = req.file.originalname;
  }

  const payload = {
    code: await nextCode(),
    supplierId: body.supplierId,
    plotId: body.plotId || null,
    date: body.date,
    supplierPreviousBalance: supplier.previousBalance ?? 0,
    paymentType: body.paymentType,
    paymentAccount: body.paymentAccount,
    totalAmount: body.totalAmount,
    paidAmount: body.paidAmount,
    description: body.description,
    attachmentPath,
    attachmentOriginalName,
    createdBy: userId,
    updatedBy: userId,
  };

  const created = await Purchase.create(payload);
  const doc = created.toObject();
  res.status(201).json({ success: true, data: { purchase: await toResponse(doc) } });
});

export const updatePurchase = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  const body = parsePurchaseBody(req);

  const existing = await Purchase.findById(req.params.id).lean();
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Purchase not found' });
  }

  if (!body.supplierId) {
    return res.status(400).json({ success: false, message: 'Supplier is required' });
  }
  const supplier = await Supplier.findById(body.supplierId).select('previousBalance').lean();
  if (!supplier) {
    return res.status(400).json({ success: false, message: 'Invalid supplier' });
  }
  if (body.plotId) {
    const plotExists = await Plot.findById(body.plotId).select('_id').lean();
    if (!plotExists) {
      return res.status(400).json({ success: false, message: 'Invalid plot' });
    }
  }

  let attachmentPath = existing.attachmentPath || '';
  let attachmentOriginalName = existing.attachmentOriginalName || '';

  if (req.file) {
    if (existing.attachmentPath) {
      const oldAbs = path.join(process.cwd(), 'uploads', existing.attachmentPath);
      try {
        fs.unlinkSync(oldAbs);
      } catch {
        /* ignore */
      }
    }
    attachmentPath = relativeUploadPath(req.file.filename);
    attachmentOriginalName = req.file.originalname;
  }

  const payload = {
    supplierId: body.supplierId,
    plotId: body.plotId || null,
    date: body.date,
    supplierPreviousBalance: supplier.previousBalance ?? 0,
    paymentType: body.paymentType,
    paymentAccount: body.paymentAccount,
    totalAmount: body.totalAmount,
    paidAmount: body.paidAmount,
    description: body.description,
    attachmentPath,
    attachmentOriginalName,
    updatedBy: userId,
  };

  if (body.totalAmount <= 0) {
    return res.status(400).json({ success: false, message: 'Total amount must be greater than zero' });
  }

  const updated = await Purchase.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true }).lean();
  res.json({ success: true, data: { purchase: await toResponse(updated) } });
});

export const deletePurchase = asyncHandler(async (req, res) => {
  const existing = await Purchase.findById(req.params.id).lean();
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Purchase not found' });
  }
  if (existing.attachmentPath) {
    const abs = path.join(process.cwd(), 'uploads', existing.attachmentPath);
    try {
      fs.unlinkSync(abs);
    } catch {
      /* ignore */
    }
  }
  await Purchase.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Purchase deleted' });
});
