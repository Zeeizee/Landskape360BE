import mongoose from 'mongoose';

const purchaseSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, unique: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    plotId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plot', default: null },
    date: { type: Date, required: true },
    /** Supplier previous balance at save time (for display/audit). */
    supplierPreviousBalance: { type: Number, default: 0 },
    paymentType: {
      type: String,
      required: true,
      enum: ['cash', 'bank_transfer', 'cheque', 'card', 'online', 'other'],
    },
    paymentAccount: { type: String, required: true, trim: true, maxlength: 120 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    attachmentPath: { type: String, trim: true, default: '' },
    attachmentOriginalName: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

purchaseSchema.index({ createdAt: -1 });
purchaseSchema.index({ supplierId: 1 });
purchaseSchema.index({ date: -1 });

export const Purchase = mongoose.model('Purchase', purchaseSchema);
