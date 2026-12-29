const express = require('express');
const router = express.Router();
const Order = require('../../models/Order');
const DeliveryPerson = require('../../models/DeliveryPerson');

// Get all orders (admin view)
router.get('/orders', async (req, res) => {
  try {
    const { status: orderStatus, limit: orderLimit = 50, page: orderPage = 1, restaurantId } = req.query;
    const skip = (parseInt(orderPage) - 1) * parseInt(orderLimit);

    let query = { isActive: true };
    if (orderStatus) {
      query.status = orderStatus;
    }
    if (restaurantId) {
      query.restaurantId = restaurantId;
    }

    const orders = await Order.find(query)
      .populate('restaurantId', 'name cuisine zoneId')
      .populate('deliveryPersonId', 'name phone zoneId')
      .populate('zoneId', 'name code color status')
      .sort({ createdAt: -1 })
      .limit(parseInt(orderLimit))
      .skip(skip);

    // Normalize field names for frontend compatibility
    const normalizedOrders = orders.map(order => {
      const obj = order.toObject();
      obj.restaurant = obj.restaurantId;   // alias so frontend can use order.restaurant.name
      obj.deliveryPerson = obj.deliveryPersonId;
      return obj;
    });

    const total = await Order.countDocuments(query);

    res.json({
      success: true,
      data: normalizedOrders,
      pagination: {
        page: parseInt(orderPage),
        limit: parseInt(orderLimit),
        total,
        pages: Math.ceil(total / parseInt(orderLimit))
      }
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch orders'
    });
  }
});

// Update order status (admin view)
router.put('/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, deliveryPersonId } = req.body;

    const updateData = {};
    if (status) updateData.status = status;
    if (deliveryPersonId) updateData.deliveryPersonId = deliveryPersonId;

    const updatedOrder = await Order.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    ).populate('restaurantId', 'name cuisine zoneId')
      .populate('deliveryPersonId', 'name phone zoneId')
      .populate('zoneId', 'name code color status');

    if (!updatedOrder) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const obj = updatedOrder.toObject();
    obj.restaurant = obj.restaurantId;
    obj.deliveryPerson = obj.deliveryPersonId;

    res.json({
      success: true,
      message: 'Order updated successfully',
      data: obj
    });
  } catch (error) {
    console.error('Error updating order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update order'
    });
  }
});

// Delete order (admin view)
router.delete('/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const deletedOrder = await Order.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true }
    );

    if (!deletedOrder) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      message: 'Order deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete order'
    });
  }
});

// ─── ADMIN ORDER MANUAL ASSIGNMENT ─────────────────────────────────────
router.post('/orders/:id/assign-delivery', async (req, res) => {
  try {
    const { deliveryPersonId } = req.body;
    const orderId = req.params.id;

    if (!deliveryPersonId) {
      return res.status(400).json({ success: false, message: 'Delivery Person ID is required' });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const deliveryPerson = await DeliveryPerson.findById(deliveryPersonId);
    if (!deliveryPerson) {
      return res.status(404).json({ success: false, message: 'Delivery Person not found' });
    }

    // Update order with the assigned delivery partner (schema field is deliveryPersonId)
    order.deliveryPersonId = deliveryPerson._id;
    order.assignedTo = deliveryPerson._id;
    await order.save();

    // Emit real-time dispatch notification directly to the assigned rider and order room
    try {
      const io = req.app.get('io');
      if (io) {
        const payload = {
          orderId: order.orderId,
          orderMongoId: String(order._id),
          status: order.status,
          zoneId: order.zoneId ? String(order.zoneId) : null,
          deliveryPersonId: String(deliveryPerson._id),
          updatedAt: new Date().toISOString()
        };
        io.to(`delivery_${deliveryPerson._id}`).emit('newDeliveryOrder', payload);
        io.to(`order_${order._id}`).emit('orderStatusUpdated', payload);
        io.to(`order_${order.orderId}`).emit('orderStatusUpdated', payload);
      }
    } catch {}

    // Fetch populated order for frontend
    const populatedOrder = await Order.findById(order._id)
      .populate('restaurantId', 'name cuisine')
      .populate('deliveryPersonId', 'name phone');

    const obj = populatedOrder.toObject();
    obj.restaurant = obj.restaurantId;
    obj.deliveryPerson = obj.deliveryPersonId;

    res.json({
      success: true,
      message: 'Delivery person assigned successfully',
      data: obj
    });
  } catch (error) {
    console.error('Manual Assignment Error:', error);
    res.status(500).json({ success: false, message: 'Failed to assign delivery person', error: error.message });
  }
});

// ─── REFUNDS & DISPUTES ────────────────────────────────────────────────
router.get('/disputes', async (req, res) => {
  try {
    const disputes = await Order.find({
      refundStatus: { $ne: 'none' }
    })
      .populate('restaurantId', 'name')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: disputes });
  } catch (error) {
    console.error('Disputes Route Error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch disputes', error: error.message });
  }
});

router.post('/orders/:id/refund', async (req, res) => {
  try {
    const { refundStatus, disputeNotes } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    if (refundStatus) order.refundStatus = refundStatus;
    if (disputeNotes !== undefined) order.disputeNotes = disputeNotes;

    await order.save();

    res.json({ success: true, message: 'Refund status updated', data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update refund status' });
  }
});

module.exports = router;
