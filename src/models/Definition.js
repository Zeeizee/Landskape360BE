import mongoose from 'mongoose';

export const DEFINITION_GROUPS = ['plotType', 'plotCategory', 'constructionStatus', 'salientFeature'];

const definitionSchema = new mongoose.Schema(
  {
    group: { type: String, enum: DEFINITION_GROUPS, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    value: { type: String, trim: true, maxlength: 80, default: '' },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

definitionSchema.index({ group: 1, name: 1 }, { unique: true });
definitionSchema.index({ group: 1, sortOrder: 1, name: 1 });

export const Definition = mongoose.model('Definition', definitionSchema);
