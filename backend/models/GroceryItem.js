const mongoose = require('mongoose');

const groceryItemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  discountPrice: {
    type: Number,
    min: 0,
    default: null
  },
  image: {
    type: String,
    default: null
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'GroceryCategory',
    required: true
  },
  stock: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  unit: {
    type: String, // e.g., 'kg', 'g', 'L', 'ml', 'piece', 'packet'
    required: true,
    default: 'piece'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  vendorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    default: null // Null if central, or specific vendor if area-wise
  },
  isBestSeller: {
    type: Boolean,
    default: false
  },
  dealEndTime: {
    type: Date,
    default: null
  },
  maxQuantityPerUser: {
    type: Number,
    default: 0 // 0 means no limit
  }
}, {
  timestamps: true
});

// Indexes for faster querying
groceryItemSchema.index({ category: 1 });
groceryItemSchema.index({ isActive: 1 });
groceryItemSchema.index({ vendorId: 1 });
groceryItemSchema.index({ name: 'text' });

module.exports = mongoose.model('GroceryItem', groceryItemSchema);
