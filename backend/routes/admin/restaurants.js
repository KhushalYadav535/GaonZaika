const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Restaurant = require('../../models/Restaurant');
const Vendor = require('../../models/Vendor');
const { uploadImage } = require('../../middleware/uploadMiddleware');
const { deleteImage } = require('../../config/cloudinary');

// Get all restaurants (admin view)
router.get('/restaurants', async (req, res) => {
  try {
    const { limit = 100, page = 1 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Admin sees ALL restaurants (active + inactive)
    const restaurants = await Restaurant.find({})
      .populate('vendorId', 'name email phone isLive accountStatus lastLiveToggle')
      .populate('zoneId', 'name code status color')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Restaurant.countDocuments({});

    res.json({
      success: true,
      data: restaurants,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Error fetching restaurants:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch restaurants'
    });
  }
});

// ─── ADD RESTAURANT (Admin) ───────────────────────────────────────────────────
router.post('/restaurants', [
  body('name').notEmpty().withMessage('Restaurant name is required'),
  body('cuisine').notEmpty().withMessage('Cuisine is required'),
  body('vendorId').notEmpty().withMessage('Vendor ID is required'),
  body('phone').notEmpty().withMessage('Phone is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg });
    }

    const { name, cuisine, vendorId, phone, email, address } = req.body;

    const restaurant = new Restaurant({
      name,
      cuisine,
      vendorId,
      contact: { phone, email: email || '' },
      address: { fullAddress: address || '' },
      location: { type: 'Point', coordinates: [0, 0] },
      isActive: true,
      isOpen: true
    });
    await restaurant.save();

    // Link restaurant to vendor
    await Vendor.findByIdAndUpdate(vendorId, { restaurantId: restaurant._id });

    return res.status(201).json({
      success: true,
      message: 'Restaurant created successfully',
      data: restaurant
    });
  } catch (error) {
    console.error('Add restaurant error:', error);
    res.status(500).json({ success: false, message: 'Failed to create restaurant', error: error.message });
  }
});

// Update restaurant (admin view)
router.put('/restaurants/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body };

    const updatedRestaurant = await Restaurant.findByIdAndUpdate(
      id,
      updates,
      { new: true, runValidators: true }
    ).populate('vendorId', 'name email phone');

    if (!updatedRestaurant) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant not found'
      });
    }

    res.json({
      success: true,
      message: 'Restaurant updated successfully',
      data: updatedRestaurant
    });
  } catch (error) {
    console.error('Error updating restaurant:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update restaurant'
    });
  }
});

// Delete restaurant (admin view)
router.delete('/restaurants/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const deletedRestaurant = await Restaurant.findByIdAndDelete(id);

    if (!deletedRestaurant) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant not found'
      });
    }

    res.json({
      success: true,
      message: 'Restaurant deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting restaurant:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete restaurant'
    });
  }
});

// Get restaurant menu (admin view)
router.get('/restaurants/:id/menu', async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }
    res.json({ success: true, data: restaurant.menu });
  } catch (error) {
    console.error('Error fetching menu:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch menu' });
  }
});

// Add menu item (admin view) — with optional image upload via Cloudinary
router.post('/restaurants/:id/menu', uploadImage, async (req, res) => {
  try {
    const { name, price, category, description, isVeg, preparationTime, isAvailable } = req.body;
    const restaurant = await Restaurant.findById(req.params.id);

    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    const newItem = {
      name,
      price: parseFloat(price),
      category: category || 'Main Course',
      description: description || name,
      isVeg: isVeg === 'true' || isVeg === true,
      preparationTime: preparationTime ? parseInt(preparationTime) : 15,
      isAvailable: isAvailable !== 'false' && isAvailable !== false
    };

    // Attach Cloudinary image if uploaded
    if (req.imageInfo) {
      newItem.image = { url: req.imageInfo.url, publicId: req.imageInfo.publicId };
    }

    restaurant.menu.push(newItem);
    await restaurant.save();
    res.status(201).json({ success: true, message: 'Menu item added successfully', data: restaurant.menu[restaurant.menu.length - 1] });
  } catch (error) {
    console.error('Error adding menu item:', error);
    res.status(500).json({ success: false, message: 'Failed to add menu item' });
  }
});

// Update menu item (admin view) — with optional image upload
router.put('/restaurants/:id/menu/:itemId', uploadImage, async (req, res) => {
  try {
    const { id, itemId } = req.params;
    const updateData = req.body;

    const restaurant = await Restaurant.findById(id);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    const menuItem = restaurant.menu.id(itemId);
    if (!menuItem) return res.status(404).json({ success: false, message: 'Menu item not found' });

    if (updateData.name !== undefined) menuItem.name = updateData.name;
    if (updateData.price !== undefined) menuItem.price = parseFloat(updateData.price);
    if (updateData.category !== undefined) menuItem.category = updateData.category;
    if (updateData.description !== undefined) menuItem.description = updateData.description;
    if (updateData.isVeg !== undefined) menuItem.isVeg = updateData.isVeg === 'true' || updateData.isVeg === true;
    if (updateData.isAvailable !== undefined) menuItem.isAvailable = updateData.isAvailable === 'true' || updateData.isAvailable === true;
    if (updateData.preparationTime !== undefined) menuItem.preparationTime = parseInt(updateData.preparationTime);

    // Handle image update
    if (req.imageInfo) {
      // Delete old image from Cloudinary if exists
      if (menuItem.image && menuItem.image.publicId) {
        try { await deleteImage(menuItem.image.publicId); } catch (e) { }
      }
      menuItem.image = { url: req.imageInfo.url, publicId: req.imageInfo.publicId };
    }

    await restaurant.save();
    res.json({ success: true, message: 'Menu item updated successfully', data: menuItem });
  } catch (error) {
    console.error('Error updating menu item:', error);
    res.status(500).json({ success: false, message: 'Failed to update menu item' });
  }
});

// Delete menu item (admin view)
router.delete('/restaurants/:id/menu/:itemId', async (req, res) => {
  try {
    const { id, itemId } = req.params;
    const restaurant = await Restaurant.findById(id);

    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    const menuItem = restaurant.menu.id(itemId);
    if (!menuItem) return res.status(404).json({ success: false, message: 'Menu item not found' });

    // Delete image from Cloudinary if exists
    if (menuItem.image && menuItem.image.publicId) {
      try { await deleteImage(menuItem.image.publicId); } catch (e) { }
    }

    restaurant.menu.pull(itemId);
    await restaurant.save();

    res.json({ success: true, message: 'Menu item deleted successfully' });
  } catch (error) {
    console.error('Error deleting menu item:', error);
    res.status(500).json({ success: false, message: 'Failed to delete menu item' });
  }
});

// Upload/Update restaurant image (admin view)
router.post('/restaurants/:id/image', uploadImage, async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    if (!req.imageInfo) {
      return res.status(400).json({ success: false, message: 'No image uploaded' });
    }

    // Delete old image if exists
    if (restaurant.image && typeof restaurant.image === 'object' && restaurant.image.publicId) {
      try { await deleteImage(restaurant.image.publicId); } catch (e) { }
    }

    restaurant.image = req.imageInfo.url;
    await restaurant.save();

    res.json({
      success: true,
      message: 'Restaurant image updated successfully',
      data: { imageUrl: req.imageInfo.url }
    });
  } catch (error) {
    console.error('Error uploading restaurant image:', error);
    res.status(500).json({ success: false, message: 'Failed to upload restaurant image' });
  }
});

module.exports = router;
