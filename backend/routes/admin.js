const express = require('express');
const router = express.Router();
const { verifyToken, getUser, requireAdmin } = require('../middleware/auth');

const publicRoutes = require('./admin/publicRoutes');
const restaurantsRoutes = require('./admin/restaurants');
const ordersRoutes = require('./admin/orders');
const usersRoutes = require('./admin/users');
const marketingRoutes = require('./admin/marketing');
const financeRoutes = require('./admin/finance');
const systemRoutes = require('./admin/system');
const zonesRoutes = require('./admin/zones');
const supportRoutes = require('./admin/support');

// Public admin routes (mounted before auth middleware)
router.use(publicRoutes);

// Protect all subsequent admin routes
router.use(verifyToken, getUser, requireAdmin);

// Protected domain sub-routers
router.use(restaurantsRoutes);
router.use(ordersRoutes);
router.use(usersRoutes);
router.use(marketingRoutes);
router.use(financeRoutes);
router.use(systemRoutes);
router.use(zonesRoutes);
router.use(supportRoutes);

module.exports = router;
