const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const DeliveryPerson = require('../models/DeliveryPerson');
const Customer = require('../models/Customer');
const { sendOTP } = require('../utils/emailService');
const pushNotificationService = require('../services/pushNotificationService');
const { verifyToken, getUser, requireCustomer, requireDelivery } = require('../middleware/auth');
const {
  MIN_GROCERY_ORDER,
  ZAIKA_COINS_REQUIRED,
  validateFoodOrderItem,
  checkMinimumOrder,
  calculateDeliveryFee,
  calculateSurgeFee,
  validateCouponApplicability,
  calculateCouponDiscount,
  calculateZaikaCoinsDiscount,
  calculateOrderTotals,
  calculateDeliveryCommission
} = require('../services/orderPricingService');
const {
  decrementGroceryStock,
  rollbackGroceryStock,
  restoreCancelledOrderStock,
  emitOrderStatus,
  emitNewOrder
} = require('../services/orderInventoryService');

const isAdminRole = (role) => ['admin', 'super_admin', 'moderator'].includes(role);

const canUserAccessOrder = async (req, order) => {
  const { id: userId, role } = req.user;
  if (isAdminRole(role)) return true;
  if (role === 'customer') {
    const emailMatch = order.customerInfo?.email && req.userDetails?.email && order.customerInfo.email === req.userDetails.email;
    const phoneMatch = order.customerInfo?.phone && req.userDetails?.phone && order.customerInfo.phone === req.userDetails.phone;
    return Boolean(emailMatch || phoneMatch);
  }
  if (role === 'delivery') {
    return Boolean(order.deliveryPersonId && order.deliveryPersonId.toString() === userId);
  }
  if (role === 'vendor') {
    if (order.vendorId && order.vendorId.toString() === userId) return true;
    if (order.restaurantId) {
      const ownsRest = await Restaurant.exists({ _id: order.restaurantId, vendorId: userId });
      return Boolean(ownsRest);
    }
  }
  return false;
};

const validateFoodItemsForRestaurant = (items, restaurant) => {
  const validatedItems = [];
  let subtotal = 0;

  for (const item of items) {
    const dbItem = item.menuItemId && mongoose.Types.ObjectId.isValid(item.menuItemId)
      ? restaurant.menu.id(item.menuItemId)
      : null;
    const result = validateFoodOrderItem(item, dbItem, restaurant.name);
    if (!result.valid) {
      return { ok: false, message: result.message };
    }
    subtotal += result.lineTotal;
    validatedItems.push(result.validatedItem);
  }

  return { ok: true, validatedItems, subtotal };
};

const notifyCustomerOnStatusChange = async (order, status, reason) => {
  if (!order.customerInfo || !order.customerInfo.email) return;
  try {
    const restaurant = await Restaurant.findById(order.restaurantId);
    const restaurantName = restaurant ? restaurant.name : 'Restaurant';
    const customer = await Customer.findOne({ email: order.customerInfo.email });
    if (!customer || !customer.pushToken) return;

    switch (status) {
      case 'Accepted':
        await pushNotificationService.sendOrderAcceptedToCustomer(
          customer.pushToken,
          order.orderId,
          restaurantName,
          order.estimatedDeliveryTime || '30-45'
        );
        console.log(`✅ Order Accepted notification sent for ${order.orderId}`);
        break;
      case 'Preparing':
        await pushNotificationService.sendOrderPreparingNotification(
          customer.pushToken,
          order.orderId,
          restaurantName
        );
        console.log(`👨‍🍳 Order Preparing notification sent for ${order.orderId}`);
        break;
      case 'Ready for Delivery': {
        const onlineDeliveryBoys = await DeliveryPerson.find({ isOnline: true, isAvailable: true });
        const deliveryTokens = onlineDeliveryBoys.map((d) => d.pushToken).filter(Boolean);
        if (deliveryTokens.length > 0) {
          await pushNotificationService.sendOrderReadyForDeliveryBoys(
            deliveryTokens,
            order.orderId,
            restaurantName,
            order.customerInfo.name,
            order.deliveryDistance || 'N/A',
            order.totalAmount
          );
          console.log(`🚗 Order Ready notification sent to ${deliveryTokens.length} delivery boys for ${order.orderId}`);
        }
        await pushNotificationService.sendOrderStatusUpdate(
          customer.pushToken,
          order.orderId,
          'Your order is ready for delivery',
          restaurantName
        );
        break;
      }
      case 'Out for Delivery':
        if (order.deliveryPersonId) {
          const deliveryPerson = await DeliveryPerson.findById(order.deliveryPersonId);
          if (deliveryPerson) {
            await pushNotificationService.sendOutForDeliveryNotification(
              customer.pushToken,
              order.orderId,
              deliveryPerson.name,
              deliveryPerson.phone,
              '20'
            );
            console.log(`📍 Out for Delivery notification sent for ${order.orderId}`);
          }
        }
        break;
      case 'Delivered':
        await pushNotificationService.sendOrderDeliveredNotification(
          customer.pushToken,
          order.orderId,
          restaurantName
        );
        console.log(`✨ Order Delivered notification sent for ${order.orderId}`);
        break;
      case 'Cancelled':
        await pushNotificationService.sendOrderCancelledNotification(
          customer.pushToken,
          order.orderId,
          reason || 'Due to unavailability'
        );
        console.log(`❌ Order Cancelled notification sent for ${order.orderId}`);
        break;
    }
  } catch (notificationError) {
    console.error('Error sending push notification:', notificationError);
  }
};

const notifyAssignedDeliveryBoy = async (order, status) => {
  if (!order.deliveryPersonId) return;
  try {
    const deliveryPerson = await DeliveryPerson.findById(order.deliveryPersonId);
    if (!deliveryPerson || !deliveryPerson.pushToken || !pushNotificationService.validatePushToken(deliveryPerson.pushToken)) {
      return;
    }
    const messages = {
      Accepted: ['📋 Order Assigned', `Order #${order.orderId} has been accepted. Get ready for pickup!`],
      Preparing: ['👨‍🍳 Order Being Prepared', `Order #${order.orderId} is being prepared. Be ready soon.`],
      'Ready for Delivery': ['🍽️ Order Ready!', `Order #${order.orderId} is ready. Head to the restaurant for pickup!`],
      Cancelled: ['❌ Order Cancelled', `Order #${order.orderId} has been cancelled.`]
    };
    if (!messages[status]) return;
    const [deliveryTitle, deliveryBody] = messages[status];
    await pushNotificationService.sendPushNotification(
      deliveryPerson.pushToken,
      deliveryTitle,
      deliveryBody,
      { type: 'order_update', orderId: order._id.toString(), status },
      { priority: 'high', channelId: 'order-notifications' }
    );
    console.log(`🚴 Delivery boy notification sent for order ${order.orderId}: ${status}`);
  } catch (deliveryNotifError) {
    console.error('Error sending delivery boy notification:', deliveryNotifError);
  }
};

// Validation middleware
const validateOrder = [
  body('restaurantId')
    .if((value, { req }) => req.body.orderType !== 'grocery')
    .isMongoId()
    .withMessage('Invalid restaurant ID'),
  body('customerInfo.name').notEmpty().withMessage('Customer name is required'),
  body('customerInfo.phone').isMobilePhone('en-IN').withMessage('Valid phone number is required'),
  body('customerInfo.address').notEmpty().withMessage('Delivery address is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.name').notEmpty().withMessage('Item name is required'),
  body('items.*.price').isFloat({ min: 0 }).withMessage('Valid non-negative price is required'),
  body('items.*.quantity').isInt({ min: 1, max: 50 }).withMessage('Valid quantity (1-50) is required'),
  body('totalAmount').isFloat({ min: 0 }).withMessage('Valid total amount is required')
];

// Place new order (authenticated customer only — server recalculates prices, coupons & coins)
router.post('/', verifyToken, getUser, requireCustomer, validateOrder, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }

    const {
      restaurantId,
      vendorId,
      orderType = 'food',
      customerInfo,
      items,
      notes,
      paymentMethod = 'Cash on Delivery',
      useZaikaCoins = false,
      couponCode = null
    } = req.body;

    const customerObj = req.userDetails;
    const customerEmail = customerObj?.email || customerInfo?.email || null;
    const Vendor = require('../models/Vendor');

    let finalVendor = null;
    let finalRestaurant = null;
    let validatedItems = [];
    let decrementedGroceryItems = [];
    let secureSubtotal = 0;

    if (orderType === 'grocery') {
      finalVendor = vendorId
        ? await Vendor.findById(vendorId)
        : await Vendor.findOne({ vendorType: 'gaon_mart' });

      if (!finalVendor || !finalVendor.isActive || !finalVendor.isLive) {
        return res.status(400).json({
          success: false,
          message: 'Gaon Mart is currently offline. Please try again later.'
        });
      }

      const stockResult = await decrementGroceryStock(items);
      if (!stockResult.ok) {
        return res.status(stockResult.status).json({ success: false, message: stockResult.message });
      }
      validatedItems = stockResult.validatedItems;
      decrementedGroceryItems = stockResult.decrementedItems;
      secureSubtotal = stockResult.subtotal;

      const minCheck = checkMinimumOrder(
        secureSubtotal,
        MIN_GROCERY_ORDER,
        'Gaon Mart',
        `Minimum order amount for Gaon Mart is ₹${MIN_GROCERY_ORDER}. Add ₹${MIN_GROCERY_ORDER - secureSubtotal} more to your cart.`
      );
      if (!minCheck.met) {
        await rollbackGroceryStock(decrementedGroceryItems);
        return res.status(400).json(minCheck.errorBody);
      }
    } else {
      finalRestaurant = await Restaurant.findById(restaurantId);
      if (!finalRestaurant) {
        return res.status(404).json({ success: false, message: 'Restaurant not found' });
      }
      if (!finalRestaurant.isOpen || !finalRestaurant.isActive) {
        return res.status(400).json({ success: false, message: 'Restaurant is currently closed' });
      }

      finalVendor = await Vendor.findOne({ restaurantId });
      if (!finalVendor || !finalVendor.isLive) {
        return res.status(400).json({
          success: false,
          message: 'Restaurant is currently offline. Please try again later.'
        });
      }

      const foodResult = validateFoodItemsForRestaurant(items, finalRestaurant);
      if (!foodResult.ok) {
        return res.status(400).json({ success: false, message: foodResult.message });
      }
      validatedItems = foodResult.validatedItems;
      secureSubtotal = foodResult.subtotal;

      const minCheck = checkMinimumOrder(secureSubtotal, finalRestaurant.minOrder, finalRestaurant.name);
      if (!minCheck.met) {
        return res.status(400).json(minCheck.errorBody);
      }
    }

    // Resolve hyperlocal Zone with independent Food vs Gaon Mart service check
    const Zone = require('../models/Zone');
    const { extractLatLng, findMatchingZone, isServiceEnabledInZone } = require('../services/zoneService');
    const serviceKey = orderType === 'grocery' ? 'mart' : 'food';
    let resolvedZone = null;
    if (finalRestaurant?.zoneId) {
      resolvedZone = await Zone.findById(finalRestaurant.zoneId).lean();
    }
    if (!resolvedZone) {
      const custPoint = extractLatLng(customerInfo?.deliveryDetails?.coordinates);
      if (custPoint) {
        const activeZones = await Zone.find({ isActive: true }).lean();
        const match = findMatchingZone(custPoint.lat, custPoint.lng, activeZones, { liveOnly: true, service: serviceKey });
        if (match) resolvedZone = match.zone;
      }
    }
    if (resolvedZone && resolvedZone.status === 'live' && !isServiceEnabledInZone(resolvedZone, serviceKey)) {
      await rollbackGroceryStock(decrementedGroceryItems);
      return res.status(400).json({
        success: false,
        message:
          serviceKey === 'mart'
            ? `Gaon Mart is not live in ${resolvedZone.name} yet.`
            : `Food delivery is temporarily unavailable in ${resolvedZone.name}.`,
      });
    }

    // Fetch dynamic delivery fee & surge fee from Zone settings (falling back to global AppConfig)
    const AppConfig = require('../models/AppConfig');
    const config = await AppConfig.findOne({ configId: 'global_config' });
    const effectiveConfig = resolvedZone?.settings
      ? {
          customerDeliveryFee: resolvedZone.settings.baseDeliveryFee ?? config?.customerDeliveryFee,
          freeDeliveryThreshold: resolvedZone.settings.freeDeliveryThreshold ?? config?.freeDeliveryThreshold,
          isRainModeActive: Boolean(resolvedZone.settings.isRainModeActive || config?.isRainModeActive),
          surgeFeeValue: resolvedZone.settings.isRainModeActive
            ? (resolvedZone.settings.surgeFee || config?.surgeFeeValue)
            : config?.surgeFeeValue,
        }
      : config;
    let dynamicDeliveryFee = calculateDeliveryFee(secureSubtotal, effectiveConfig);

    // Server-side coupon & affiliate validation
    let affiliateRef = null;
    let appliedCouponDoc = null;
    let secureCouponDiscount = 0;
    if (couponCode) {
      const Coupon = require('../models/Coupon');
      const couponDoc = await Coupon.findOne({ code: String(couponCode).toUpperCase().trim(), isActive: true });
      const applicability = validateCouponApplicability(couponDoc, {
        subtotal: secureSubtotal,
        orderType,
        restaurantId
      });
      if (!applicability.valid) {
        await rollbackGroceryStock(decrementedGroceryItems);
        return res.status(400).json({ success: false, message: applicability.message });
      }

      appliedCouponDoc = couponDoc;
      const couponResult = calculateCouponDiscount(couponDoc, secureSubtotal, dynamicDeliveryFee);
      secureCouponDiscount = couponResult.couponDiscount;
      dynamicDeliveryFee = couponResult.deliveryFee;

      if (couponDoc.isAffiliate && couponDoc.affiliateId) {
        affiliateRef = couponDoc.affiliateId;
      }
    }

    // Atomic ZaikaCoins deduction (prevents double-spend race condition)
    let appliedZaikaCoins = false;
    const coinPreview = calculateZaikaCoinsDiscount({
      useZaikaCoins,
      deliveryFee: dynamicDeliveryFee,
      availableCoins: customerObj ? ZAIKA_COINS_REQUIRED : 0
    });
    if (coinPreview.applied) {
      const deducted = await Customer.findOneAndUpdate(
        { _id: req.user.id, zaikaCoins: { $gte: ZAIKA_COINS_REQUIRED } },
        { $inc: { zaikaCoins: -ZAIKA_COINS_REQUIRED } },
        { new: true }
      );
      if (deducted) {
        dynamicDeliveryFee = coinPreview.deliveryFee;
        appliedZaikaCoins = true;
      }
    }

    const secureSurgeFee = calculateSurgeFee(effectiveConfig);
    const { deliveryFee: secureDeliveryFee, totalAmount: secureTotalAmount } = calculateOrderTotals({
      subtotal: secureSubtotal,
      deliveryFee: dynamicDeliveryFee,
      surgeFee: secureSurgeFee,
      couponDiscount: secureCouponDiscount
    });

    const order = new Order({
      restaurantId: orderType === 'food' ? restaurantId : undefined,
      vendorId: orderType === 'grocery' ? (finalVendor ? finalVendor._id : undefined) : undefined,
      zoneId: resolvedZone ? resolvedZone._id : null,
      orderType,
      customerInfo: {
        ...customerInfo,
        email: customerEmail,
        deliveryDetails: customerInfo.deliveryDetails || {}
      },
      items: validatedItems,
      subtotal: secureSubtotal,
      deliveryFee: secureDeliveryFee,
      surgeFee: secureSurgeFee,
      totalAmount: secureTotalAmount,
      usedZaikaCoins: appliedZaikaCoins,
      notes,
      paymentMethod,
      couponCode: appliedCouponDoc ? appliedCouponDoc.code : null,
      couponDiscount: secureCouponDiscount,
      affiliateId: affiliateRef
    });

    try {
      await order.save();
    } catch (saveErr) {
      await rollbackGroceryStock(decrementedGroceryItems);
      if (appliedZaikaCoins) {
        await Customer.updateOne({ _id: req.user.id }, { $inc: { zaikaCoins: ZAIKA_COINS_REQUIRED } }).catch(() => {});
      }
      throw saveErr;
    }

    // Real-time Socket.IO notifications for vendor & online delivery riders
    emitNewOrder(req, order, finalVendor?._id);

    // Track coupon usage & credit affiliate commission after order saved
    if (appliedCouponDoc) {
      try {
        appliedCouponDoc.usedCount = (appliedCouponDoc.usedCount || 0) + 1;
        await appliedCouponDoc.save();
      } catch (couponErr) {
        console.error('Error incrementing coupon usage:', couponErr);
      }
    }
    if (affiliateRef && appliedCouponDoc) {
      try {
        const Affiliate = require('../models/Affiliate');
        const affiliate = await Affiliate.findById(affiliateRef);
        if (affiliate) {
          const commission = appliedCouponDoc.commissionAmount || affiliate.commissionPerOrder || 0;
          await affiliate.addCommission(commission);
          console.log(`✅ Affiliate commission ₹${commission} credited to ${affiliate.name} for order ${order.orderId}`);
        }
      } catch (commErr) {
        console.error('Error crediting affiliate commission:', commErr);
      }
    }

    await order.generateOTP();

    if (customerEmail) {
      try {
        await sendOTP(customerEmail, order.otp.code, order.orderId);
      } catch (emailError) {
        console.error('Failed to send OTP email:', emailError);
      }
    }

    // Send push notification to vendor about new order
    try {
      const targetVendor = finalVendor || (finalRestaurant && finalRestaurant.vendorId
        ? await Vendor.findById(finalRestaurant.vendorId)
        : null);
      if (targetVendor && targetVendor.pushToken && pushNotificationService.validatePushToken(targetVendor.pushToken)) {
        await pushNotificationService.sendNewOrderToVendor(
          targetVendor.pushToken,
          order.orderId,
          customerInfo.name,
          secureTotalAmount,
          items.length
        );
        console.log(`🔔 Push notification sent to vendor for new order ${order.orderId}`);
      } else {
        console.warn(`⚠️ Vendor pushToken missing or invalid for ${orderType} order ${order.orderId}`);
      }
    } catch (notificationError) {
      console.error('Error sending push notification to vendor:', notificationError);
    }

    // Broadcast to all online delivery boys
    const onlineDeliveryBoys = await DeliveryPerson.find({ isOnline: true });
    const pushTokens = onlineDeliveryBoys.map((d) => d.pushToken).filter(Boolean);
    if (pushTokens.length > 0) {
      await pushNotificationService.sendPushNotificationToMultiple(
        pushTokens,
        'New Delivery Order',
        `Order #${order.orderId} is available. Accept quickly to get it!`,
        { orderId: order._id, type: 'new_order' }
      );
    }

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: {
        _id: order._id,
        orderId: order.orderId,
        orderType: order.orderType,
        status: order.status,
        restaurantName: orderType === 'grocery' ? 'Gaon Mart' : (finalRestaurant?.name || 'Restaurant'),
        restaurantAddress: finalRestaurant?.address?.fullAddress || finalRestaurant?.address?.street || '',
        restaurantLocation: finalRestaurant?.location?.coordinates || null,
        items: order.items,
        customerInfo: order.customerInfo,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        couponCode: order.couponCode,
        couponDiscount: order.couponDiscount || 0,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        notes: order.notes,
        estimatedDeliveryTime: order.estimatedDeliveryTime,
        otp: order.otp.code
      }
    });
  } catch (error) {
    console.error('Error placing order:', error);
    res.status(500).json({ success: false, message: 'Failed to place order' });
  }
});

// Unified role-based order list (scoped strictly to authenticated user unless admin)
router.get('/', verifyToken, getUser, async (req, res) => {
  try {
    const { status, limit = 20, page = 1 } = req.query;
    const role = isAdminRole(req.user.role) && req.query.role ? req.query.role : req.user.role;
    const userId = isAdminRole(req.user.role) && req.query.userId ? req.query.userId : req.user.id;
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const query = { isActive: true };
    if (status) query.status = status;

    if (role === 'vendor') {
      const restaurants = await Restaurant.find({ vendorId: userId }).select('_id');
      const restaurantIds = restaurants.map((r) => r._id);
      query.$or = [
        { restaurantId: { $in: restaurantIds } },
        { vendorId: userId }
      ];
    } else if (role === 'delivery') {
      query.deliveryPersonId = userId;
    } else if (role === 'customer') {
      const customer = await Customer.findById(userId);
      if (customer) {
        const orConds = [];
        if (customer.email) orConds.push({ 'customerInfo.email': customer.email });
        if (customer.phone) orConds.push({ 'customerInfo.phone': customer.phone });
        if (orConds.length > 0) query.$or = orConds;
        else return res.json({ success: true, data: [], pagination: { page: 1, limit: parseInt(limit, 10), total: 0, pages: 0 } });
      }
    }

    const orders = await Order.find(query)
      .populate('restaurantId', 'name cuisine address location contact')
      .populate('deliveryPersonId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);
    const total = await Order.countDocuments(query);
    const mappedOrders = orders.map((order) => ({ ...order.toObject(), id: order._id }));
    res.json({
      success: true,
      data: mappedOrders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Unified order list error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch orders' });
  }
});

// Get order by ID (authorized owner or admin only)
router.get('/:id', verifyToken, getUser, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('restaurantId', 'name cuisine address contact')
      .populate('deliveryPersonId', 'name phone vehicleDetails');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const allowed = await canUserAccessOrder(req, order);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this order' });
    }

    res.json({ success: true, data: order });
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch order' });
  }
});

// Update order status (authorized vendor, delivery partner, or admin only)
router.patch('/:id/status', [
  verifyToken,
  getUser,
  body('status').isIn(['Order Placed', 'Accepted', 'Preparing', 'Ready for Delivery', 'Out for Delivery', 'Arriving Soon', 'Delivered', 'Cancelled'])
    .withMessage('Invalid status')
], async (req, res) => {
  try {
    if (!['vendor', 'delivery', 'admin', 'super_admin', 'moderator'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized to update order status' });
    }
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }

    const { status } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const allowed = await canUserAccessOrder(req, order);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this order' });
    }

    // Assign an available delivery person before transitioning to Ready / Out for Delivery
    if (['Ready for Delivery', 'Out for Delivery'].includes(status) && !order.deliveryPersonId) {
      const availableDeliveryPerson = await DeliveryPerson.findOne({
        isActive: true,
        isAvailable: true,
        isOnline: true
      });
      if (!availableDeliveryPerson) {
        return res.status(400).json({
          success: false,
          message: 'No delivery boys are currently online and available. Cannot dispatch order.'
        });
      }
      order.deliveryPersonId = availableDeliveryPerson._id;
      order.assignedTo = availableDeliveryPerson._id;
    }

    const oldStatus = order.status;
    await order.updateStatus(status);
    emitOrderStatus(req, order);

    if (oldStatus !== status) {
      await notifyCustomerOnStatusChange(order, status, req.body.reason);
    }
    await notifyAssignedDeliveryBoy(order, status);

    res.json({
      success: true,
      message: 'Order status updated successfully',
      data: {
        orderId: order.orderId,
        status: order.status,
        estimatedDeliveryTime: order.estimatedDeliveryTime
      }
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ success: false, message: 'Failed to update order status' });
  }
});

// Verify OTP for delivery (assigned delivery partner or admin only)
router.post('/:id/verify-otp', [
  verifyToken,
  getUser,
  body('otp').isLength({ min: 4, max: 4 }).isNumeric().withMessage('Valid 4-digit OTP is required')
], async (req, res) => {
  try {
    if (!isAdminRole(req.user.role) && req.user.role !== 'delivery') {
      return res.status(403).json({ success: false, message: 'Only assigned delivery partner can verify OTP' });
    }
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }

    const { otp } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!isAdminRole(req.user.role) && (!order.deliveryPersonId || order.deliveryPersonId.toString() !== req.user.id)) {
      return res.status(403).json({ success: false, message: 'Not authorized for this order' });
    }

    if (!order.verifyOTP(otp)) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }

    await order.updateStatus('Delivered');

    if (order.deliveryPersonId) {
      const deliveryPerson = await DeliveryPerson.findById(order.deliveryPersonId);
      if (deliveryPerson) {
        const commission = calculateDeliveryCommission(order.totalAmount, deliveryPerson.commission);
        await deliveryPerson.addEarnings(commission);
        await deliveryPerson.updateDeliveryStats('Delivered');
      }
    }

    if (order.customerInfo && order.customerInfo.email) {
      try {
        const customer = await Customer.findOne({ email: order.customerInfo.email });
        if (customer && customer.pushToken) {
          const restaurant = await Restaurant.findById(order.restaurantId);
          const restaurantName = restaurant ? restaurant.name : 'Restaurant';
          await pushNotificationService.sendOrderStatusUpdate(
            customer.pushToken,
            order.orderId,
            'Delivered',
            restaurantName
          );
          console.log(`Push notification sent for order ${order.orderId} delivery completion`);
        }
      } catch (notificationError) {
        console.error('Error sending delivery completion notification:', notificationError);
      }
    }

    res.json({
      success: true,
      message: 'OTP verified successfully. Order marked as delivered.',
      data: {
        orderId: order.orderId,
        status: order.status
      }
    });
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ success: false, message: 'Failed to verify OTP' });
  }
});

// Cancel order
router.patch('/:id/cancel', verifyToken, getUser, async (req, res) => {
  try {
    console.log('Cancel order request:', {
      orderId: req.params.id,
      reason: req.body.reason,
      userId: req.user.id,
      userRole: req.user.role,
      userEmail: req.userDetails.email
    });

    const { reason } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (['Delivered', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({ success: false, message: 'Order cannot be cancelled' });
    }

    const userId = req.user.id;
    const userRole = req.user.role;
    let allowed = false;

    console.log('Authorization check:', {
      userRole,
      orderCustomerEmail: order.customerInfo?.email,
      userEmail: req.userDetails.email,
      orderRestaurantId: order.restaurantId
    });

    if (userRole === 'customer' && order.customerInfo && req.userDetails.email && order.customerInfo.email === req.userDetails.email) {
      allowed = true;
      console.log('Customer authorization granted');
    }

    if (userRole === 'vendor') {
      const restaurant = await Restaurant.findById(order.restaurantId);
      console.log('Vendor check:', {
        restaurantFound: !!restaurant,
        restaurantVendorId: restaurant?.vendorId,
        userId,
        match: restaurant?.vendorId?.toString() === userId
      });
      if (restaurant && restaurant.vendorId && restaurant.vendorId.toString() === userId) {
        allowed = true;
        console.log('Vendor authorization granted');
      }
    }

    if (!allowed) {
      console.log('Authorization denied');
      return res.status(403).json({ success: false, message: 'You are not authorized to cancel this order.' });
    }

    // Atomic cancel transition prevents double-cancel refund race conditions
    const cancelledOrder = await Order.findOneAndUpdate(
      { _id: order._id, status: { $nin: ['Delivered', 'Cancelled'] } },
      {
        $set: { status: 'Cancelled', cancellationReason: reason || null },
        $push: { statusHistory: { status: 'Cancelled', timestamp: new Date() } }
      },
      { new: true }
    );
    if (!cancelledOrder) {
      return res.status(400).json({ success: false, message: 'Order cannot be cancelled' });
    }

    // Restore Gaon Mart grocery stock atomically
    await restoreCancelledOrderStock(cancelledOrder);

    // Refund ZaikaCoins if used on this order
    if (cancelledOrder.usedZaikaCoins && cancelledOrder.customerInfo?.email) {
      await Customer.updateOne(
        { email: cancelledOrder.customerInfo.email },
        { $inc: { zaikaCoins: ZAIKA_COINS_REQUIRED } }
      ).catch(() => {});
    }

    emitOrderStatus(req, cancelledOrder);

    if (order.customerInfo && order.customerInfo.email) {
      try {
        const customer = await Customer.findOne({ email: order.customerInfo.email });
        if (customer && customer.pushToken) {
          const restaurant = await Restaurant.findById(order.restaurantId);
          const restaurantName = restaurant ? restaurant.name : 'Restaurant';
          await pushNotificationService.sendOrderStatusUpdate(
            customer.pushToken,
            order.orderId,
            'Cancelled',
            restaurantName
          );
          console.log(`Push notification sent for order ${order.orderId} cancellation`);
        }
      } catch (notificationError) {
        console.error('Error sending cancellation notification:', notificationError);
      }
    }

    res.json({
      success: true,
      message: 'Order cancelled successfully',
      data: {
        orderId: order.orderId,
        status: order.status,
        cancellationReason: order.cancellationReason
      }
    });
  } catch (error) {
    console.error('Error cancelling order:', error);
    res.status(500).json({ success: false, message: 'Failed to cancel order' });
  }
});

// Rate order (authenticated customer who owns the order only)
router.post('/:id/rate', [
  verifyToken,
  getUser,
  requireCustomer,
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('review').optional().isString().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }

    const { rating, review } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const allowed = await canUserAccessOrder(req, order);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Not authorized to rate this order' });
    }

    if (order.status !== 'Delivered') {
      return res.status(400).json({ success: false, message: 'Can only rate delivered orders' });
    }
    if (order.rating) {
      return res.status(400).json({ success: false, message: 'Order already rated' });
    }

    order.rating = rating;
    order.review = review;
    await order.save();

    if (order.restaurantId) {
      const restaurant = await Restaurant.findById(order.restaurantId);
      if (restaurant) {
        await restaurant.updateRating(rating);
      }
    }

    res.json({
      success: true,
      message: 'Order rated successfully',
      data: {
        orderId: order.orderId,
        rating: order.rating,
        review: order.review
      }
    });
  } catch (error) {
    console.error('Error rating order:', error);
    res.status(500).json({ success: false, message: 'Failed to rate order' });
  }
});

// Delivery boy accepts an order
router.post('/:orderId/accept', verifyToken, requireDelivery, async (req, res) => {
  const { orderId } = req.params;
  const deliveryBoyId = req.user.id;
  try {
    const activeOrder = await Order.findOne({
      assignedTo: deliveryBoyId,
      status: { $in: ['Accepted', 'Preparing', 'Ready for Delivery', 'Out for Delivery'] }
    });
    if (activeOrder) {
      return res.status(400).json({ success: false, message: 'You already have an active order.' });
    }
    const order = await Order.findOneAndUpdate(
      { _id: orderId, assignedTo: null, status: { $in: ['Order Placed'] } },
      { assignedTo: deliveryBoyId, deliveryPersonId: deliveryBoyId, status: 'Accepted' },
      { new: true }
    );
    if (!order) {
      return res.status(400).json({ success: false, message: 'Order already assigned or not available.' });
    }
    emitOrderStatus(req, order);
    res.json({ success: true, message: 'Order assigned to you.', order });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to accept order.' });
  }
});

// Delivery boy completes an order
router.post('/:orderId/complete', verifyToken, requireDelivery, async (req, res) => {
  const { orderId } = req.params;
  const deliveryBoyId = req.user.id;
  try {
    const order = await Order.findOne({ _id: orderId, assignedTo: deliveryBoyId });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found or not assigned to you.' });
    }
    order.status = 'Delivered';
    await order.save();
    emitOrderStatus(req, order);
    res.json({ success: true, message: 'Order marked as delivered.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to complete order.' });
  }
});

module.exports = router;
