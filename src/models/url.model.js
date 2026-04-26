const mongoose = require('mongoose');

const clickSchema = new mongoose.Schema({
  timestamp: { type: Date, default: Date.now },
  ip: String,
  userAgent: String,
  referer: String,
  country: String,
}, { _id: false });

const urlSchema = new mongoose.Schema(
  {
    originalUrl: {
      type: String,
      required: true,
      trim: true,
    },
    shortCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true,
    },
    customAlias: {
      type: String,
      default: null,
    },
    clicks: {
      type: Number,
      default: 0,
    },
    clickHistory: {
      type: [clickSchema],
      default: [],
      select: false, // Don't return by default
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    expiresAt: {
      type: Date,
      default: () => {
        const days = parseInt(process.env.DEFAULT_TTL_DAYS) || 30;
        return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      },
    },
    createdBy: {
      type: String,
      default: 'anonymous',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: short URL
urlSchema.virtual('shortUrl').get(function () {
  return `${process.env.BASE_URL || 'http://localhost:3000'}/${this.shortCode}`;
});

// Index for TTL auto-expiry via MongoDB
urlSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Index for analytics queries
urlSchema.index({ createdAt: -1 });
urlSchema.index({ clicks: -1 });

module.exports = mongoose.model('Url', urlSchema);
