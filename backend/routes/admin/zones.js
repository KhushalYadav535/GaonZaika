const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Zone = require('../../models/Zone');
const Restaurant = require('../../models/Restaurant');
const DeliveryPerson = require('../../models/DeliveryPerson');
const Order = require('../../models/Order');
const {
  hasValidCoords,
  extractLatLng,
  findMatchingZone,
  rankRidersForOrder,
  computeLaunchReadiness,
} = require('../../services/zoneService');

const ACTIVE_ORDER_STATUSES = [
  'Order Placed',
  'Accepted',
  'Preparing',
  'Ready for Delivery',
  'Out for Delivery',
  'Arriving Soon',
];

// List all zones with live partner counts, active order counts, and launch readiness
router.get('/zones', async (req, res) => {
  try {
    const [zones, restaurants, riders, activeOrders] = await Promise.all([
      Zone.find({ isActive: true }).sort({ createdAt: -1 }).lean(),
      Restaurant.find({ isActive: true }).select('name zoneId isOpen isActive menu location address').lean(),
      DeliveryPerson.find({ isActive: true }).select('name phone zoneId isOnline isAvailable accountStatus currentLocation vehicleDetails').lean(),
      Order.find({ isActive: true, status: { $in: ACTIVE_ORDER_STATUSES } }).select('zoneId status').lean(),
    ]);

    const enriched = zones.map((zone) => {
      const zId = String(zone._id);
      const zRestaurants = restaurants.filter((r) => r.zoneId && String(r.zoneId) === zId);
      const zRiders = riders.filter((r) => r.zoneId && String(r.zoneId) === zId);
      const activeOrdersCount = activeOrders.filter((o) => o.zoneId && String(o.zoneId) === zId).length;
      const readiness = computeLaunchReadiness(zone, { restaurants: zRestaurants, riders: zRiders });

      return {
        ...zone,
        activeOrdersCount,
        readiness,
      };
    });

    const unassignedRestaurants = restaurants.filter((r) => !r.zoneId).length;
    const unassignedRiders = riders.filter((r) => !r.zoneId).length;

    res.json({
      success: true,
      data: enriched,
      summary: {
        totalZones: enriched.length,
        liveZones: enriched.filter((z) => z.status === 'live').length,
        comingSoonZones: enriched.filter((z) => z.status === 'coming_soon').length,
        draftZones: enriched.filter((z) => z.status === 'draft').length,
        pausedZones: enriched.filter((z) => z.status === 'paused').length,
        totalWaitlist: enriched.reduce((sum, z) => sum + (z.waitlistCount || 0), 0),
        unassignedRestaurants,
        unassignedRiders,
      },
    });
  } catch (error) {
    console.error('Error fetching zones:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch zones' });
  }
});

// Create a new hyperlocal delivery zone
router.post('/zones', async (req, res) => {
  try {
    const {
      name,
      code,
      description,
      city,
      state,
      lat,
      lng,
      radiusKm = 5,
      color = '#FC8019',
      status = 'draft',
      settings = {},
    } = req.body;

    if (!name || !code) {
      return res.status(400).json({ success: false, message: 'Zone name and code are required' });
    }
    if (!hasValidCoords(lat, lng)) {
      return res.status(400).json({ success: false, message: 'Valid latitude and longitude are required' });
    }

    const cleanCode = String(code).trim().toUpperCase();
    const exists = await Zone.findOne({ code: cleanCode });
    if (exists) {
      return res.status(409).json({ success: false, message: `Zone code ${cleanCode} already exists` });
    }

    const zone = await Zone.create({
      name: String(name).trim(),
      code: cleanCode,
      description: description || '',
      city: city || '',
      state: state || '',
      center: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
      radiusKm: Math.min(50, Math.max(0.5, Number(radiusKm) || 5)),
      color: color || '#FC8019',
      status: ['draft', 'coming_soon', 'paused'].includes(status) ? status : 'draft',
      settings: {
        foodEnabled: settings.foodEnabled !== undefined ? Boolean(settings.foodEnabled) : true,
        martEnabled: settings.martEnabled !== undefined ? Boolean(settings.martEnabled) : true,
        foodRadiusKm: settings.foodRadiusKm ? Math.min(50, Math.max(0.5, Number(settings.foodRadiusKm))) : null,
        martRadiusKm: settings.martRadiusKm ? Math.min(50, Math.max(0.5, Number(settings.martRadiusKm))) : null,
        baseDeliveryFee: Number(settings.baseDeliveryFee ?? 20),
        freeDeliveryThreshold: Number(settings.freeDeliveryThreshold ?? 0),
        minOrderAmount: Number(settings.minOrderAmount ?? 100),
        surgeFee: Number(settings.surgeFee ?? 0),
        isRainModeActive: Boolean(settings.isRainModeActive),
        peakHoursActive: Boolean(settings.peakHoursActive),
        estimatedMinMins: Number(settings.estimatedMinMins ?? 25),
        estimatedMaxMins: Number(settings.estimatedMaxMins ?? 40),
        openTime: settings.openTime || '08:00',
        closeTime: settings.closeTime || '22:30',
        targetRestaurants: Number(settings.targetRestaurants ?? 3),
        targetRiders: Number(settings.targetRiders ?? 2),
      },
    });

    res.status(201).json({ success: true, message: 'Zone created successfully', data: zone });
  } catch (error) {
    console.error('Error creating zone:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create zone' });
  }
});

// Update zone boundary, fee rules, or metadata
router.put('/zones/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid zone ID' });
    }
    const zone = await Zone.findById(req.params.id);
    if (!zone || !zone.isActive) {
      return res.status(404).json({ success: false, message: 'Zone not found' });
    }

    const { name, description, city, state, lat, lng, radiusKm, color, settings } = req.body;
    if (name !== undefined) zone.name = String(name).trim();
    if (description !== undefined) zone.description = String(description).trim();
    if (city !== undefined) zone.city = String(city).trim();
    if (state !== undefined) zone.state = String(state).trim();
    if (color !== undefined) zone.color = String(color);
    if (radiusKm !== undefined) {
      zone.radiusKm = Math.min(50, Math.max(0.5, Number(radiusKm) || zone.radiusKm));
    }
    if (lat !== undefined && lng !== undefined) {
      if (!hasValidCoords(lat, lng)) {
        return res.status(400).json({ success: false, message: 'Invalid coordinates' });
      }
      zone.center = { type: 'Point', coordinates: [Number(lng), Number(lat)] };
    }
    if (settings && typeof settings === 'object') {
      zone.settings = { ...zone.settings.toObject(), ...settings };
    }

    await zone.save();
    res.json({ success: true, message: 'Zone updated successfully', data: zone });
  } catch (error) {
    console.error('Error updating zone:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update zone' });
  }
});

// Quick toggle Food Delivery / Gaon Mart switches & radii inside a zone
router.patch('/zones/:id/services', async (req, res) => {
  try {
    const zone = await Zone.findById(req.params.id);
    if (!zone || !zone.isActive) {
      return res.status(404).json({ success: false, message: 'Zone not found' });
    }
    const { foodEnabled, martEnabled, foodRadiusKm, martRadiusKm } = req.body;
    if (foodEnabled !== undefined) zone.settings.foodEnabled = Boolean(foodEnabled);
    if (martEnabled !== undefined) zone.settings.martEnabled = Boolean(martEnabled);
    if (foodRadiusKm !== undefined) {
      zone.settings.foodRadiusKm = foodRadiusKm === null || foodRadiusKm === '' ? null : Math.min(50, Math.max(0.5, Number(foodRadiusKm)));
    }
    if (martRadiusKm !== undefined) {
      zone.settings.martRadiusKm = martRadiusKm === null || martRadiusKm === '' ? null : Math.min(50, Math.max(0.5, Number(martRadiusKm)));
    }
    await zone.save();
    res.json({ success: true, message: 'Zone services updated', data: zone });
  } catch (error) {
    console.error('Error toggling zone services:', error);
    res.status(500).json({ success: false, message: 'Failed to update zone services' });
  }
});

// Transition zone lifecycle status (draft -> coming_soon -> live / paused)
router.patch('/zones/:id/status', async (req, res) => {
  try {
    const { status, force = false } = req.body;
    if (!['draft', 'coming_soon', 'live', 'paused'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid zone status' });
    }

    const zone = await Zone.findById(req.params.id);
    if (!zone || !zone.isActive) {
      return res.status(404).json({ success: false, message: 'Zone not found' });
    }

    if (status === 'live' && !force) {
      const [restaurants, riders] = await Promise.all([
        Restaurant.find({ zoneId: zone._id, isActive: true }).lean(),
        DeliveryPerson.find({ zoneId: zone._id, isActive: true }).lean(),
      ]);
      const readiness = computeLaunchReadiness(zone, { restaurants, riders });
      if (!readiness.readyToLaunch) {
        return res.status(400).json({
          success: false,
          message: 'Zone launch checklist is incomplete. Pass required checks or enable force launch.',
          readiness,
        });
      }
    }

    zone.status = status;
    if (status === 'live' && !zone.launchedAt) {
      zone.launchedAt = new Date();
    }
    await zone.save();

    res.json({
      success: true,
      message: `Zone status changed to ${status.replace('_', ' ')}`,
      data: zone,
    });
  } catch (error) {
    console.error('Error updating zone status:', error);
    res.status(500).json({ success: false, message: 'Failed to update zone status' });
  }
});

// Soft-delete zone and unassign linked partners
router.delete('/zones/:id', async (req, res) => {
  try {
    const zone = await Zone.findByIdAndUpdate(req.params.id, { isActive: false, status: 'paused' }, { new: true });
    if (!zone) {
      return res.status(404).json({ success: false, message: 'Zone not found' });
    }
    await Promise.all([
      Restaurant.updateMany({ zoneId: zone._id }, { $set: { zoneId: null } }),
      DeliveryPerson.updateMany({ zoneId: zone._id }, { $set: { zoneId: null } }),
    ]);
    res.json({ success: true, message: 'Zone archived and linked partners unassigned' });
  } catch (error) {
    console.error('Error deleting zone:', error);
    res.status(500).json({ success: false, message: 'Failed to delete zone' });
  }
});

// Full readiness breakdown + assigned restaurants & riders for a zone
router.get('/zones/:id/readiness', async (req, res) => {
  try {
    const zone = await Zone.findById(req.params.id).lean();
    if (!zone || !zone.isActive) {
      return res.status(404).json({ success: false, message: 'Zone not found' });
    }
    const [restaurants, riders] = await Promise.all([
      Restaurant.find({ zoneId: zone._id, isActive: true }).select('name cuisine isOpen isActive menu location address').lean(),
      DeliveryPerson.find({ zoneId: zone._id, isActive: true }).select('name phone isOnline isAvailable accountStatus currentLocation vehicleDetails').lean(),
    ]);
    const readiness = computeLaunchReadiness(zone, { restaurants, riders });
    res.json({
      success: true,
      data: {
        zone,
        readiness,
        restaurants: restaurants.map((r) => ({
          _id: r._id,
          name: r.name,
          cuisine: r.cuisine,
          isOpen: r.isOpen,
          menuCount: Array.isArray(r.menu) ? r.menu.length : 0,
        })),
        riders,
      },
    });
  } catch (error) {
    console.error('Error fetching zone readiness:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch readiness' });
  }
});

// Auto-assign existing restaurants & delivery riders to their matching GPS zone
router.post('/zones/auto-assign', async (req, res) => {
  try {
    const zones = await Zone.find({ isActive: true }).lean();
    if (zones.length === 0) {
      return res.status(400).json({ success: false, message: 'Create at least one zone before auto-assigning' });
    }

    const [restaurants, riders] = await Promise.all([
      Restaurant.find({ isActive: true }).select('_id name location zoneId').lean(),
      DeliveryPerson.find({ isActive: true }).select('_id name currentLocation zoneId').lean(),
    ]);

    let restaurantsAssigned = 0;
    let ridersAssigned = 0;

    for (const r of restaurants) {
      const pt = extractLatLng(r.location);
      if (!pt) continue;
      const match = findMatchingZone(pt.lat, pt.lng, zones);
      if (match && String(r.zoneId || '') !== String(match.zone._id)) {
        await Restaurant.updateOne({ _id: r._id }, { $set: { zoneId: match.zone._id } });
        restaurantsAssigned++;
      }
    }

    for (const d of riders) {
      const pt = extractLatLng(d.currentLocation);
      if (!pt) continue;
      const match = findMatchingZone(pt.lat, pt.lng, zones);
      if (match && String(d.zoneId || '') !== String(match.zone._id)) {
        await DeliveryPerson.updateOne({ _id: d._id }, { $set: { zoneId: match.zone._id } });
        ridersAssigned++;
      }
    }

    res.json({
      success: true,
      message: `Auto-assigned ${restaurantsAssigned} restaurant(s) and ${ridersAssigned} rider(s) by GPS.`,
      data: { restaurantsAssigned, ridersAssigned },
    });
  } catch (error) {
    console.error('Error auto-assigning zones:', error);
    res.status(500).json({ success: false, message: 'Failed to auto-assign partners' });
  }
});

// Manually assign or clear a restaurant's zone
router.patch('/zones/assign-restaurant', async (req, res) => {
  try {
    const { restaurantId, zoneId } = req.body;
    if (!restaurantId) {
      return res.status(400).json({ success: false, message: 'restaurantId is required' });
    }
    const nextZone = zoneId || null;
    if (nextZone) {
      const exists = await Zone.exists({ _id: nextZone, isActive: true });
      if (!exists) return res.status(404).json({ success: false, message: 'Zone not found' });
    }
    const restaurant = await Restaurant.findByIdAndUpdate(
      restaurantId,
      { $set: { zoneId: nextZone } },
      { new: true }
    ).populate('zoneId', 'name code status color');

    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    res.json({ success: true, message: 'Restaurant zone updated', data: restaurant });
  } catch (error) {
    console.error('Error assigning restaurant zone:', error);
    res.status(500).json({ success: false, message: 'Failed to assign restaurant zone' });
  }
});

// Manually assign or clear a delivery partner's zone
router.patch('/zones/assign-rider', async (req, res) => {
  try {
    const { deliveryPersonId, zoneId } = req.body;
    if (!deliveryPersonId) {
      return res.status(400).json({ success: false, message: 'deliveryPersonId is required' });
    }
    const nextZone = zoneId || null;
    if (nextZone) {
      const exists = await Zone.exists({ _id: nextZone, isActive: true });
      if (!exists) return res.status(404).json({ success: false, message: 'Zone not found' });
    }
    const rider = await DeliveryPerson.findByIdAndUpdate(
      deliveryPersonId,
      { $set: { zoneId: nextZone } },
      { new: true }
    ).select('-password').populate('zoneId', 'name code status color');

    if (!rider) return res.status(404).json({ success: false, message: 'Delivery partner not found' });
    res.json({ success: true, message: 'Delivery partner zone updated', data: rider });
  } catch (error) {
    console.error('Error assigning rider zone:', error);
    res.status(500).json({ success: false, message: 'Failed to assign rider zone' });
  }
});

// Get zone-prioritized delivery partner recommendations for manual/auto dispatch
router.get('/zones/:id/recommended-riders', async (req, res) => {
  try {
    const { lat, lng } = req.query;
    const riders = await DeliveryPerson.find({ isActive: true })
      .select('name phone zoneId isOnline isAvailable currentLocation vehicleDetails')
      .populate('zoneId', 'name code color')
      .lean();

    const ranked = rankRidersForOrder({
      orderCoords: lat && lng ? { lat: Number(lat), lng: Number(lng) } : null,
      orderZoneId: req.params.id,
      riders,
    });

    res.json({ success: true, data: ranked });
  } catch (error) {
    console.error('Error ranking riders:', error);
    res.status(500).json({ success: false, message: 'Failed to rank riders' });
  }
});

module.exports = router;
