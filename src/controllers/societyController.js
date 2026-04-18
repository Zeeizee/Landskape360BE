import { Society } from '../models/Society.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toNumber(value) {
  if (value === '' || value === null || value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function mapPayload(body, userId) {
  return {
    name: cleanText(body.name),
    contactPrimary: cleanText(body.contactPrimary),
    contactSecondary: cleanText(body.contactSecondary),
    email: cleanText(body.email).toLowerCase(),
    website: cleanText(body.website),
    address: cleanText(body.address),
    logos: {
      smallLogo: cleanText(body?.logos?.smallLogo),
      textLogo: cleanText(body?.logos?.textLogo),
    },
    stats: {
      totalArea: toNumber(body?.stats?.totalArea),
      developedArea: toNumber(body?.stats?.developedArea),
      underdevelopedArea: toNumber(body?.stats?.underdevelopedArea),
      residentialUnits: toNumber(body?.stats?.residentialUnits),
      commercialUnits: toNumber(body?.stats?.commercialUnits),
      vacantUnits: toNumber(body?.stats?.vacantUnits),
      expectedResident: toNumber(body?.stats?.expectedResident),
      employees: toNumber(body?.stats?.employees),
      managementStaff: toNumber(body?.stats?.managementStaff),
      totalGates: toNumber(body?.stats?.totalGates),
      entryGates: toNumber(body?.stats?.entryGates),
      exitGates: toNumber(body?.stats?.exitGates),
    },
    updatedBy: userId,
  };
}

function toResponse(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    contactPrimary: doc.contactPrimary,
    contactSecondary: doc.contactSecondary,
    email: doc.email,
    website: doc.website,
    address: doc.address,
    logos: {
      smallLogo: doc.logos?.smallLogo || '',
      textLogo: doc.logos?.textLogo || '',
    },
    stats: {
      totalArea: doc.stats?.totalArea ?? 0,
      developedArea: doc.stats?.developedArea ?? 0,
      underdevelopedArea: doc.stats?.underdevelopedArea ?? 0,
      residentialUnits: doc.stats?.residentialUnits ?? 0,
      commercialUnits: doc.stats?.commercialUnits ?? 0,
      vacantUnits: doc.stats?.vacantUnits ?? 0,
      expectedResident: doc.stats?.expectedResident ?? 0,
      employees: doc.stats?.employees ?? 0,
      managementStaff: doc.stats?.managementStaff ?? 0,
      totalGates: doc.stats?.totalGates ?? 0,
      entryGates: doc.stats?.entryGates ?? 0,
      exitGates: doc.stats?.exitGates ?? 0,
    },
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const listSocieties = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 10);
  const skip = (page - 1) * limit;
  const q = cleanText(req.query.q);

  const filter = q ? { name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } } : {};

  const [items, total] = await Promise.all([
    Society.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Society.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      items: items.map(toResponse),
      pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    },
  });
});

export const listSocietyOptions = asyncHandler(async (_req, res) => {
  const rows = await Society.find({}).sort({ name: 1 }).select('_id name').lean();
  res.json({
    success: true,
    data: {
      items: rows.map((row) => ({ id: row._id.toString(), name: row.name })),
    },
  });
});

export const getSocietyById = asyncHandler(async (req, res) => {
  const doc = await Society.findById(req.params.id).lean();
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Society not found' });
  }
  res.json({ success: true, data: { society: toResponse(doc) } });
});

export const createSociety = asyncHandler(async (req, res) => {
  const payload = mapPayload(req.body, req.user._id || req.user.id);
  payload.createdBy = req.user._id || req.user.id;

  const exists = await Society.findOne({ name: payload.name }).select('_id').lean();
  if (exists) {
    return res.status(409).json({ success: false, message: 'Society with this name already exists' });
  }

  const created = await Society.create(payload);
  res.status(201).json({ success: true, data: { society: toResponse(created) } });
});

export const updateSociety = asyncHandler(async (req, res) => {
  const payload = mapPayload(req.body, req.user._id || req.user.id);

  const nameConflict = await Society.findOne({
    _id: { $ne: req.params.id },
    name: payload.name,
  })
    .select('_id')
    .lean();
  if (nameConflict) {
    return res.status(409).json({ success: false, message: 'Society with this name already exists' });
  }

  const updated = await Society.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true }).lean();
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Society not found' });
  }

  res.json({ success: true, data: { society: toResponse(updated) } });
});

export const deleteSociety = asyncHandler(async (req, res) => {
  const deleted = await Society.findByIdAndDelete(req.params.id).select('_id').lean();
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'Society not found' });
  }
  res.json({ success: true, message: 'Society deleted' });
});
