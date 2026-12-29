const mongoose = require('mongoose');
require('dotenv').config({ path: './.env' });
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) { console.error('MONGODB_URI environment variable is required'); process.exit(1); }
const DeliveryPerson = require('./models/DeliveryPerson');
const Order = require('./models/Order');

async function fixOrders() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to DB');

    const hemant = await DeliveryPerson.findOne({ name: { $regex: 'hemant', $options: 'i' } });
    if (!hemant) {
      console.log('Delivery boy named Hemant not found!');
      process.exit(1);
    }
    console.log('Found Hemant:', hemant._id, hemant.name);

    // Find orders for Shashwat Yadav
    const orders = await Order.find({ 
      'customerInfo.name': { $regex: 'shashwat yadav', $options: 'i' } 
    }).sort({ createdAt: -1 }).limit(2);

    if (orders.length === 0) {
      console.log('No orders found for Shashwat Yadav!');
      process.exit(1);
    }

    console.log(`Found ${orders.length} orders for Shashwat Yadav. Updating...`);

    for (const order of orders) {
      order.deliveryPersonId = hemant._id;
      order.status = 'Delivered';
      await order.save();
      console.log(`Successfully assigned order ${order.orderId} to Hemant and marked as Delivered!`);
    }
    
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}
fixOrders();
