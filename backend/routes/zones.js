const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const Zone = require('../models/Zone');
const {
  hasValidCoords,
  findMatchingZone,
  findNearestZone,
  evaluateServiceability,
} = require('../services/zoneService');

const waitlistLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 15,
  message: { success: false, message: 'Too many waitlist requests, please try again later.' },
});

// Public list of active customer-visible zones (for landing page "Where We're Launched" & app)
router.get('/public', async (req, res) => {
  try {
    const zones = await Zone.find({ isActive: true, status: { $in: ['live', 'coming_soon'] } })
      .select('name code city state radiusKm status waitlistCount settings')
      .sort({ status: -1, createdAt: 1 })
      .lean();

    res.json({
      success: true,
      data: zones.map((z) => ({
        _id: z._id,
        name: z.name,
        code: z.code,
        city: z.city || 'Prayagraj',
        state: z.state || 'Uttar Pradesh',
        radiusKm: z.radiusKm,
        foodEnabled: z.settings?.foodEnabled !== false,
        martEnabled: z.settings?.martEnabled !== false,
        foodRadiusKm: Number(z.settings?.foodRadiusKm) > 0 ? Number(z.settings.foodRadiusKm) : z.radiusKm,
        martRadiusKm: Number(z.settings?.martRadiusKm) > 0 ? Number(z.settings.martRadiusKm) : z.radiusKm,
        status: z.status,
        waitlistCount: z.waitlistCount || 0,
        deliveryFee: z.settings?.baseDeliveryFee ?? 20,
        eta: `${z.settings?.estimatedMinMins ?? 25}–${z.settings?.estimatedMaxMins ?? 40} mins`,
        hours: `${z.settings?.openTime || '08:00'} – ${z.settings?.closeTime || '22:30'}`,
      })),
    });
  } catch (error) {
    console.error('Public zones fetch error:', error);
    res.status(500).json({ success: false, message: 'Failed to load service areas' });
  }
});

// Public serviceability check: tells app/admin if a GPS pin is Live, Coming Soon, or Outside Zone
router.get('/check', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!hasValidCoords(lat, lng)) {
      return res.status(400).json({ success: false, message: 'Valid lat and lng query params are required' });
    }

    const zones = await Zone.find({ isActive: true }).lean();
    const services = evaluateServiceability(lat, lng, zones);
    const anyLive = services.food.serviceable || services.mart.serviceable;
    const matched = findMatchingZone(lat, lng, zones);

    if (anyLive) {
      const primaryZone =
        (services.food.zoneId && zones.find((z) => String(z._id) === services.food.zoneId)) ||
        (services.mart.zoneId && zones.find((z) => String(z._id) === services.mart.zoneId)) ||
        matched?.zone;
      const s = primaryZone?.settings || {};
      return res.json({
        success: true,
        serviceable: true,
        state: 'live',
        distanceKm: services.food.distanceKm ?? services.mart.distanceKm ?? matched?.distanceKm ?? 0,
        services,
        zone: {
          _id: primaryZone._id,
          name: primaryZone.name,
          code: primaryZone.code,
          radiusKm: primaryZone.radiusKm,
          foodEnabled: s.foodEnabled !== false,
          martEnabled: s.martEnabled !== false,
          foodRadiusKm: Number(s.foodRadiusKm) > 0 ? Number(s.foodRadiusKm) : primaryZone.radiusKm,
          martRadiusKm: Number(s.martRadiusKm) > 0 ? Number(s.martRadiusKm) : primaryZone.radiusKm,
          color: primaryZone.color,
          deliveryFee: s.baseDeliveryFee ?? 20,
          freeDeliveryThreshold: s.freeDeliveryThreshold ?? 0,
          minOrderAmount: s.minOrderAmount ?? 100,
          surgeFee: s.isRainModeActive ? s.surgeFee || 15 : 0,
          isRainModeActive: Boolean(s.isRainModeActive),
          eta: `${s.estimatedMinMins ?? 25}-${s.estimatedMaxMins ?? 40} mins`,
          openTime: s.openTime || '08:00',
          closeTime: s.closeTime || '22:30',
        },
      });
    }

    if (matched && matched.zone.status === 'paused') {
      return res.json({
        success: true,
        serviceable: false,
        state: 'paused',
        services,
        message: `${matched.zone.name} is temporarily paused due to high load or weather.`,
        distanceKm: matched.distanceKm,
        zone: { _id: matched.zone._id, name: matched.zone.name, code: matched.zone.code },
      });
    }

    const nearestComingSoon = matched?.zone?.status === 'coming_soon'
      ? matched
      : findNearestZone(lat, lng, zones, ['coming_soon']);

    if (nearestComingSoon) {
      return res.json({
        success: true,
        serviceable: false,
        state: 'coming_soon',
        services,
        message: `Launching soon in ${nearestComingSoon.zone.name}! Join the waitlist.`,
        distanceKm: nearestComingSoon.distanceKm,
        zone: {
          _id: nearestComingSoon.zone._id,
          name: nearestComingSoon.zone.name,
          code: nearestComingSoon.zone.code,
          waitlistCount: nearestComingSoon.zone.waitlistCount || 0,
        },
      });
    }

    const nearestLive = findNearestZone(lat, lng, zones, ['live']);
    return res.json({
      success: true,
      serviceable: false,
      state: 'outside_zone',
      services,
      message: 'We are not live at this location yet.',
      nearestLiveZone: nearestLive
        ? { _id: nearestLive.zone._id, name: nearestLive.zone.name, distanceKm: nearestLive.distanceKm }
        : null,
    });
  } catch (error) {
    console.error('Zone check error:', error);
    res.status(500).json({ success: false, message: 'Failed to check zone serviceability' });
  }
});

// Capture customer demand on a Coming Soon zone
router.post('/waitlist', waitlistLimiter, async (req, res) => {
  try {
    const { zoneId } = req.body;
    if (!zoneId) {
      return res.status(400).json({ success: false, message: 'zoneId is required' });
    }
    const zone = await Zone.findOneAndUpdate(
      { _id: zoneId, isActive: true, status: { $in: ['coming_soon', 'draft'] } },
      { $inc: { waitlistCount: 1 } },
      { new: true }
    ).select('name code waitlistCount');

    if (!zone) {
      return res.status(404).json({ success: false, message: 'Waitlist zone not found' });
    }
    res.json({ success: true, message: `Added to ${zone.name} launch waitlist!`, data: zone });
  } catch (error) {
    console.error('Waitlist error:', error);
    res.status(500).json({ success: false, message: 'Failed to join waitlist' });
  }
});

module.exports = router;
