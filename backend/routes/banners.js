const express = require('express');
const router = express.Router();
const Banner = require('../models/Banner');
const { verifyToken, requireAdmin } = require('../middleware/auth');
const { uploadImage } = require('../middleware/uploadMiddleware');
const { deleteImage } = require('../config/cloudinary');

// Get all active banners (Public)
router.get('/', async (req, res) => {
  try {
    const { platform } = req.query; // 'food' or 'grocery'
    const query = { isActive: true };
    if (platform) query.platform = platform;
    
    const banners = await Banner.find(query).sort({ sortOrder: 1, createdAt: -1 });
    res.json({ success: true, data: banners });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// --- ADMIN ROUTES BELOW ---
router.use(verifyToken, requireAdmin);

// Get all banners (Admin)
router.get('/admin', async (req, res) => {
  try {
    const banners = await Banner.find().sort({ platform: 1, sortOrder: 1 });
    res.json({ success: true, data: banners });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create banner
router.post('/admin', uploadImage, async (req, res) => {
  try {
    const data = { ...req.body };
    if (req.imageInfo) {
      data.imageUrl = req.imageInfo.url;
    }
    
    if (data.linkId === '') data.linkId = null;

    const banner = new Banner(data);
    await banner.save();
    res.status(201).json({ success: true, data: banner });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Update banner
router.put('/admin/:id', uploadImage, async (req, res) => {
  try {
    const data = { ...req.body };
    const banner = await Banner.findById(req.params.id);
    
    if (!banner) return res.status(404).json({ success: false, message: 'Banner not found' });
    
    if (req.imageInfo) {
      data.imageUrl = req.imageInfo.url;
    }
    
    if (data.linkId === '') data.linkId = null;

    Object.assign(banner, data);
    await banner.save();
    
    res.json({ success: true, data: banner });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Delete banner
router.delete('/admin/:id', async (req, res) => {
  try {
    await Banner.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Banner deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
