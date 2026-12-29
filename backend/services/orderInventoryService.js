const mongoose = require('mongoose');
const GroceryItem = require('../models/GroceryItem');
const {
  calculateGroceryItemUnitPrice,
  validateGroceryItemEligibility
} = require('./orderPricingService');

/**
 * Atomically restore stock for previously decremented grocery items and clear the tracker array.
 */
const rollbackGroceryStock = async (decrementedItems) => {
  if (!Array.isArray(decrementedItems) || decrementedItems.length === 0) return;
  for (const dec of decrementedItems) {
    try {
      await GroceryItem.updateOne({ _id: dec.id }, { $inc: { stock: dec.qty } });
    } catch {}
  }
  decrementedItems.length = 0;
};

/**
 * Validate grocery items and atomically decrement stock to prevent overselling race conditions.
 * Automatically rolls back any prior decrements if a later item fails validation or stock check.
 */
const decrementGroceryStock = async (items) => {
  const validatedItems = [];
  const decrementedItems = [];
  let subtotal = 0;

  for (const item of items) {
    if (!item.menuItemId || !mongoose.Types.ObjectId.isValid(item.menuItemId)) {
      await rollbackGroceryStock(decrementedItems);
      return { ok: false, status: 400, message: `Invalid grocery item: ${item.name}` };
    }
    const qty = Number(item.quantity);
    const existingItem = await GroceryItem.findOne({ _id: item.menuItemId, isActive: true });
    if (!existingItem) {
      await rollbackGroceryStock(decrementedItems);
      return { ok: false, status: 400, message: `Item not available: ${item.name}` };
    }
    const eligibility = validateGroceryItemEligibility(item, existingItem);
    if (!eligibility.valid) {
      await rollbackGroceryStock(decrementedItems);
      return { ok: false, status: 400, message: eligibility.message };
    }
    // Atomic stock decrement to prevent overselling race conditions
    const groceryItem = await GroceryItem.findOneAndUpdate(
      { _id: item.menuItemId, isActive: true, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { new: true }
    );
    if (!groceryItem) {
      await rollbackGroceryStock(decrementedItems);
      return {
        ok: false,
        status: 400,
        message: `Insufficient stock for ${existingItem.name} (only ${existingItem.stock} left)`
      };
    }
    decrementedItems.push({ id: groceryItem._id, qty });

    const serverUnitPrice = calculateGroceryItemUnitPrice(groceryItem);
    const lineTotal = serverUnitPrice * qty;
    subtotal += lineTotal;
    validatedItems.push({
      menuItemId: groceryItem._id,
      name: groceryItem.name,
      price: serverUnitPrice,
      quantity: qty,
      totalPrice: lineTotal,
      addons: []
    });
  }

  return { ok: true, validatedItems, decrementedItems, subtotal };
};

/**
 * Restore Gaon Mart grocery stock atomically when a grocery order is cancelled.
 */
const restoreCancelledOrderStock = async (order) => {
  if (!order || order.orderType !== 'grocery' || !Array.isArray(order.items)) return;
  for (const it of order.items) {
    if (it.menuItemId) {
      await GroceryItem.updateOne({ _id: it.menuItemId }, { $inc: { stock: it.quantity } }).catch(() => {});
    }
  }
};

/**
 * Emit real-time Socket.IO status update to order, vendor, and delivery rooms.
 */
const emitOrderStatus = (req, order) => {
  try {
    const io = req.app.get('io');
    if (!io || !order) return;
    const payload = {
      orderId: order.orderId,
      orderMongoId: String(order._id),
      status: order.status,
      deliveryPersonId: order.deliveryPersonId ? String(order.deliveryPersonId) : null,
      updatedAt: new Date().toISOString()
    };
    io.to(`order_${order._id}`).emit('orderStatusUpdated', payload);
    io.to(`order_${order.orderId}`).emit('orderStatusUpdated', payload);
    if (order.vendorId) io.to(`vendor_${order.vendorId}`).emit('orderStatusUpdated', payload);
    if (order.deliveryPersonId) io.to(`delivery_${order.deliveryPersonId}`).emit('orderStatusUpdated', payload);
  } catch {}
};

/**
 * Emit real-time Socket.IO notifications for newly placed orders to vendor and delivery pool.
 */
const emitNewOrder = (req, order, vendorId = null) => {
  try {
    const io = req.app.get('io');
    if (!io || !order) return;
    const newPayload = {
      orderId: order.orderId,
      orderMongoId: String(order._id),
      orderType: order.orderType,
      zoneId: order.zoneId ? String(order.zoneId) : null,
      totalAmount: order.totalAmount,
      itemCount: order.items.length,
      status: order.status,
      createdAt: order.createdAt
    };
    if (vendorId) io.to(`vendor_${vendorId}`).emit('newOrder', newPayload);
    // Zone-scoped dispatch: notify riders assigned to this zone; fallback to global pool for unzoned legacy orders
    if (order.zoneId) {
      io.to(`zone_${order.zoneId}_delivery`).emit('newDeliveryOrder', newPayload);
    } else {
      io.to('delivery_orders').emit('newDeliveryOrder', newPayload);
    }
  } catch {}
};

module.exports = {
  decrementGroceryStock,
  rollbackGroceryStock,
  restoreCancelledOrderStock,
  emitOrderStatus,
  emitNewOrder
};
