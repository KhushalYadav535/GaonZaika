const mongoose = require('mongoose');
require('dotenv').config();
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) { console.error('MONGODB_URI environment variable is required'); process.exit(1); }
const Customer = require('./models/Customer');
const Vendor = require('./models/Vendor');
const DeliveryPerson = require('./models/DeliveryPerson');

async function check() {
  try {
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('--- Created today ---');
    const today = new Date();
    today.setHours(0,0,0,0);
    
    const customers = await Customer.find({ createdAt: { $gte: today } });
    console.log('Customers created today:', customers.length);
    for(let c of customers) {
        console.log(`[Customer] Name: ${c.name}, Phone: ${c.phone}`);
    }

    const vendors = await Vendor.find({ createdAt: { $gte: today } });
    console.log('Vendors created today:', vendors.length);
    for(let v of vendors) {
        console.log(`[Vendor] Name: ${v.name}, Phone: ${v.phone}`);
    }

  } catch(e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
check();
