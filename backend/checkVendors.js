require('dotenv').config();
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) { console.error('MONGODB_URI environment variable is required'); process.exit(1); }
const mongoose = require('mongoose');
const Vendor = require('./models/Vendor');

async function checkVendors() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
    
    const vendors = await Vendor.find({});
    console.log('All vendors:', vendors.map(v => ({
      id: v._id,
      name: v.name,
      email: v.email,
      pin: v.pin,
      isActive: v.isActive
    })));
    
    await mongoose.connection.close();
    console.log('Database connection closed');
  } catch (error) {
    console.error('Error:', error);
  }
}

checkVendors(); 