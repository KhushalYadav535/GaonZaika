const express = require('express');
const router = express.Router();
const AppConfig = require('../models/AppConfig');
const { verifyToken, requireAdmin } = require('../middleware/auth');

// Get public config (used by customer app to calculate surge fee, etc.)
router.get('/', async (req, res) => {
  try {
    let config = await AppConfig.findOne({ configId: 'global_config' });
    if (!config) {
      config = await AppConfig.create({ configId: 'global_config' });
    }
    
    // Only return public safe fields
    res.json({
      success: true,
      data: {
        isRainModeActive: config.isRainModeActive,
        surgeFeeType: config.surgeFeeType,
        surgeFeeValue: config.surgeFeeValue,
        isPeakHoursActive: config.isPeakHoursActive,
        isMaintenanceMode: config.isMaintenanceMode,
        deliveryCharge: config.deliveryCharge || 8,
        customerDeliveryFee: config.customerDeliveryFee || 20,
        freeDeliveryThreshold: config.freeDeliveryThreshold || 0,
        deliveryRadius: config.deliveryRadius || 10,
        tieredDeliveryFees: config.tieredDeliveryFees || []
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch config' });
  }
});

// Update config (Admin only)
router.put('/', verifyToken, requireAdmin, async (req, res) => {
  try {
    let config = await AppConfig.findOne({ configId: 'global_config' });
    if (!config) {
      config = new AppConfig({ configId: 'global_config' });
    }
    
    // Whitelist updateable fields
    const {
      isRainModeActive,
      surgeFeeType,
      surgeFeeValue,
      isPeakHoursActive,
      isMaintenanceMode,
      deliveryCharge,
      customerDeliveryFee,
      freeDeliveryThreshold,
      deliveryRadius,
      tieredDeliveryFees
    } = req.body;

    if (isRainModeActive !== undefined) config.isRainModeActive = isRainModeActive;
    if (surgeFeeType !== undefined) config.surgeFeeType = surgeFeeType;
    if (surgeFeeValue !== undefined) config.surgeFeeValue = surgeFeeValue;
    if (isPeakHoursActive !== undefined) config.isPeakHoursActive = isPeakHoursActive;
    if (isMaintenanceMode !== undefined) config.isMaintenanceMode = isMaintenanceMode;
    if (deliveryCharge !== undefined) config.deliveryCharge = deliveryCharge;
    if (customerDeliveryFee !== undefined) config.customerDeliveryFee = customerDeliveryFee;
    if (freeDeliveryThreshold !== undefined) config.freeDeliveryThreshold = freeDeliveryThreshold;
    if (deliveryRadius !== undefined) config.deliveryRadius = deliveryRadius;
    if (tieredDeliveryFees !== undefined) config.tieredDeliveryFees = tieredDeliveryFees;

    await config.save();
    res.json({ success: true, data: config });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update config' });
  }
});

module.exports = router;
