const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Restaurant = require('../../models/Restaurant');
const Order = require('../../models/Order');
const Vendor = require('../../models/Vendor');
const DeliveryPerson = require('../../models/DeliveryPerson');
const Admin = require('../../models/Admin');
const AuditLog = require('../../models/AuditLog');
const AppConfig = require('../../models/AppConfig');
const Affiliate = require('../../models/Affiliate');
const Coupon = require('../../models/Coupon');
const Payout = require('../../models/Payout');

// Helper to log admin actions
const logAdminAction = async (req, action, targetId = null, details = null) => {
  try {
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'super_admin')) return;
    const admin = await Admin.findById(req.user.id);
    if (!admin) return;

    await AuditLog.create({
      adminId: admin._id,
      adminName: admin.name || admin.email,
      action,
      targetId,
      details
    });
  } catch (error) {
    console.error('Failed to log admin action:', error);
  }
};

// Get admin dashboard stats
router.get('/dashboard', async (req, res) => {
  try {
    // Get counts
    const totalRestaurants = await Restaurant.countDocuments({ isActive: true });
    const totalVendors = await Vendor.countDocuments({ isActive: true });
    const totalDeliveryPersons = await DeliveryPerson.countDocuments({ isActive: true });
    const totalOrders = await Order.countDocuments({ isActive: true });

    // Get revenue stats
    const orders = await Order.find({ isActive: true });

    // Only count non-cancelled orders for revenue & earnings
    const validOrders = orders.filter(o => o.status !== 'Cancelled');

    const totalRevenue = validOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);

    // Today's revenue
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayRevenue = validOrders
      .filter(order => order.createdAt && order.createdAt >= today)
      .reduce((sum, order) => sum + (order.totalAmount || 0), 0);

    // This month's revenue
    const monthAgo = new Date();
    monthAgo.setMonth(monthAgo.getMonth() - 1);
    const thisMonthRevenue = validOrders
      .filter(order => order.createdAt && order.createdAt >= monthAgo)
      .reduce((sum, order) => sum + (order.totalAmount || 0), 0);

    // Calculate admin earnings (10% commission from vendors + ₹8 delivery charge per order)
    const vendors = await Vendor.find({ isActive: true });
    const deliveryPersons = await DeliveryPerson.find({ isActive: true });

    // Constants for admin earnings calculation
    const VENDOR_COMMISSION_RATE = 10; // 10% commission
    let config = await AppConfig.findOne({ configId: 'global_config' });
    const DELIVERY_CHARGE = config?.deliveryCharge || 8; // dynamic delivery charge

    // Calculate total admin earnings from vendor commissions + delivery charges
    const totalAdminEarnings = validOrders.reduce((sum, order) => {
      const vendor = vendors.find(v => v.restaurantId && v.restaurantId.toString() === order.restaurantId.toString());
      if (vendor) {
        const commission = (order.totalAmount * VENDOR_COMMISSION_RATE) / 100;
        const deliveryCharge = DELIVERY_CHARGE;
        return sum + commission + deliveryCharge;
      }
      return sum;
    }, 0);

    // Calculate today's admin earnings
    const todayAdminEarnings = validOrders
      .filter(order => order.createdAt && order.createdAt >= today)
      .reduce((sum, order) => {
        const vendor = vendors.find(v => v.restaurantId && v.restaurantId.toString() === order.restaurantId.toString());
        if (vendor) {
          const commission = (order.totalAmount * VENDOR_COMMISSION_RATE) / 100;
          const deliveryCharge = DELIVERY_CHARGE;
          return sum + commission + deliveryCharge;
        }
        return sum;
      }, 0);

    // Calculate this month's admin earnings
    const thisMonthAdminEarnings = validOrders
      .filter(order => order.createdAt && order.createdAt >= monthAgo)
      .reduce((sum, order) => {
        const vendor = vendors.find(v => v.restaurantId && v.restaurantId.toString() === order.restaurantId.toString());
        if (vendor) {
          const commission = (order.totalAmount * VENDOR_COMMISSION_RATE) / 100;
          const deliveryCharge = DELIVERY_CHARGE;
          return sum + commission + deliveryCharge;
        }
        return sum;
      }, 0);

    // Order status counts
    const orderStatusCounts = await Order.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const statusCounts = {};
    orderStatusCounts.forEach(item => {
      statusCounts[item._id] = item.count;
    });

    // Generate last 7 days chart data
    const chartData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateString = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      const dayStart = new Date(d);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(d);
      dayEnd.setHours(23, 59, 59, 999);

      const dayOrders = orders.filter(o => o.createdAt && o.createdAt >= dayStart && o.createdAt <= dayEnd);
      const dayRevenue = dayOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

      chartData.push({
        date: dateString,
        revenue: dayRevenue,
        orders: dayOrders.length
      });
    }

    // Recent 5 orders
    const recentOrders = await Order.find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('restaurantId', 'name image')
      .lean();

    // Top 5 restaurants by order count
    const topRestaurantsPipeline = await Order.aggregate([
      { $match: { isActive: true, status: 'Delivered' } },
      { $group: { _id: '$restaurantId', orders: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } },
      { $sort: { orders: -1 } },
      { $limit: 5 }
    ]);

    const topRestaurants = await Promise.all(topRestaurantsPipeline.map(async (item) => {
      const r = await Restaurant.findById(item._id).select('name image').lean();
      return {
        _id: item._id,
        orders: item.orders,
        revenue: item.revenue,
        name: r ? r.name : 'Unknown',
        image: r ? r.image : null
      };
    }));

    const Zone = require('../../models/Zone');
    const allZones = await Zone.find({ isActive: true }).select('status waitlistCount').lean();
    const zoneSummary = {
      totalZones: allZones.length,
      liveZones: allZones.filter((z) => z.status === 'live').length,
      comingSoonZones: allZones.filter((z) => z.status === 'coming_soon').length,
      draftZones: allZones.filter((z) => z.status === 'draft').length,
      pausedZones: allZones.filter((z) => z.status === 'paused').length,
      totalWaitlist: allZones.reduce((sum, z) => sum + (z.waitlistCount || 0), 0),
    };

    res.json({
      success: true,
      data: {
        totalRestaurants,
        totalVendors,
        totalDeliveryPersons,
        totalOrders,
        totalRevenue,
        todayRevenue,
        thisMonthRevenue,
        totalAdminEarnings,
        todayAdminEarnings,
        thisMonthAdminEarnings,
        orderStatusCounts: statusCounts,
        chartData,
        recentOrders,
        topRestaurants,
        zoneSummary
      }
    });
  } catch (error) {
    console.error('Error fetching admin dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard data',
      error: error.message
    });
  }
});

// GET admin earnings details
router.get('/earnings', async (req, res) => {
  try {
    const { period = 'all' } = req.query;

    // Get all orders
    let ordersQuery = { isActive: true };

    if (period === 'today') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      ordersQuery.createdAt = { $gte: today };
    } else if (period === 'week') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      ordersQuery.createdAt = { $gte: weekAgo };
    } else if (period === 'month') {
      const monthAgo = new Date();
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      ordersQuery.createdAt = { $gte: monthAgo };
    }

    const allOrders = await Order.find(ordersQuery).populate('restaurantId', 'name');
    // Only count non-cancelled orders for earnings
    const orders = allOrders.filter(o => o.status !== 'Cancelled');
    const vendors = await Vendor.find({ isActive: true });

    console.log(`Found ${orders.length} orders and ${vendors.length} vendors`);

    // Constants for admin earnings calculation
    const VENDOR_COMMISSION_RATE = 10; // 10% commission
    let config = await AppConfig.findOne({ configId: 'global_config' });
    const DELIVERY_CHARGE = config?.deliveryCharge || 8; // dynamic delivery charge

    // Calculate earnings breakdown
    const earningsBreakdown = orders.reduce((acc, order) => {
      try {
        // Skip orders without restaurantId or if restaurantId is null/undefined
        if (!order.restaurantId) {
          console.log('Skipping order without restaurantId:', order._id);
          return acc;
        }

        // Ensure both restaurantId values are valid before comparing
        const orderRestaurantId = order.restaurantId.toString();

        const vendor = vendors.find(v => {
          if (!v.restaurantId) {
            return false;
          }
          try {
            return v.restaurantId.toString() === orderRestaurantId;
          } catch (err) {
            console.log('Error comparing restaurant IDs:', err);
            return false;
          }
        });

        if (vendor) {
          const commission = (order.totalAmount * VENDOR_COMMISSION_RATE) / 100;
          const deliveryCharge = DELIVERY_CHARGE;
          const totalEarnings = commission + deliveryCharge;
          const restaurantName = order.restaurantId?.name || 'Unknown Restaurant';

          if (!acc[restaurantName]) {
            acc[restaurantName] = {
              restaurantName,
              totalOrders: 0,
              totalRevenue: 0,
              totalCommission: 0,
              totalDeliveryCharges: 0,
              totalEarnings: 0,
              commissionRate: VENDOR_COMMISSION_RATE,
              deliveryCharge: DELIVERY_CHARGE
            };
          }

          acc[restaurantName].totalOrders += 1;
          acc[restaurantName].totalRevenue += order.totalAmount;
          acc[restaurantName].totalCommission += commission;
          acc[restaurantName].totalDeliveryCharges += deliveryCharge;
          acc[restaurantName].totalEarnings += totalEarnings;
        }
      } catch (err) {
        console.log('Error processing order:', order._id, err);
      }
      return acc;
    }, {});

    const earningsArray = Object.values(earningsBreakdown);
    const totalEarnings = earningsArray.reduce((sum, item) => sum + item.totalEarnings, 0);
    const totalRevenue = earningsArray.reduce((sum, item) => sum + item.totalRevenue, 0);

    res.json({
      success: true,
      data: {
        period,
        totalEarnings,
        totalRevenue,
        totalOrders: orders.length,
        earningsBreakdown: earningsArray,
        summary: {
          averageCommissionRate: VENDOR_COMMISSION_RATE,
          averageOrderValue: orders.length > 0 ? totalRevenue / orders.length : 0,
          averageEarningsPerOrder: orders.length > 0 ? totalEarnings / orders.length : 0,
          totalDeliveryCharges: orders.length * DELIVERY_CHARGE,
          totalCommissionEarnings: earningsArray.reduce((sum, item) => sum + item.totalCommission, 0),
          deliveryChargePerOrder: DELIVERY_CHARGE
        }
      }
    });
  } catch (error) {
    console.error('Error fetching admin earnings:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch earnings data',
      error: error.message
    });
  }
});

// ─── FIX AFFILIATE COUPONS (One-time migration) ─────────────────────
// POST /admin/fix-affiliate-coupons
// Marks all coupons that are linked to any Affiliate as isAffiliate: true
// Needed when coupons were created before the isAffiliate flag was introduced
router.post('/fix-affiliate-coupons', async (req, res) => {
  try {
    // Get all affiliates that have a coupon linked
    const affiliates = await Affiliate.find({ couponId: { $exists: true, $ne: null } });

    if (affiliates.length === 0) {
      return res.json({ success: true, message: 'Koi affiliate coupon nahi mila', fixed: 0 });
    }

    const couponIds = affiliates.map(a => a.couponId).filter(Boolean);

    // Bulk update: mark all linked coupons as isAffiliate: true
    const result = await Coupon.updateMany(
      { _id: { $in: couponIds } },
      { $set: { isAffiliate: true } }
    );

    res.json({
      success: true,
      message: `${result.modifiedCount} affiliate coupon(s) fix ho gaye — ab customer ko nahi dikhenge`,
      data: {
        affiliatesFound: affiliates.length,
        couponsFixed: result.modifiedCount,
        couponCodes: await Coupon.find({ _id: { $in: couponIds } }).select('code isAffiliate')
      }
    });
  } catch (error) {
    console.error('Error fixing affiliate coupons:', error);
    res.status(500).json({ success: false, message: 'Fix failed: ' + error.message });
  }
});

// ─── PAYOUTS & SETTLEMENTS ────────────────────────────────────────────────────
router.get('/payouts', async (req, res) => {
  try {
    // We can filter by status, role, etc.
    const query = {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.role) query.role = req.query.role;

    const payouts = await Payout.find(query)
      .populate('userId', 'name email phone')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: payouts });
  } catch (error) {
    console.error('Fetch payouts error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payouts' });
  }
});

router.post('/payouts/mark-paid', [
  body('payoutId').notEmpty().withMessage('Payout ID is required'),
  body('transactionRef').notEmpty().withMessage('Transaction Reference is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, message: errors.array()[0].msg });

    const { payoutId, transactionRef, notes } = req.body;

    const payout = await Payout.findById(payoutId);
    if (!payout) return res.status(404).json({ success: false, message: 'Payout not found' });

    if (payout.status === 'paid') {
      return res.status(400).json({ success: false, message: 'Payout is already marked as paid' });
    }

    payout.status = 'paid';
    payout.transactionRef = transactionRef;
    payout.paidAt = new Date();
    if (notes) payout.notes = notes;

    await payout.save();

    res.json({ success: true, message: 'Payout marked as paid successfully', data: payout });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update payout' });
  }
});

// ─── VENDOR ORDER SETTLEMENTS (ORDER-BY-ORDER) ──────────────────────────────
router.get('/vendor-orders/:vendorId', async (req, res) => {
  try {
    const vendor = await Vendor.findById(req.params.vendorId);
    if (!vendor || !vendor.restaurantId) {
      return res.status(404).json({ success: false, message: 'Vendor or associated restaurant not found' });
    }

    // Fetch all Delivered orders for this restaurant
    const orders = await Order.find({
      restaurantId: vendor.restaurantId,
      status: 'Delivered',
      isActive: true
    }).sort({ createdAt: -1 });

    res.json({ success: true, data: orders });
  } catch (error) {
    console.error('Fetch vendor orders error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch vendor orders' });
  }
});

router.post('/vendor-orders/settle', async (req, res) => {
  try {
    const { orderIds } = req.body;
    if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
      return res.status(400).json({ success: false, message: 'No orders provided for settlement' });
    }

    await Order.updateMany(
      { _id: { $in: orderIds } },
      {
        $set: {
          vendorPaymentStatus: 'Settled',
          vendorPaymentDate: new Date()
        }
      }
    );

    await logAdminAction(req, 'SETTLE_VENDOR_PAYOUT', null, { count: orderIds.length, orderIds });

    res.json({ success: true, message: 'Selected orders have been marked as Settled successfully.' });
  } catch (error) {
    console.error('Settle vendor orders error:', error);
    res.status(500).json({ success: false, message: 'Failed to settle orders' });
  }
});

// ═══════════════════════════════════════════════════════════════════
// ─── AFFILIATE MANAGEMENT ─────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════

// GET /admin/affiliates — List all affiliates
router.get('/affiliates', async (req, res) => {
  try {
    const affiliates = await Affiliate.find({ isActive: true })
      .populate('couponId', 'code type discount commissionAmount isActive')
      .sort({ createdAt: -1 });

    // Summary stats
    const totalPending = affiliates.reduce((sum, a) => sum + (a.pendingCommission || 0), 0);
    const totalPaid = affiliates.reduce((sum, a) => sum + (a.totalPaid || 0), 0);
    const totalEarned = affiliates.reduce((sum, a) => sum + (a.totalCommissionEarned || 0), 0);

    res.json({
      success: true,
      data: affiliates,
      summary: { totalPending, totalPaid, totalEarned }
    });
  } catch (error) {
    console.error('Error fetching affiliates:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch affiliates' });
  }
});

// POST /admin/affiliates — Create new affiliate (auto-creates coupon too)
router.post('/affiliates', async (req, res) => {
  try {
    const {
      name, phone, email, couponCode, couponType = 'flat',
      discountAmount, commissionAmount, commissionPerOrder,
      minOrder = 0, usageLimit = 1000,
      validFrom, validTo,
      payoutDetails, notes
    } = req.body;

    if (!name || !phone || !couponCode || !commissionAmount) {
      return res.status(400).json({
        success: false,
        message: 'Name, phone, coupon code aur commission amount required hain'
      });
    }

    // Check if coupon code already exists
    const existingCoupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
    if (existingCoupon) {
      return res.status(409).json({
        success: false,
        message: 'Ye coupon code already exist karta hai. Koi doosra code choose karein.'
      });
    }

    const vFrom = validFrom ? new Date(validFrom) : new Date();
    const vTo = validTo ? new Date(validTo) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 1 year default

    // 1. Create Affiliate first (without couponId)
    const affiliate = new Affiliate({
      name,
      phone,
      email: email || '',
      couponCode: couponCode.toUpperCase(),
      commissionPerOrder: commissionAmount,
      payoutDetails: payoutDetails || {},
      notes: notes || ''
    });
    await affiliate.save();

    // 2. Create the Coupon linked to this affiliate
    const coupon = new Coupon({
      code: couponCode.toUpperCase(),
      description: `Affiliate coupon for ${name}`,
      type: couponType,
      discount: discountAmount || 0,
      minOrder,
      usageLimit,
      validFrom: vFrom,
      validTo: vTo,
      isActive: true,
      isAffiliate: true,
      affiliateId: affiliate._id,
      commissionAmount: commissionAmount
    });
    await coupon.save();

    // 3. Update affiliate with couponId reference
    affiliate.couponId = coupon._id;
    await affiliate.save();

    res.status(201).json({
      success: true,
      message: `Affiliate "${name}" create ho gaya! Coupon code: ${coupon.code}`,
      data: { affiliate, coupon }
    });
  } catch (error) {
    console.error('Error creating affiliate:', error);
    res.status(500).json({ success: false, message: 'Affiliate create karne mein error', error: error.message });
  }
});

// GET /admin/affiliates/:id — Single affiliate details
router.get('/affiliates/:id', async (req, res) => {
  try {
    const affiliate = await Affiliate.findById(req.params.id)
      .populate('couponId', 'code type discount commissionAmount isActive usedCount usageLimit validTo');
    if (!affiliate) return res.status(404).json({ success: false, message: 'Affiliate nahi mila' });
    res.json({ success: true, data: affiliate });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch affiliate' });
  }
});

// PUT /admin/affiliates/:id — Update affiliate
router.put('/affiliates/:id', async (req, res) => {
  try {
    const { name, phone, email, commissionAmount, payoutDetails, notes, isActive } = req.body;

    const affiliate = await Affiliate.findById(req.params.id);
    if (!affiliate) return res.status(404).json({ success: false, message: 'Affiliate nahi mila' });

    if (name !== undefined) affiliate.name = name;
    if (phone !== undefined) affiliate.phone = phone;
    if (email !== undefined) affiliate.email = email;
    if (commissionAmount !== undefined) {
      affiliate.commissionPerOrder = commissionAmount;
      // Also update the coupon's commissionAmount
      if (affiliate.couponId) {
        await Coupon.findByIdAndUpdate(affiliate.couponId, { commissionAmount });
      }
    }
    if (payoutDetails !== undefined) affiliate.payoutDetails = { ...affiliate.payoutDetails, ...payoutDetails };
    if (notes !== undefined) affiliate.notes = notes;
    if (isActive !== undefined) affiliate.isActive = isActive;

    await affiliate.save();
    res.json({ success: true, message: 'Affiliate update ho gaya', data: affiliate });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Update failed', error: error.message });
  }
});

// DELETE /admin/affiliates/:id — Deactivate affiliate (soft delete)
router.delete('/affiliates/:id', async (req, res) => {
  try {
    const affiliate = await Affiliate.findById(req.params.id);
    if (!affiliate) return res.status(404).json({ success: false, message: 'Affiliate nahi mila' });

    // Deactivate the coupon too
    if (affiliate.couponId) {
      await Coupon.findByIdAndUpdate(affiliate.couponId, { isActive: false });
    }
    affiliate.isActive = false;
    await affiliate.save();

    res.json({ success: true, message: 'Affiliate deactivate ho gaya' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Delete failed' });
  }
});

// POST /admin/affiliates/:id/payout — Mark commission as paid
router.post('/affiliates/:id/payout', async (req, res) => {
  try {
    const { amount, transactionRef, notes } = req.body;
    const affiliate = await Affiliate.findById(req.params.id);
    if (!affiliate) return res.status(404).json({ success: false, message: 'Affiliate nahi mila' });

    if (affiliate.pendingCommission <= 0) {
      return res.status(400).json({ success: false, message: 'Koi pending commission nahi hai' });
    }

    const payAmount = amount || affiliate.pendingCommission;
    await affiliate.markPaid(payAmount);

    res.json({
      success: true,
      message: `₹${payAmount} payout mark as paid ho gaya`,
      data: {
        name: affiliate.name,
        paidAmount: payAmount,
        transactionRef: transactionRef || '',
        remainingPending: affiliate.pendingCommission,
        totalPaid: affiliate.totalPaid
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Payout failed', error: error.message });
  }
});

// GET /admin/affiliates/:id/orders — Orders that used this affiliate's coupon
router.get('/affiliates/:id/orders', async (req, res) => {
  try {
    const affiliate = await Affiliate.findById(req.params.id);
    if (!affiliate) return res.status(404).json({ success: false, message: 'Affiliate nahi mila' });

    const orders = await Order.find({
      affiliateId: affiliate._id,
      isActive: true
    })
      .populate('restaurantId', 'name')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ success: true, data: orders, totalOrders: orders.length });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch affiliate orders' });
  }
});

module.exports = router;
