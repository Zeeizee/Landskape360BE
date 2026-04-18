import { DEFINITION_GROUPS, Definition } from '../models/Definition.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toResponse(doc) {
  return {
    id: doc._id.toString(),
    group: doc.group,
    name: doc.name,
    value: doc.value || '',
    description: doc.description || '',
    isActive: !!doc.isActive,
    sortOrder: doc.sortOrder ?? 0,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const listDefinitionGroups = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: { groups: DEFINITION_GROUPS } });
});

export const listDefinitions = asyncHandler(async (req, res) => {
  const group = cleanText(req.query.group);
  const q = cleanText(req.query.q);
  const includeInactive = String(req.query.includeInactive || '') === 'true';
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 10);
  const skip = (page - 1) * limit;

  const filter = {};
  if (group) filter.group = group;
  if (!includeInactive) filter.isActive = true;
  if (q) filter.name = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };

  const [rows, total] = await Promise.all([
    Definition.find(filter).sort({ group: 1, sortOrder: 1, name: 1 }).skip(skip).limit(limit).lean(),
    Definition.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data: {
      items: rows.map(toResponse),
      pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    },
  });
});

export const createDefinition = asyncHandler(async (req, res) => {
  const payload = {
    group: req.body.group,
    name: cleanText(req.body.name),
    value: cleanText(req.body.value),
    description: cleanText(req.body.description),
    isActive: req.body.isActive !== false,
    sortOrder: Number.isFinite(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : 0,
    createdBy: req.user._id || req.user.id,
    updatedBy: req.user._id || req.user.id,
  };

  const exists = await Definition.findOne({ group: payload.group, name: payload.name }).select('_id').lean();
  if (exists) {
    return res.status(409).json({ success: false, message: 'Definition already exists in this group' });
  }

  const created = await Definition.create(payload);
  res.status(201).json({ success: true, data: { item: toResponse(created) } });
});

export const updateDefinition = asyncHandler(async (req, res) => {
  const payload = {
    group: req.body.group,
    name: cleanText(req.body.name),
    value: cleanText(req.body.value),
    description: cleanText(req.body.description),
    isActive: req.body.isActive !== false,
    sortOrder: Number.isFinite(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : 0,
    updatedBy: req.user._id || req.user.id,
  };

  const conflict = await Definition.findOne({
    _id: { $ne: req.params.id },
    group: payload.group,
    name: payload.name,
  })
    .select('_id')
    .lean();
  if (conflict) {
    return res.status(409).json({ success: false, message: 'Definition already exists in this group' });
  }

  const updated = await Definition.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true }).lean();
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Definition not found' });
  }
  res.json({ success: true, data: { item: toResponse(updated) } });
});

export const deleteDefinition = asyncHandler(async (req, res) => {
  const deleted = await Definition.findByIdAndDelete(req.params.id).select('_id').lean();
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'Definition not found' });
  }
  res.json({ success: true, message: 'Definition deleted' });
});
