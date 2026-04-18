import mongoose from 'mongoose';
import { Plot } from '../models/Plot.js';
import { Society } from '../models/Society.js';
import { Definition } from '../models/Definition.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function oid(value) {
  return mongoose.isValidObjectId(value) ? new mongoose.Types.ObjectId(value) : null;
}

function toResponse(doc) {
  return {
    id: doc._id.toString(),
    societyId: doc.societyId?._id ? doc.societyId._id.toString() : doc.societyId?.toString?.() || '',
    societyName: doc.societyId?.name || '',
    block: doc.block,
    plotNo: doc.plotNo,
    plotType: doc.plotTypeId
      ? { id: doc.plotTypeId._id.toString(), name: doc.plotTypeId.name }
      : { id: '', name: '' },
    plotCategory: doc.plotCategoryId
      ? { id: doc.plotCategoryId._id.toString(), name: doc.plotCategoryId.name }
      : { id: '', name: '' },
    constructionStatus: doc.constructionStatusId
      ? { id: doc.constructionStatusId._id.toString(), name: doc.constructionStatusId.name }
      : { id: '', name: '' },
    salientFeatures: (doc.salientFeatureIds || []).map((x) => ({ id: x._id.toString(), name: x.name })),
    status: doc.status,
    revisionNo: doc.revisionNo,
    sizeLabel: doc.sizeLabel || '',
    notes: doc.notes || '',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function assertSocietyExists(societyId) {
  const found = await Society.findById(societyId).select('_id').lean();
  return !!found;
}

function mapPayload(body, user) {
  return {
    societyId: oid(body.societyId),
    block: cleanText(body.block),
    plotNo: cleanText(body.plotNo),
    plotTypeId: oid(body.plotTypeId),
    plotCategoryId: oid(body.plotCategoryId),
    constructionStatusId: oid(body.constructionStatusId),
    salientFeatureIds: Array.isArray(body.salientFeatureIds)
      ? body.salientFeatureIds.map(oid).filter(Boolean)
      : [],
    status: cleanText(body.status).toLowerCase() || 'available',
    revisionNo: Math.max(Number(body.revisionNo) || 1, 1),
    sizeLabel: cleanText(body.sizeLabel),
    notes: cleanText(body.notes),
    updatedBy: user._id || user.id,
  };
}

export const listPlots = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
  const skip = (page - 1) * limit;
  const q = cleanText(req.query.q);
  const societyId = oid(req.query.societyId);
  const status = cleanText(req.query.status).toLowerCase();
  const block = cleanText(req.query.block);

  const filter = {};
  if (societyId) filter.societyId = societyId;
  if (status) filter.status = status;
  if (block) filter.block = block;
  if (q) {
    filter.$or = [{ plotNo: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }, { block: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }];
  }

  const [items, total] = await Promise.all([
    Plot.find(filter)
      .sort({ block: 1, plotNo: 1 })
      .skip(skip)
      .limit(limit)
      .populate('societyId', 'name')
      .populate('plotTypeId', 'name')
      .populate('plotCategoryId', 'name')
      .populate('constructionStatusId', 'name')
      .populate('salientFeatureIds', 'name')
      .lean(),
    Plot.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      items: items.map(toResponse),
      pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    },
  });
});

export const getPlotById = asyncHandler(async (req, res) => {
  const doc = await Plot.findById(req.params.id)
    .populate('societyId', 'name')
    .populate('plotTypeId', 'name')
    .populate('plotCategoryId', 'name')
    .populate('constructionStatusId', 'name')
    .populate('salientFeatureIds', 'name')
    .lean();

  if (!doc) {
    return res.status(404).json({ success: false, message: 'Plot not found' });
  }
  res.json({ success: true, data: { plot: toResponse(doc) } });
});

export const createPlot = asyncHandler(async (req, res) => {
  const payload = mapPayload(req.body, req.user);
  payload.createdBy = req.user._id || req.user.id;

  if (!payload.societyId) {
    return res.status(400).json({ success: false, message: 'Valid society is required' });
  }
  const societyExists = await assertSocietyExists(payload.societyId);
  if (!societyExists) {
    return res.status(404).json({ success: false, message: 'Society not found' });
  }

  const duplicate = await Plot.findOne({
    societyId: payload.societyId,
    block: payload.block,
    plotNo: payload.plotNo,
  })
    .select('_id')
    .lean();
  if (duplicate) {
    return res.status(409).json({ success: false, message: 'Plot already exists in this block' });
  }

  const created = await Plot.create(payload);
  const populated = await Plot.findById(created._id)
    .populate('societyId', 'name')
    .populate('plotTypeId', 'name')
    .populate('plotCategoryId', 'name')
    .populate('constructionStatusId', 'name')
    .populate('salientFeatureIds', 'name')
    .lean();

  res.status(201).json({ success: true, data: { plot: toResponse(populated) } });
});

export const updatePlot = asyncHandler(async (req, res) => {
  const payload = mapPayload(req.body, req.user);

  if (!payload.societyId) {
    return res.status(400).json({ success: false, message: 'Valid society is required' });
  }
  const societyExists = await assertSocietyExists(payload.societyId);
  if (!societyExists) {
    return res.status(404).json({ success: false, message: 'Society not found' });
  }

  const duplicate = await Plot.findOne({
    _id: { $ne: req.params.id },
    societyId: payload.societyId,
    block: payload.block,
    plotNo: payload.plotNo,
  })
    .select('_id')
    .lean();
  if (duplicate) {
    return res.status(409).json({ success: false, message: 'Plot already exists in this block' });
  }

  const updated = await Plot.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true })
    .populate('societyId', 'name')
    .populate('plotTypeId', 'name')
    .populate('plotCategoryId', 'name')
    .populate('constructionStatusId', 'name')
    .populate('salientFeatureIds', 'name')
    .lean();

  if (!updated) {
    return res.status(404).json({ success: false, message: 'Plot not found' });
  }
  res.json({ success: true, data: { plot: toResponse(updated) } });
});

export const deletePlot = asyncHandler(async (req, res) => {
  const deleted = await Plot.findByIdAndDelete(req.params.id).select('_id').lean();
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'Plot not found' });
  }
  res.json({ success: true, message: 'Plot deleted' });
});

export const listDefinitionOptionsForPlots = asyncHandler(async (_req, res) => {
  const rows = await Definition.find({ isActive: true, group: { $in: ['plotType', 'plotCategory', 'constructionStatus', 'salientFeature'] } })
    .sort({ group: 1, sortOrder: 1, name: 1 })
    .lean();
  const grouped = {
    plotType: [],
    plotCategory: [],
    constructionStatus: [],
    salientFeature: [],
  };
  for (const x of rows) {
    grouped[x.group].push({ id: x._id.toString(), name: x.name });
  }
  res.json({ success: true, data: grouped });
});
