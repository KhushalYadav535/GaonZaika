const mongoose = require('mongoose');
require('dotenv').config();
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) { console.error('MONGODB_URI environment variable is required'); process.exit(1); }
const Customer = require('./models/Customer');

async function check() {
  try {
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('--- Customers updated today ---');
    const today = new Date();
    today.setHours(0,0,0,0);
    
    const customers = await Customer.find({ updatedAt: { $gte: today } }).sort({ updatedAt: -1 }).limit(10);
    for (let c of customers) {
      console.log(`Name: ${c.name}, Phone: ${c.phone}, Active: ${c.isActive}, Updated: ${c.updatedAt}`);
    }
  } catch(e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
check();
