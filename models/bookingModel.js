import { model, Schema } from 'mongoose';

const bookingSchema = new Schema(
  {
    tour: {
      type: Schema.Types.ObjectId,
      ref: 'Tour',
      required: [true, 'A booking must belong to a tour.'],
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A booking must belong to a user.'],
    },
    assignedGuide: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A booking must have an assigned guide.'],
    },
    startDate: {
      type: Date,
      required: [true, 'A booking must include a tour departure date.'],
    },
    price: {
      type: Number,
      required: [true, 'A booking must have a price.'],
    },
    guests: {
      type: Number,
      min: 1,
      default: 1,
    },
    paid: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled'],
      default: 'pending',
    },
    guideRejectionRequest: {
      reason: {
        type: String,
        trim: true,
        maxlength: 500,
      },
      status: {
        type: String,
        enum: ['pending', 'approved', 'declined'],
      },
      requestedAt: Date,
      reviewedAt: Date,
      reviewedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    },
    bookedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

bookingSchema.index({ user: 1, tour: 1, startDate: 1 }, { unique: true });
bookingSchema.index({ tour: 1, startDate: 1, status: 1 });

export default model('Booking', bookingSchema);
