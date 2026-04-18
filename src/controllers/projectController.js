import mongoose from 'mongoose';
import { Project } from '../models/Project.js';
import { Definition } from '../models/Definition.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function nextCode() {
  const n = await Project.countDocuments();
  return `PRJ-${String(n + 1).padStart(5, '0')}`;
}

function isMongoId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

async function assertDefinition(id, group) {
  if (!id) return null;
  if (!isMongoId(id)) return `Invalid ${group} id`;
  const doc = await Definition.findById(id).select('group').lean();
  if (!doc || doc.group !== group) return `Invalid ${group} reference`;
  return null;
}

const PROJECT_TYPE_LABELS = {
  only_service: 'Only Service',
  service_with_costing: 'Service With Costing',
};

function refLabel(doc) {
  if (!doc) return { id: '', name: '' };
  return { id: doc._id.toString(), name: doc.name || '' };
}

async function resolvePlotDetailLine(line) {
  const [pt, pc, cs] = await Promise.all([
    line.plotTypeId ? Definition.findById(line.plotTypeId).select('name').lean() : null,
    line.plotCategoryId ? Definition.findById(line.plotCategoryId).select('name').lean() : null,
    line.constructionStatusId ? Definition.findById(line.constructionStatusId).select('name').lean() : null,
  ]);
  return {
    plotPropertyNo: line.plotPropertyNo || '',
    plotType: refLabel(pt),
    plotCategory: refLabel(pc),
    constructionStatus: refLabel(cs),
  };
}

async function toResponse(doc) {
  const projectTypeLabel = PROJECT_TYPE_LABELS[doc.projectType] || doc.projectType;
  let plotDetailsResolved = [];
  if (doc.projectType === 'service_with_costing' && Array.isArray(doc.plotDetails)) {
    plotDetailsResolved = await Promise.all(doc.plotDetails.map((line) => resolvePlotDetailLine(line)));
  }

  let plotSummary = '';
  if (doc.projectType === 'only_service') {
    plotSummary = doc.plotPropertyNo || '';
  } else if (plotDetailsResolved.length) {
    plotSummary = plotDetailsResolved.map((r) => r.plotPropertyNo).filter(Boolean).join(', ');
  }

  return {
    id: doc._id.toString(),
    code: doc.code,
    projectType: doc.projectType,
    projectTypeLabel,
    date: doc.date,
    name: doc.name,
    contactName: doc.contactName || '',
    contactNo: doc.contactNo || '',
    address: doc.address || '',
    description: doc.description || '',
    status: doc.status,
    plotPropertyNo: doc.plotPropertyNo || '',
    plotDetails: plotDetailsResolved,
    plotSummary,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function parsePlotDetails(body) {
  const raw = body.plotDetails;
  if (!raw) return [];
  if (!Array.isArray(raw)) return [];
  return raw.map((row) => ({
    plotPropertyNo: cleanText(row?.plotPropertyNo),
    plotTypeId: cleanText(row?.plotTypeId) || null,
    plotCategoryId: cleanText(row?.plotCategoryId) || null,
    constructionStatusId: cleanText(row?.constructionStatusId) || null,
  }));
}

/**
 * Validates payload by project type:
 * - only_service: single plotPropertyNo required; plotDetails cleared server-side
 * - service_with_costing: at least one detail row with plotPropertyNo; definition refs optional but validated if present
 */
async function validateAndNormalizeBody(body, { isUpdate }) {
  const projectType = cleanText(body.projectType);
  if (!['only_service', 'service_with_costing'].includes(projectType)) {
    return { error: 'projectType must be only_service or service_with_costing' };
  }

  const name = cleanText(body.name);
  if (!name) return { error: 'Project name is required' };

  const dateRaw = body.date;
  const date = dateRaw ? new Date(dateRaw) : null;
  if (!date || Number.isNaN(date.getTime())) return { error: 'Valid date is required' };

  const status = cleanText(body.status) || 'pending';
  if (!['pending', 'in_progress', 'completed', 'cancelled'].includes(status)) {
    return { error: 'Invalid status' };
  }

  const contactName = cleanText(body.contactName);
  const contactNo = cleanText(body.contactNo);
  const address = cleanText(body.address);
  const description = cleanText(body.description);

  if (projectType === 'only_service') {
    const plotPropertyNo = cleanText(body.plotPropertyNo);
    if (!plotPropertyNo) return { error: 'Plot/Property No. is required for Only Service' };
    return {
      value: {
        projectType,
        date,
        name,
        contactName,
        contactNo,
        address,
        description,
        status,
        plotPropertyNo,
        plotDetails: [],
      },
    };
  }

  const plotDetails = parsePlotDetails(body);
  if (plotDetails.length === 0) {
    return { error: 'At least one plot/property detail row is required for Service With Costing' };
  }
  for (let i = 0; i < plotDetails.length; i++) {
    if (!plotDetails[i].plotPropertyNo) {
      return { error: `Plot/Property No. is required on row ${i + 1}` };
    }
    const e1 = await assertDefinition(plotDetails[i].plotTypeId, 'plotType');
    if (e1) return { error: e1 };
    const e2 = await assertDefinition(plotDetails[i].plotCategoryId, 'plotCategory');
    if (e2) return { error: e2 };
    const e3 = await assertDefinition(plotDetails[i].constructionStatusId, 'constructionStatus');
    if (e3) return { error: e3 };
  }

  return {
    value: {
      projectType,
      date,
      name,
      contactName,
      contactNo,
      address,
      description,
      status,
      plotPropertyNo: '',
      plotDetails,
    },
  };
}

export const listProjects = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
  const skip = (page - 1) * limit;
  const q = cleanText(req.query.q);

  const filter = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [
      { name: rx },
      { code: rx },
      { plotPropertyNo: rx },
      { contactName: rx },
      { contactNo: rx },
      { 'plotDetails.plotPropertyNo': rx },
    ];
  }

  const [rows, total] = await Promise.all([
    Project.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Project.countDocuments(filter),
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

export const getProjectById = asyncHandler(async (req, res) => {
  const doc = await Project.findById(req.params.id).lean();
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Project not found' });
  }
  res.json({ success: true, data: { project: await toResponse(doc) } });
});

export const createProject = asyncHandler(async (req, res) => {
  const parsed = await validateAndNormalizeBody(req.body, { isUpdate: false });
  if (parsed.error) {
    return res.status(400).json({ success: false, message: parsed.error });
  }

  const code = await nextCode();
  const payload = {
    ...parsed.value,
    code,
    createdBy: req.user._id || req.user.id,
    updatedBy: req.user._id || req.user.id,
  };

  const created = await Project.create(payload);
  res.status(201).json({ success: true, data: { project: await toResponse(created.toObject()) } });
});

export const updateProject = asyncHandler(async (req, res) => {
  const doc = await Project.findById(req.params.id);
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Project not found' });
  }

  const parsed = await validateAndNormalizeBody(req.body, { isUpdate: true });
  if (parsed.error) {
    return res.status(400).json({ success: false, message: parsed.error });
  }

  Object.assign(doc, parsed.value, { updatedBy: req.user._id || req.user.id });
  await doc.save();

  res.json({ success: true, data: { project: await toResponse(doc.toObject()) } });
});

export const deleteProject = asyncHandler(async (req, res) => {
  const doc = await Project.findByIdAndDelete(req.params.id);
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Project not found' });
  }
  res.json({ success: true, message: 'Project deleted' });
});
