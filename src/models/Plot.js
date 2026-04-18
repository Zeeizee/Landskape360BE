import mongoose from 'mongoose';

const PLOT_STATUSES = ['available', 'reserved', 'booked', 'sold'];

const plotSchema = new mongoose.Schema(
  {
    societyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Society', required: true, index: true },
    block: { type: String, required: true, trim: true, maxlength: 20 },
    plotNo: { type: String, required: true, trim: true, maxlength: 40 },
    plotTypeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Definition', default: null, index: true },
    plotCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Definition', default: null, index: true },
    constructionStatusId: { type: mongoose.Schema.Types.ObjectId, ref: 'Definition', default: null, index: true },
    salientFeatureIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Definition', default: [] }],
    status: { type: String, enum: PLOT_STATUSES, default: 'available', index: true },
    revisionNo: { type: Number, min: 1, default: 1 },
    sizeLabel: { type: String, trim: true, maxlength: 60, default: '' },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

plotSchema.index({ societyId: 1, block: 1, plotNo: 1 }, { unique: true });
plotSchema.index({ societyId: 1, status: 1, block: 1, plotNo: 1 });

export { PLOT_STATUSES };
export const Plot = mongoose.model('Plot', plotSchema);
