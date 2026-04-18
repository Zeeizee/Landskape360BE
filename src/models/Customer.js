import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, unique: true },
    prefix: { type: String, trim: true, maxlength: 20, default: '' },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    primaryContact: { type: String, required: true, trim: true, maxlength: 80 },
    otherContact: { type: String, trim: true, maxlength: 80, default: '' },
    nationalId: { type: String, trim: true, maxlength: 40, default: '' },
    previousBalance: { type: Number, default: 0 },
    previousBalanceType: {
      type: String,
      enum: ['payable', 'receivable'],
      default: 'payable',
    },
    address: { type: String, trim: true, maxlength: 800, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

customerSchema.index({ createdAt: -1 });
customerSchema.index({ name: 1 });

export const Customer = mongoose.model('Customer', customerSchema);
