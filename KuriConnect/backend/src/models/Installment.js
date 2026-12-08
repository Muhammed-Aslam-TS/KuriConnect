import mongoose from 'mongoose';
import { PAYMENT_STATUS } from '../config/constants.js';
import { serializeDecimalFields } from '../utils/decimal.js';

const installmentSchema = new mongoose.Schema(
  {
    schemeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scheme',
      required: true,
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
    },
    cycleNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    amountDue: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    amountPaid: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: '0.00',
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.UNPAID,
    },
    paidAt: { type: Date },
    receiptReference: { type: String, trim: true, default: '' },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'installments',
    toJSON: {
      transform(_doc, ret) {
        return serializeDecimalFields(ret, ['amountDue', 'amountPaid']);
      },
    },
  }
);

installmentSchema.index({ schemeId: 1, cycleNumber: 1, memberId: 1 }, { unique: true });
installmentSchema.index({ memberId: 1, paymentStatus: 1 });

export const Installment = mongoose.model('Installment', installmentSchema);
