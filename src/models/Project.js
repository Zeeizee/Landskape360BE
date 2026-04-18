import mongoose from 'mongoose';

const plotDetailLineSchema = new mongoose.Schema(
  {
    plotPropertyNo: { type: String, trim: true, maxlength: 120, default: '' },
    plotTypeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Definition', default: null },
    plotCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Definition', default: null },
    constructionStatusId: { type: mongoose.Schema.Types.ObjectId, ref: 'Definition', default: null },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, unique: true },
    projectType: {
      type: String,
      required: true,
      enum: ['only_service', 'service_with_costing'],
    },
    date: { type: Date, required: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    contactName: { type: String, trim: true, maxlength: 120, default: '' },
    contactNo: { type: String, trim: true, maxlength: 40, default: '' },
    address: { type: String, trim: true, maxlength: 500, default: '' },
    description: { type: String, trim: true, maxlength: 5000, default: '' },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'cancelled'],
      default: 'pending',
    },
    /** Set when projectType is only_service */
    plotPropertyNo: { type: String, trim: true, maxlength: 120, default: '' },
    /** Set when projectType is service_with_costing */
    plotDetails: { type: [plotDetailLineSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

projectSchema.index({ createdAt: -1 });
projectSchema.index({ date: -1 });
projectSchema.index({ projectType: 1 });

export const Project = mongoose.model('Project', projectSchema);
