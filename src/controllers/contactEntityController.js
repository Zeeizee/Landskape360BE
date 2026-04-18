import { asyncHandler } from '../middleware/asyncHandler.js';

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toNumber(value) {
  if (value === '' || value === null || value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapPayload(body, userId) {
  return {
    prefix: cleanText(body.prefix),
    name: cleanText(body.name),
    primaryContact: cleanText(body.primaryContact),
    otherContact: cleanText(body.otherContact),
    nationalId: cleanText(body.nationalId),
    previousBalance: toNumber(body.previousBalance),
    previousBalanceType: body.previousBalanceType === 'receivable' ? 'receivable' : 'payable',
    address: cleanText(body.address),
    updatedBy: userId,
  };
}

function toResponse(doc) {
  return {
    id: doc._id.toString(),
    code: doc.code,
    prefix: doc.prefix || '',
    name: doc.name,
    primaryContact: doc.primaryContact,
    otherContact: doc.otherContact || '',
    nationalId: doc.nationalId || '',
    previousBalance: doc.previousBalance ?? 0,
    previousBalanceType: doc.previousBalanceType || 'payable',
    address: doc.address || '',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function nextCode(Model, prefix) {
  const n = await Model.countDocuments();
  return `${prefix}-${String(n + 1).padStart(5, '0')}`;
}

export function createContactHandlers(Model, codePrefix) {
  const list = asyncHandler(async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const skip = (page - 1) * limit;
    const q = cleanText(req.query.q);

    const filter = q
      ? {
          $or: [
            { name: { $regex: escapeRegex(q), $options: 'i' } },
            { code: { $regex: escapeRegex(q), $options: 'i' } },
            { primaryContact: { $regex: escapeRegex(q), $options: 'i' } },
            { nationalId: { $regex: escapeRegex(q), $options: 'i' } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      Model.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Model.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map(toResponse),
        pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
      },
    });
  });

  const getById = asyncHandler(async (req, res) => {
    const doc = await Model.findById(req.params.id).lean();
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Record not found' });
    }
    res.json({ success: true, data: { item: toResponse(doc) } });
  });

  const create = asyncHandler(async (req, res) => {
    const userId = req.user._id || req.user.id;
    const payload = mapPayload(req.body, userId);
    payload.createdBy = userId;
    payload.code = await nextCode(Model, codePrefix);

    const created = await Model.create(payload);
    res.status(201).json({ success: true, data: { item: toResponse(created) } });
  });

  const update = asyncHandler(async (req, res) => {
    const userId = req.user._id || req.user.id;
    const payload = mapPayload(req.body, userId);

    const updated = await Model.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true }).lean();
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Record not found' });
    }

    res.json({ success: true, data: { item: toResponse(updated) } });
  });

  const remove = asyncHandler(async (req, res) => {
    const deleted = await Model.findByIdAndDelete(req.params.id).select('_id').lean();
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Record not found' });
    }
    res.json({ success: true, message: 'Deleted' });
  });

  return { list, getById, create, update, remove };
}
