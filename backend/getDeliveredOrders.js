require('dotenv').config();
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) { console.error('MONGODB_URI environment variable is required'); process.exit(1); }
const mongoose = require('mongoose');
const Order = require('./models/Order');
const Restaurant = require('./models/Restaurant');
const Vendor = require('./models/Vendor');

async function getDeliveredOrders() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('Connected.');

    const startDate = new Date('2026-05-01T00:00:00Z');
    const endDate = new Date();

    console.log(`Fetching delivered orders from ${startDate.toISOString()} to ${endDate.toISOString()}...`);

    const orders = await Order.find({
      status: 'Delivered',
      createdAt: { $gte: startDate, $lte: endDate }
    }).populate({
      path: 'restaurantId',
      populate: {
        path: 'vendorId',
        model: 'Vendor'
      }
    });

    let totalRevenue = 0;
    orders.forEach(order => {
      totalRevenue += order.totalAmount || 0;
    });

    console.log(`\n======================================================`);
    console.log(`Total Delivered Orders: ${orders.length}`);
    console.log(`Total Revenue: ₹${totalRevenue}`);
    console.log(`======================================================\n`);

    if (orders.length > 0) {
      console.log('Sr No | Date | Order ID | Customer Name | Restaurant | Vendor | Amount');
      console.log('-'.repeat(120));
      orders.forEach((order, index) => {
        const dateStr = order.createdAt.toISOString().split('T')[0];
        const orderId = order.orderId;
        const customerName = order.customerInfo ? order.customerInfo.name : 'N/A';
        const restaurantName = order.restaurantId ? order.restaurantId.name : 'N/A';
        const vendorName = (order.restaurantId && order.restaurantId.vendorId) ? order.restaurantId.vendorId.name : 'N/A';
        const amount = order.totalAmount || 0;
        
        console.log(`${(index + 1).toString().padStart(5)} | ${dateStr} | ${orderId} | ${customerName} | ${restaurantName} | ${vendorName} | ₹${amount}`);
      });
    }

  } catch (error) {
    console.error('Error fetching orders:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB.');
  }
}

getDeliveredOrders();
