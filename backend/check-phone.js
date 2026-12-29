const mongoose = require('mongoose');
require('dotenv').config();
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) { console.error('MONGODB_URI environment variable is required'); process.exit(1); }
const Order = require('./models/Order');
const Customer = require('./models/Customer');

async function checkPhoneMismatch() {
  try {
    await mongoose.connect(MONGODB_URI);
    
    // Sample orders
    const orders = await Order.find().select('customerInfo.phone').limit(10);
    console.log("Sample Order Phones:", orders.map(o => o.customerInfo.phone));

    // Sample customers
    const customers = await Customer.find().select('phone').limit(10);
    console.log("Sample Customer Phones:", customers.map(c => c.phone));
    
  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

checkPhoneMismatch();
