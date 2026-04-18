import mongoose from 'mongoose';

const numberField = { type: Number, default: 0, min: 0 };

const societySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120, unique: true },
    contactPrimary: { type: String, trim: true, maxlength: 40, default: '' },
    contactSecondary: { type: String, trim: true, maxlength: 40, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 120, default: '' },
    website: { type: String, trim: true, maxlength: 200, default: '' },
    address: { type: String, trim: true, maxlength: 400, default: '' },
    logos: {
      smallLogo: { type: String, trim: true, default: '' },
      textLogo: { type: String, trim: true, default: '' },
    },
    stats: {
      totalArea: numberField,
      developedArea: numberField,
      underdevelopedArea: numberField,
      residentialUnits: numberField,
      commercialUnits: numberField,
      vacantUnits: numberField,
      expectedResident: numberField,
      employees: numberField,
      managementStaff: numberField,
      totalGates: numberField,
      entryGates: numberField,
      exitGates: numberField,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

societySchema.index({ name: 1 }, { unique: true });
societySchema.index({ createdAt: -1 });

export const Society = mongoose.model('Society', societySchema);
