import mongoose from 'mongoose';
import { DRAW_STATUS } from '../config/constants.js';
import { serializeDecimalFields } from '../utils/decimal.js';

const participantSnapshotSchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
    },
    memberNumber: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    eligibilityReason: { type: String, trim: true, default: 'ELIGIBLE' },
    wheelIndex: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const excludedSnapshotSchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
    },
    memberNumber: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    exclusionReason: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const drawSessionSchema = new mongoose.Schema(
  {
    drawSessionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    schemeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scheme',
      required: true,
      index: true,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    cycleNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(DRAW_STATUS),
      default: DRAW_STATUS.INITIALIZED,
    },
    participantSnapshot: {
      type: [participantSnapshotSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'participantSnapshot must contain at least one eligible member',
      },
    },
    excludedSnapshot: {
      type: [excludedSnapshotSchema],
      default: [],
    },
    serverSeedHash: {
      type: String,
      required: true,
    },
    serverSeedRevealed: {
      type: String,
      required: true,
    },
    winner: {
      memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
      memberNumber: { type: String, required: true },
      fullName: { type: String, required: true },
      wheelIndex: { type: Number, required: true, min: 0 },
      prizeAmount: { type: mongoose.Schema.Types.Decimal128, required: true },
    },
    verificationHash: {
      type: String,
      required: true,
    },
    initializedAt: {
      type: Date,
      required: true,
    },
    finalizedAt: {
      type: Date,
      required: true,
    },
    isImmutable: {
      type: Boolean,
      default: true,
    },
    cancellationRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DrawCancellationRequest',
      default: null,
    },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  {
    timestamps: true,
    collection: 'draw_sessions',
    toJSON: {
      transform(_doc, ret) {
        if (ret.winner) {
          serializeDecimalFields(ret.winner, ['prizeAmount']);
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Anti-Respin DB Lock: at most ONE INITIALIZED or FINALIZED draw per (schemeId, cycleNumber)
drawSessionSchema.index(
  { schemeId: 1, cycleNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: [DRAW_STATUS.INITIALIZED, DRAW_STATUS.FINALIZED] },
    },
  }
);

drawSessionSchema.index({ schemeId: 1, idempotencyKey: 1 }, { unique: true });
drawSessionSchema.index({ hostId: 1, finalizedAt: -1 });

// Hard immutability guards on finalized draw records
function rejectDelete() {
  throw new Error('IMMUTABLE_RECORD: draw_sessions records cannot be deleted');
}

for (const hook of ['deleteOne', 'deleteMany', 'findOneAndDelete']) {
  drawSessionSchema.pre(hook, rejectDelete);
}

const ALLOWED_CANCELLATION_FIELDS = new Set([
  'status',
  'cancellationRequestId',
  'cancelledAt',
  'cancelledBy',
  'updatedAt',
]);

function guardQueryUpdate() {
  const opts = this.getOptions ? this.getOptions() : {};
  const update = this.getUpdate ? this.getUpdate() : {};
  if (!opts.allowCancellationTransition) {
    throw new Error(
      'IMMUTABLE_RECORD: Finalized draw_sessions cannot be updated directly'
    );
  }
  const setFields = Object.keys(update.$set || {});
  const topFields = Object.keys(update).filter((k) => !k.startsWith('$'));
  const allModified = [...setFields, ...topFields];
  const hasDisallowed = allModified.some((f) => !ALLOWED_CANCELLATION_FIELDS.has(f));
  if (hasDisallowed || update.$set?.status !== DRAW_STATUS.CANCELLED) {
    throw new Error(
      'IMMUTABLE_RECORD: Cancellation transition may only mark status=CANCELLED and cancellation metadata'
    );
  }
}

for (const hook of ['updateOne', 'updateMany', 'findOneAndUpdate']) {
  drawSessionSchema.pre(hook, guardQueryUpdate);
}

drawSessionSchema.pre('save', function guardDocumentSave(next) {
  if (this.isNew) return next();
  if (!this.isImmutable) return next();

  if (this.$locals?.allowCancellationTransition === true) {
    const modified = this.modifiedPaths();
    const disallowed = modified.filter((p) => !ALLOWED_CANCELLATION_FIELDS.has(p));
    if (disallowed.length === 0 && this.status === DRAW_STATUS.CANCELLED) {
      return next();
    }
  }

  return next(
    new Error('IMMUTABLE_RECORD: Finalized draw_sessions document cannot be modified')
  );
});

export const DrawSession = mongoose.model('DrawSession', drawSessionSchema);
