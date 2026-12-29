const express = require('express');
const router = express.Router();
const GroceryCategory = require('../models/GroceryCategory');
const GroceryItem = require('../models/GroceryItem');
const { verifyToken, getUser, requireAdmin } = require('../middleware/auth');
const { uploadImage } = require('../middleware/uploadMiddleware');

// ==========================================
// CUSTOMER / PUBLIC ROUTES
// ==========================================

// Get all active grocery categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await GroceryCategory.find({ isActive: true }).sort({ sortOrder: 1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get items (with optional category filter)
router.get('/items', async (req, res) => {
  try {
    const { category, search } = req.query;
    let query = { isActive: true };

    if (category) {
      query.category = category;
    }
    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    const items = await GroceryItem.find(query).populate('category', 'name');
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==========================================
// ADMIN ROUTES
// ==========================================

// Get all categories (including inactive, for admin panel)
router.get('/admin/categories', verifyToken, getUser, requireAdmin, async (req, res) => {
  try {
    const categories = await GroceryCategory.find().sort({ sortOrder: 1, createdAt: -1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get all items (including inactive, for admin panel)
router.get('/admin/items', verifyToken, getUser, requireAdmin, async (req, res) => {
  try {
    const items = await GroceryItem.find().populate('category', 'name').sort({ createdAt: -1 });
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create category
router.post('/admin/categories', verifyToken, getUser, requireAdmin, uploadImage, async (req, res) => {
  try {
    const data = { ...req.body };
    if (req.imageInfo) data.image = req.imageInfo.url;
    const category = new GroceryCategory(data);
    await category.save();
    res.status(201).json({ success: true, data: category });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Update category
router.put('/admin/categories/:id', verifyToken, getUser, requireAdmin, uploadImage, async (req, res) => {
  try {
    const data = { ...req.body };
    if (req.imageInfo) data.image = req.imageInfo.url;
    const category = await GroceryCategory.findByIdAndUpdate(req.params.id, data, { new: true });
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    res.json({ success: true, data: category });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Delete category
router.delete('/admin/categories/:id', verifyToken, getUser, requireAdmin, async (req, res) => {
  try {
    const category = await GroceryCategory.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    res.json({ success: true, message: 'Category deleted successfully' });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Create item
router.post('/admin/items', verifyToken, getUser, requireAdmin, uploadImage, async (req, res) => {
  try {
    const data = { ...req.body };
    if (req.imageInfo) data.image = req.imageInfo.url;
    if (data.dealEndTime === '') data.dealEndTime = null;
    if (data.discountPrice === '' || data.discountPrice === '0') data.discountPrice = null;
    if (data.isBestSeller === 'true') data.isBestSeller = true;
    if (data.isBestSeller === 'false') data.isBestSeller = false;
    
    const item = new GroceryItem(data);
    await item.save();
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Update item
router.put('/admin/items/:id', verifyToken, getUser, requireAdmin, uploadImage, async (req, res) => {
  try {
    const data = { ...req.body };
    if (req.imageInfo) data.image = req.imageInfo.url;
    if (data.dealEndTime === '') data.dealEndTime = null;
    if (data.discountPrice === '' || data.discountPrice === '0') data.discountPrice = null;
    if (data.isBestSeller === 'true') data.isBestSeller = true;
    if (data.isBestSeller === 'false') data.isBestSeller = false;

    const item = await GroceryItem.findByIdAndUpdate(req.params.id, data, { new: true });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Delete item
router.delete('/admin/items/:id', verifyToken, getUser, requireAdmin, async (req, res) => {
  try {
    const item = await GroceryItem.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, message: 'Item deleted successfully' });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

module.exports = router;
