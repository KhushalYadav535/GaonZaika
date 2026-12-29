const mongoose = require('mongoose');

const zoneSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  },
  description: {
    type: String,
    default: '',
    trim: true,
  },
  city: {
    type: String,
    default: '',
    trim: true,
  },
  state: {
    type: String,
    default: '',
    trim: true,
  },
  // GeoJSON Point: [longitude, latitude]
  center: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coords) =>
          Array.isArray(coords) &&
          coords.length === 2 &&
          coords.every((n) => typeof n === 'number' && Number.isFinite(n)) &&
          coords[0] >= -180 && coords[0] <= 180 &&
          coords[1] >= -90 && coords[1] <= 90,
        message: 'Center coordinates must be valid [longitude, latitude]',
      },
    },
  },
  radiusKm: {
    type: Number,
    required: true,
    default: 5,
    min: 0.5,
    max: 50,
  },
  // Optional custom polygon boundary [[[lng, lat], ...]] for Zomato/Swiggy road-snapped zones
  polygon: {
    type: {
      type: String,
      enum: ['Polygon'],
    },
    coordinates: {
      type: [[[Number]]],
      default: undefined,
    },
  },
  color: {
    type: String,
    default: '#FC8019',
  },
  // Zomato/Swiggy hyperlocal launch lifecycle
  status: {
    type: String,
    enum: ['draft', 'coming_soon', 'live', 'paused'],
    default: 'draft',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  settings: {
    // Independent Zomato / Swiggy Instamart style service switches & radii
    foodEnabled: { type: Boolean, default: true },
    martEnabled: { type: Boolean, default: true },
    foodRadiusKm: { type: Number, default: null, min: 0.5, max: 50 },
    martRadiusKm: { type: Number, default: null, min: 0.5, max: 50 },
    baseDeliveryFee: { type: Number, default: 20, min: 0 },
    freeDeliveryThreshold: { type: Number, default: 0, min: 0 },
    minOrderAmount: { type: Number, default: 100, min: 0 },
    surgeFee: { type: Number, default: 0, min: 0 },
    isRainModeActive: { type: Boolean, default: false },
    peakHoursActive: { type: Boolean, default: false },
    estimatedMinMins: { type: Number, default: 25, min: 5 },
    estimatedMaxMins: { type: Number, default: 40, min: 10 },
    openTime: { type: String, default: '08:00' },
    closeTime: { type: String, default: '22:30' },
    targetRestaurants: { type: Number, default: 3, min: 1 },
    targetRiders: { type: Number, default: 2, min: 1 },
  },
  waitlistCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  launchedAt: {
    type: Date,
    default: null,
  },
}, {
  timestamps: true,
});

zoneSchema.index({ center: '2dsphere' });
zoneSchema.index({ status: 1, isActive: 1 });
zoneSchema.index({ code: 1 });

module.exports = mongoose.model('Zone', zoneSchema);
