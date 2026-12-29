const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Offer = require('../../models/Offer');
const Coupon = require('../../models/Coupon');
const Customer = require('../../models/Customer');
const Vendor = require('../../models/Vendor');
const DeliveryPerson = require('../../models/DeliveryPerson');
const Banner = require('../../models/Banner');
const BroadcastNotification = require('../../models/BroadcastNotification');
const pushNotificationService = require('../../services/pushNotificationService');
const { verifyToken, requireAdmin } = require('../../middleware/auth');

// ═══════════════════════════════════════════════════════════════
// OFFERS MANAGEMENT
// ═══════════════════════════════════════════════════════════════

// GET all offers (admin)
router.get('/offers', async (req, res) => {
  try {
    const offers = await Offer.find()
      .populate('restaurantId', 'name')
      .sort({ displayOrder: 1, createdAt: -1 });
    res.json({ success: true, data: offers });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch offers' });
  }
});

// CREATE offer
router.post('/offers', [
  body('title').notEmpty().withMessage('Title is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('type').isIn(['percentage', 'flat', 'free_delivery', 'bogo']).withMessage('Invalid offer type'),
  body('validFrom').notEmpty().withMessage('Valid from date required'),
  body('validTo').notEmpty().withMessage('Valid to date required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg });
    }
    const offer = new Offer(req.body);
    await offer.save();
    res.status(201).json({ success: true, message: 'Offer created', data: offer });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create offer', error: error.message });
  }
});

// UPDATE offer
router.put('/offers/:id', async (req, res) => {
  try {
    const offer = await Offer.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!offer) return res.status(404).json({ success: false, message: 'Offer not found' });
    res.json({ success: true, message: 'Offer updated', data: offer });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update offer' });
  }
});

// DELETE offer
router.delete('/offers/:id', async (req, res) => {
  try {
    const offer = await Offer.findByIdAndDelete(req.params.id);
    if (!offer) return res.status(404).json({ success: false, message: 'Offer not found' });
    res.json({ success: true, message: 'Offer deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete offer' });
  }
});

// ═══════════════════════════════════════════════════════════════
// COUPON MANAGEMENT
// ═══════════════════════════════════════════════════════════════

// GET all coupons
router.get('/coupons', async (req, res) => {
  try {
    const coupons = await Coupon.find()
      .populate('applicableRestaurants', 'name')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: coupons });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch coupons' });
  }
});

// CREATE coupon
router.post('/coupons', [
  body('code').notEmpty().withMessage('Coupon code is required'),
  body('type').isIn(['percentage', 'flat', 'free_delivery']).withMessage('Invalid coupon type'),
  body('discount').isNumeric().withMessage('Discount must be a number'),
  body('validFrom').notEmpty().withMessage('Valid from date required'),
  body('validTo').notEmpty().withMessage('Valid to date required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg });
    }
    // Check duplicate code
    const existing = await Coupon.findOne({ code: req.body.code.toUpperCase() });
    if (existing) return res.status(400).json({ success: false, message: 'Coupon code already exists' });

    const coupon = new Coupon({ ...req.body, code: req.body.code.toUpperCase() });
    await coupon.save();
    res.status(201).json({ success: true, message: 'Coupon created', data: coupon });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create coupon', error: error.message });
  }
});

// UPDATE coupon
router.put('/coupons/:id', async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!coupon) return res.status(404).json({ success: false, message: 'Coupon not found' });
    res.json({ success: true, message: 'Coupon updated', data: coupon });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update coupon' });
  }
});

// DELETE coupon
router.delete('/coupons/:id', async (req, res) => {
  try {
    await Coupon.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Coupon deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete coupon' });
  }
});

// VALIDATE coupon (for orders)
router.post('/coupons/validate', async (req, res) => {
  try {
    const { code, orderAmount } = req.body;
    const coupon = await Coupon.findOne({ code: code.toUpperCase() });
    if (!coupon) return res.status(404).json({ success: false, message: 'Coupon not found' });
    if (!coupon.isValid()) return res.status(400).json({ success: false, message: 'Coupon is expired or inactive' });
    if (orderAmount < coupon.minOrder) return res.status(400).json({ success: false, message: `Minimum order ₹${coupon.minOrder} required` });

    let discountAmount = 0;
    if (coupon.type === 'percentage') {
      discountAmount = (orderAmount * coupon.discount) / 100;
      if (coupon.maxDiscount) discountAmount = Math.min(discountAmount, coupon.maxDiscount);
    } else if (coupon.type === 'flat') {
      discountAmount = coupon.discount;
    } else if (coupon.type === 'free_delivery') {
      discountAmount = 0; // handled separately
    }

    res.json({ success: true, data: { coupon, discountAmount, freeDelivery: coupon.type === 'free_delivery' } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to validate coupon' });
  }
});

// ─── MARKETING PUSH NOTIFICATIONS ────────────────────────────────────────────
router.post('/marketing/push-notification', [
  body('title').notEmpty().withMessage('Title is required'),
  body('message').notEmpty().withMessage('Message is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg });
    }

    const { title, message, targetAudience = 'all' } = req.body;

    let pushTokens = [];

    if (targetAudience === 'all' || targetAudience === 'customers') {
      const customers = await Customer.find({ pushToken: { $exists: true, $ne: '' } });
      pushTokens.push(...customers.map(c => c.pushToken));
    }

    if (targetAudience === 'all' || targetAudience === 'vendors') {
      const vendors = await Vendor.find({ pushToken: { $exists: true, $ne: '' } });
      pushTokens.push(...vendors.map(v => v.pushToken));
    }

    if (targetAudience === 'all' || targetAudience === 'delivery') {
      const deliveryPersons = await DeliveryPerson.find({ pushToken: { $exists: true, $ne: '' } });
      pushTokens.push(...deliveryPersons.map(d => d.pushToken));
    }

    // Remove duplicates
    pushTokens = [...new Set(pushTokens)].filter(Boolean);

    if (pushTokens.length === 0) {
      return res.status(400).json({ success: false, message: 'No users found with registered devices for this audience' });
    }

    await pushNotificationService.sendPushNotificationToMultiple(
      pushTokens,
      title,
      message,
      { type: 'promotional' }
    );

    res.json({
      success: true,
      message: `Notification queued for ${pushTokens.length} devices`,
      count: pushTokens.length
    });
  } catch (error) {
    console.error('Error sending marketing push:', error);
    res.status(500).json({ success: false, message: 'Failed to send notifications' });
  }
});

router.get('/marketing/push-notifications-history', async (req, res) => {
  try {
    // For now we return an empty array or dummy data until we set up a Notification model for broadcasts.
    res.json({ success: true, data: [] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch history' });
  }
});

// ─── BANNERS ────────────────────────────────────────────────────────
router.get('/banners', async (req, res) => {
  try {
    const banners = await Banner.find().sort({ priority: -1, createdAt: -1 });
    res.json({ success: true, data: banners });
  } catch (error) {
    console.error('Banners Error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch banners', error: error.message });
  }
});

router.post('/banners', [
  body('title').notEmpty().withMessage('Title is required'),
  body('imageUrl').notEmpty().withMessage('Image URL is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, message: errors.array()[0].msg });

    const banner = new Banner(req.body);
    await banner.save();

    res.status(201).json({ success: true, message: 'Banner created', data: banner });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create banner' });
  }
});

router.put('/banners/:id', async (req, res) => {
  try {
    const banner = await Banner.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!banner) return res.status(404).json({ success: false, message: 'Banner not found' });

    res.json({ success: true, message: 'Banner updated', data: banner });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update banner' });
  }
});

router.delete('/banners/:id', async (req, res) => {
  try {
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) return res.status(404).json({ success: false, message: 'Banner not found' });

    res.json({ success: true, message: 'Banner deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete banner' });
  }
});

// ─── ADMIN MARKETING: Broadcast Push Notifications ──────────────────────────

// POST /admin/notifications — Send broadcast to all/targeted users
router.post('/notifications', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { title, message, targetAudience = 'all' } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: 'Title and message are required'
      });
    }

    const tokens = [];

    // Collect push tokens based on target audience
    if (targetAudience === 'all' || targetAudience === 'customers') {
      const customers = await Customer.find({
        pushToken: { $exists: true, $nin: [null, '', 'dummy-token-android-production'] }
      }).select('pushToken');
      tokens.push(...customers.map(c => c.pushToken).filter(t => pushNotificationService.validatePushToken(t)));
    }

    if (targetAudience === 'all' || targetAudience === 'vendors') {
      const vendors = await Vendor.find({
        pushToken: { $exists: true, $nin: [null, '', 'dummy-token-android-production'] }
      }).select('pushToken');
      tokens.push(...vendors.map(v => v.pushToken).filter(t => pushNotificationService.validatePushToken(t)));
    }

    if (targetAudience === 'all' || targetAudience === 'delivery') {
      const deliveryPeople = await DeliveryPerson.find({
        pushToken: { $exists: true, $nin: [null, '', 'dummy-token-android-production'] }
      }).select('pushToken');
      tokens.push(...deliveryPeople.map(d => d.pushToken).filter(t => pushNotificationService.validatePushToken(t)));
    }

    let notifStatus = 'sent';
    let recipientCount = 0;

    if (tokens.length > 0) {
      // Remove duplicate tokens
      const uniqueTokens = [...new Set(tokens)];
      recipientCount = uniqueTokens.length;

      await pushNotificationService.sendPushNotificationToMultiple(
        uniqueTokens,
        title,
        message,
        { type: 'system' }
      );
    }

    // Save broadcast to history
    const broadcast = await BroadcastNotification.create({
      title,
      message,
      targetAudience,
      sentBy: req.user.id,
      recipientCount,
      status: notifStatus
    });

    res.json({
      success: true,
      message: `Broadcast sent to ${recipientCount} device(s)`,
      data: broadcast
    });
  } catch (error) {
    console.error('Error sending broadcast notification:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send broadcast notification',
      error: error.message
    });
  }
});

// GET /admin/notifications — Get broadcast history
router.get('/notifications', verifyToken, requireAdmin, async (req, res) => {
  try {
    const history = await BroadcastNotification.find()
      .sort({ sentAt: -1 })
      .limit(100)
      .lean();

    res.json({
      success: true,
      data: history
    });
  } catch (error) {
    console.error('Error fetching broadcast history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch broadcast history'
    });
  }
});

module.exports = router;
