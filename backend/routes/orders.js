const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const DeliveryPerson = require('../models/DeliveryPerson');
const { body, validationResult } = require('express-validator');
const sendOTP = require('../utils/emailService');
const Customer = require('../models/Customer');
const mongoose = require('mongoose');
const pushNotificationService = require('../services/pushNotificationService');
const { verifyToken, getUser, requireDelivery } = require('../middleware/auth');

// Validation middleware
const validateOrder = [
  body('restaurantId').isMongoId().withMessage('Invalid restaurant ID'),
  body('customerInfo.name').notEmpty().withMessage('Customer name is required'),
  body('customerInfo.phone').isMobilePhone('en-IN').withMessage('Valid phone number is required'),
  body('customerInfo.address').notEmpty().withMessage('Delivery address is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.name').notEmpty().withMessage('Item name is required'),
  body('items.*.price').isNumeric().withMessage('Valid price is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Valid quantity is required'),
  body('totalAmount').isNumeric().withMessage('Valid total amount is required')
];

// Place new order
router.post('/', validateOrder, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const {
      restaurantId,
      customerId,
      customerInfo,
      items,
      subtotal,
      deliveryFee = 20,
      surgeFee = 0,
      totalAmount,
      notes,
      paymentMethod = 'Cash on Delivery',
      useZaikaCoins = false,
      couponCode = null,
      couponDiscount = 0
    } = req.body;

    // --- ENFORCE GAON MART MAX QUANTITY ---
    const GroceryItem = require('../models/GroceryItem');
    for (const item of items) {
      if (item.menuItemId) {
        try {
          const groceryItem = await GroceryItem.findById(item.menuItemId);
          if (groceryItem && groceryItem.maxQuantityPerUser > 0) {
            if (item.quantity > groceryItem.maxQuantityPerUser) {
              return res.status(400).json({
                success: false,
                message: `You can only order up to ${groceryItem.maxQuantityPerUser} of ${groceryItem.name}`
              });
            }
          }
        } catch(e) {} // Not a grocery item, ignore
      }
    }
    // ----------------------------------------

    // Fetch dynamic delivery fee from AppConfig
    const AppConfig = require('../models/AppConfig');
    let config = await AppConfig.findOne({ configId: 'global_config' });
    let dynamicDeliveryFee = config?.customerDeliveryFee !== undefined ? config.customerDeliveryFee : 20;
    
    // Check for free delivery threshold
    if (config?.freeDeliveryThreshold && subtotal >= config.freeDeliveryThreshold) {
      dynamicDeliveryFee = 0;
    }
    
    // Get customer email and check zaika coins for order lookup
    let customerEmail = null;
    let customerObj = null;
    if (customerId) {
      const customer = await Customer.findById(customerId);
      if (customer) {
        customerEmail = customer.email;
        customerObj = customer;
      }
    }

    // Process Zaika Coins for free delivery
    let appliedZaikaCoins = false;
    if (useZaikaCoins && customerObj && customerObj.zaikaCoins >= 10) {
      dynamicDeliveryFee = 0;
      appliedZaikaCoins = true;
      // Deduct 10 coins
      customerObj.zaikaCoins -= 10;
      await customerObj.save();
    }
    
    // Check Rain Mode / Surge Pricing from backend config
    let secureSurgeFee = 0;
    if (config?.isRainModeActive) {
      secureSurgeFee = config?.surgeFeeValue || 15; // default to 15 if not set
    }
    
    // Override the request's deliveryFee with our trusted dynamic fee
    // We also recalculate the totalAmount to be secure
    const secureDeliveryFee = dynamicDeliveryFee;
    const secureTotalAmount = subtotal + secureDeliveryFee + secureSurgeFee - couponDiscount;
    // Verify restaurant exists and is open
    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant not found'
      });
    }

    if (!restaurant.isOpen || !restaurant.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant is currently closed'
      });
    }

    // Check if vendor is live
    const Vendor = require('../models/Vendor');
    const vendor = await Vendor.findOne({ restaurantId: restaurantId });
    if (!vendor || !vendor.isLive) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant is currently offline. Please try again later.'
      });
    }

    // Verify minimum order amount
    if (subtotal < restaurant.minOrder) {
      const shortfall = restaurant.minOrder - subtotal;
      return res.status(400).json({
        success: false,
        message: `Minimum order amount is ₹${restaurant.minOrder}. Add ₹${shortfall} more to your cart.`,
        errorType: 'MIN_ORDER_NOT_MET',
        data: {
          currentAmount: subtotal,
          minimumAmount: restaurant.minOrder,
          shortfall: shortfall,
          restaurantName: restaurant.name
        }
      });
    }

    // ─── Affiliate Coupon Tracking ───────────────────────────────
    let affiliateRef = null;
    if (couponCode) {
      try {
        const Coupon = require('../models/Coupon');
        const Affiliate = require('../models/Affiliate');
        const couponDoc = await Coupon.findOne({ code: couponCode.toUpperCase(), isActive: true });
        if (couponDoc && couponDoc.isAffiliate && couponDoc.affiliateId) {
          affiliateRef = couponDoc.affiliateId;
        }
      } catch (affiliateErr) {
        console.error('Affiliate coupon lookup error:', affiliateErr);
      }
    }

    // Create order with enhanced delivery information
    const order = new Order({
      restaurantId,
      customerInfo: {
        ...customerInfo,
        email: customerEmail,
        deliveryDetails: customerInfo.deliveryDetails || {}
      },
      items: items.map(item => ({
        menuItemId: item.menuItemId || new mongoose.Types.ObjectId(), // Generate if not provided
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        totalPrice: item.price * item.quantity,
        addons: item.addons || []
      })),
      subtotal,
      deliveryFee: secureDeliveryFee,
      surgeFee: secureSurgeFee,
      totalAmount: secureTotalAmount,
      usedZaikaCoins: appliedZaikaCoins,
      notes,
      paymentMethod,
      couponCode: couponCode ? couponCode.toUpperCase() : null,
      couponDiscount: couponDiscount || 0,
      affiliateId: affiliateRef
    });

    await order.save();

    // ─── Credit affiliate commission after order saved ────────────
    if (affiliateRef) {
      try {
        const Coupon = require('../models/Coupon');
        const Affiliate = require('../models/Affiliate');
        const couponDoc = await Coupon.findOne({ code: couponCode.toUpperCase() });
        const affiliate = await Affiliate.findById(affiliateRef);
        if (affiliate && couponDoc) {
          const commission = couponDoc.commissionAmount || affiliate.commissionPerOrder || 0;
          await affiliate.addCommission(commission);
          // Also increment usedCount on coupon
          couponDoc.usedCount = (couponDoc.usedCount || 0) + 1;
          await couponDoc.save();
          console.log(`✅ Affiliate commission ₹${commission} credited to ${affiliate.name} for order ${order.orderId}`);
        }
      } catch (commErr) {
        console.error('Error crediting affiliate commission:', commErr);
      }
    }

    // Generate OTP for delivery verification
    await order.generateOTP();

    // Send OTP to customer (if email is provided)
    if (customerEmail) {
      try {
        await sendOTP(customerEmail, order.otp.code, order.orderId);
      } catch (emailError) {
        console.error('Failed to send OTP email:', emailError);
      }
    }

    // Send push notification to vendor about new order
    try {
      // Two-step lookup: Restaurant → Vendor (for reliable pushToken access)
      const Vendor = require('../models/Vendor');
      const restaurantDoc = await Restaurant.findById(restaurantId);
      if (restaurantDoc && restaurantDoc.vendorId) {
        const vendorDoc = await Vendor.findById(restaurantDoc.vendorId);
        if (vendorDoc && vendorDoc.pushToken && pushNotificationService.validatePushToken(vendorDoc.pushToken)) {
          await pushNotificationService.sendNewOrderToVendor(
            vendorDoc.pushToken,
            order.orderId,
            customerInfo.name,
            secureTotalAmount,
            items.length
          );
          console.log(`🔔 Push notification sent to vendor for new order ${order.orderId}`);
        } else {
          console.warn(`⚠️ Vendor pushToken missing or invalid for restaurant ${restaurantId}`);
        }
      }
    } catch (notificationError) {
      console.error('Error sending push notification to vendor:', notificationError);
      // Don't fail the request if notification fails
    }

    // After order is created, broadcast to all online delivery boys
    const onlineDeliveryBoys = await DeliveryPerson.find({ isOnline: true });
    const pushTokens = onlineDeliveryBoys.map(d => d.pushToken).filter(Boolean);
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
        status: order.status,
        restaurantName: restaurant.name,
        restaurantAddress: restaurant.address?.fullAddress || restaurant.address?.street || '',
        restaurantLocation: restaurant.location?.coordinates || null,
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
        otp: order.otp.code,
      }
    });

  } catch (error) {
    console.error('Error placing order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to place order'
    });
  }
});

// Unified role-based order list
router.get('/', async (req, res) => {
  try {
    const { role, userId, status, limit = 20, page = 1 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    let query = { isActive: true };
    if (status) query.status = status;
    if (role && userId) {
      if (role === 'vendor') {
        // Find all restaurants for this vendor
        const restaurants = await Restaurant.find({ vendorId: userId }).select('_id');
        const restaurantIds = restaurants.map(r => r._id);
        query.restaurantId = { $in: restaurantIds };
      } else if (role === 'delivery') {
        query.deliveryPersonId = userId;
      } else if (role === 'customer') {
        // Find customer by id and use email for order lookup
        const customer = await Customer.findById(userId);
        if (customer) query['customerInfo.email'] = customer.email;
      }
    }
    const orders = await Order.find(query)
      .populate('restaurantId', 'name cuisine address location contact')
      .populate('deliveryPersonId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);
    const total = await Order.countDocuments(query);
    // Map _id to id for frontend
    const mappedOrders = orders.map(order => ({ ...order.toObject(), id: order._id }));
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

// Get order by ID
router.get('/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('restaurantId', 'name cuisine address contact')
      .populate('deliveryPersonId', 'name phone vehicleDetails');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      data: order
    });

  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch order'
    });
  }
});

// Update order status
router.patch('/:id/status', [
  body('status').isIn(['Order Placed', 'Accepted', 'Preparing', 'Ready for Delivery', 'Out for Delivery', 'Arriving Soon', 'Delivered', 'Cancelled'])
    .withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { status } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // If status is "Ready for Delivery" or "Out for Delivery", assign delivery person FIRST
    if (['Ready for Delivery', 'Out for Delivery'].includes(status) && !order.deliveryPersonId) {
      const availableDeliveryPerson = await DeliveryPerson.findOne({
        isActive: true,
        isAvailable: true,
        isOnline: true // Also ensure they are online
      });

      if (!availableDeliveryPerson) {
        return res.status(400).json({
          success: false,
          message: 'No delivery boys are currently online and available. Cannot dispatch order.'
        });
      }
      
      order.deliveryPersonId = availableDeliveryPerson._id;
      order.assignedTo = availableDeliveryPerson._id;
      // We don't save here yet, it will be saved in updateStatus
    }

    // Store old status for comparison
    const oldStatus = order.status;

    // Update order status (this saves the order)
    await order.updateStatus(status);

    // Emit real-time status update via Socket.io
    const io = req.app.get('io');
    if (io) {
      io.to(`order_${order.orderId}`).emit('orderStatusUpdated', {
        orderId: order.orderId,
        status: order.status,
        updatedAt: new Date()
      });
      console.log(`📡 Socket real-time event sent for order_${order.orderId}`);
    }

    // Send push notifications based on status change
    if (oldStatus !== status && order.customerInfo && order.customerInfo.email) {
      try {
        const restaurant = await Restaurant.findById(order.restaurantId);
        const restaurantName = restaurant ? restaurant.name : 'Restaurant';
        const customer = await Customer.findOne({ email: order.customerInfo.email });

        if (customer && customer.pushToken) {
          // Send appropriate notification based on status
          switch (status) {
            case 'Accepted':
              const estimatedTime = order.estimatedDeliveryTime || '30-45';
              await pushNotificationService.sendOrderAcceptedToCustomer(
                customer.pushToken,
                order.orderId,
                restaurantName,
                estimatedTime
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

            case 'Ready for Delivery':
              // Notify delivery boys that order is ready
              const onlineDeliveryBoys = await DeliveryPerson.find({
                isOnline: true,
                isAvailable: true
              });
              const deliveryTokens = onlineDeliveryBoys.map(d => d.pushToken).filter(Boolean);

              if (deliveryTokens.length > 0) {
                const distance = order.deliveryDistance || 'N/A';
                await pushNotificationService.sendOrderReadyForDeliveryBoys(
                  deliveryTokens,
                  order.orderId,
                  restaurantName,
                  order.customerInfo.name,
                  distance,
                  order.totalAmount
                );
                console.log(`🚗 Order Ready notification sent to ${deliveryTokens.length} delivery boys for ${order.orderId}`);
              }

              // Also notify customer that order is ready
              await pushNotificationService.sendOrderStatusUpdate(
                customer.pushToken,
                order.orderId,
                'Your order is ready for delivery',
                restaurantName
              );
              break;

            case 'Out for Delivery':
              // Notify customer with delivery boy info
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
              const cancellationReason = req.body.reason || 'Due to unavailability';
              await pushNotificationService.sendOrderCancelledNotification(
                customer.pushToken,
                order.orderId,
                cancellationReason
              );
              console.log(`❌ Order Cancelled notification sent for ${order.orderId}`);
              break;
          }
        }
      } catch (notificationError) {
        console.error('Error sending push notification:', notificationError);
        // Don't fail the request if notification fails
      }
    }

    // ─── Notify assigned delivery boy when status changes ────────────────
    if (order.deliveryPersonId) {
      try {
        const deliveryPerson = await DeliveryPerson.findById(order.deliveryPersonId);
        if (deliveryPerson && deliveryPerson.pushToken && pushNotificationService.validatePushToken(deliveryPerson.pushToken)) {
          let deliveryTitle = null;
          let deliveryBody = null;
          switch (status) {
            case 'Accepted':
              deliveryTitle = '📋 Order Assigned';
              deliveryBody = `Order #${order.orderId} has been accepted. Get ready for pickup!`;
              break;
            case 'Preparing':
              deliveryTitle = '👨‍🍳 Order Being Prepared';
              deliveryBody = `Order #${order.orderId} is being prepared. Be ready soon.`;
              break;
            case 'Ready for Delivery':
              deliveryTitle = '🍽️ Order Ready!';
              deliveryBody = `Order #${order.orderId} is ready. Head to the restaurant for pickup!`;
              break;
            case 'Cancelled':
              deliveryTitle = '❌ Order Cancelled';
              deliveryBody = `Order #${order.orderId} has been cancelled.`;
              break;
            default:
              break;
          }
          if (deliveryTitle) {
            await pushNotificationService.sendPushNotification(
              deliveryPerson.pushToken,
              deliveryTitle,
              deliveryBody,
              { type: 'order_update', orderId: order._id.toString(), status },
              { priority: 'high', channelId: 'order-notifications' }
            );
            console.log(`🚴 Delivery boy notification sent for order ${order.orderId}: ${status}`);
          }
        }
      } catch (deliveryNotifError) {
        console.error('Error sending delivery boy notification:', deliveryNotifError);
        // Don't fail the request if notification fails
      }
    }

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
    res.status(500).json({
      success: false,
      message: 'Failed to update order status'
    });
  }
});

// Verify OTP for delivery
router.post('/:id/verify-otp', [
  body('otp').isLength({ min: 4, max: 4 }).isNumeric().withMessage('Valid 4-digit OTP is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { otp } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Verify OTP
    const isValidOTP = order.verifyOTP(otp);

    if (!isValidOTP) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP'
      });
    }

    // Update order status to delivered
    await order.updateStatus('Delivered');

    // Update delivery person stats
    if (order.deliveryPersonId) {
      const deliveryPerson = await DeliveryPerson.findById(order.deliveryPersonId);
      if (deliveryPerson) {
        const commission = (order.totalAmount * deliveryPerson.commission) / 100;
        await deliveryPerson.addEarnings(commission);
        await deliveryPerson.updateDeliveryStats('Delivered');
      }
    }

    // Send push notification to customer about delivery completion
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
        // Don't fail the request if notification fails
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
    res.status(500).json({
      success: false,
      message: 'Failed to verify OTP'
    });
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
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }
    // Check if order can be cancelled
    if (['Delivered', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: 'Order cannot be cancelled'
      });
    }
    // Authorization: Only customer or vendor can cancel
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
      // Find vendor for this restaurant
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
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to cancel this order.'
      });
    }

    console.log('Authorization granted, proceeding with cancellation');
    // Save cancellation reason
    order.cancellationReason = reason || null;
    await order.updateStatus('Cancelled');
    await order.save();

    // Send push notification to customer about order cancellation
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
        // Don't fail the request if notification fails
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
    res.status(500).json({
      success: false,
      message: 'Failed to cancel order'
    });
  }
});

// Rate order
router.post('/:id/rate', [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('review').optional().isString().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { rating, review } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    if (order.status !== 'Delivered') {
      return res.status(400).json({
        success: false,
        message: 'Can only rate delivered orders'
      });
    }

    if (order.rating) {
      return res.status(400).json({
        success: false,
        message: 'Order already rated'
      });
    }

    order.rating = rating;
    order.review = review;
    await order.save();

    // Update restaurant rating
    const restaurant = await Restaurant.findById(order.restaurantId);
    if (restaurant) {
      await restaurant.updateRating(rating);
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
    res.status(500).json({
      success: false,
      message: 'Failed to rate order'
    });
  }
});

// Delivery boy accepts an order
router.post('/:orderId/accept', verifyToken, requireDelivery, async (req, res) => {
  const { orderId } = req.params;
  const deliveryBoyId = req.user.id;
  try {
    // Check if delivery boy has an active order
    const activeOrder = await Order.findOne({
      assignedTo: deliveryBoyId,
      status: { $in: ['Accepted', 'Preparing', 'Ready for Delivery', 'Out for Delivery'] }
    });
    if (activeOrder) {
      return res.status(400).json({ success: false, message: 'You already have an active order.' });
    }
    // Atomic assignment: only assign if not already assigned
    const order = await Order.findOneAndUpdate(
      { _id: orderId, assignedTo: null, status: { $in: ['Order Placed'] } },
      { assignedTo: deliveryBoyId, deliveryPersonId: deliveryBoyId, status: 'Accepted' },
      { new: true }
    );
    if (!order) {
      return res.status(400).json({ success: false, message: 'Order already assigned or not available.' });
    }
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
    res.json({ success: true, message: 'Order marked as delivered.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to complete order.' });
  }
});

// ─── RATE ORDER: Customer rates a delivered order ─────────────────────────────
// POST /api/orders/:orderId/rate
router.post('/:orderId/rate', verifyToken, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { rating, review } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    }

    const order = await Order.findById(orderId)
      .populate('restaurantId', '_id name');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.status !== 'Delivered') {
      return res.status(400).json({ success: false, message: 'You can only rate delivered orders' });
    }

    if (order.rating) {
      return res.status(400).json({ success: false, message: 'You have already rated this order' });
    }

    order.rating = rating;
    order.review = review?.trim() || '';
    await order.save();

    // Update restaurant average rating
    try {
      const Restaurant = require('../models/Restaurant');
      const restaurantId = order.restaurantId?._id || order.restaurantId;
      if (restaurantId) {
        const allRatedOrders = await Order.find({
          restaurantId,
          rating: { $exists: true, $ne: null }
        }).select('rating');
        if (allRatedOrders.length > 0) {
          const avgRating = allRatedOrders.reduce((sum, o) => sum + o.rating, 0) / allRatedOrders.length;
          await Restaurant.findByIdAndUpdate(restaurantId, {
            rating: Math.round(avgRating * 10) / 10,
            totalRatings: allRatedOrders.length
          });
        }
      }
    } catch (ratingErr) {
      console.error('Error updating restaurant rating:', ratingErr);
      // Non-critical, don't fail the request
    }

    res.json({
      success: true,
      message: 'Thank you for your rating!',
      data: { rating: order.rating, review: order.review }
    });
  } catch (error) {
    console.error('Error rating order:', error);
    res.status(500).json({ success: false, message: 'Failed to submit rating' });
  }
});

module.exports = router;