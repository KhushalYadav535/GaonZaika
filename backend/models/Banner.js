const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  imageUrl: {
    type: String,
    required: true
  },
  platform: {
    type: String,
    enum: ['food', 'grocery'],
    default: 'food'
  },
  linkTo: {
    type: String,
    enum: ['none', 'restaurant', 'grocery_category', 'grocery_item'],
    default: 'none'
  },
  linkId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  sortOrder: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Banner', bannerSchema);
