const mongoose = require('mongoose');
require('dotenv').config();
const Customer = require('./models/Customer');

async function check() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://infoniict3:u3LxBHUbcVwNJhG2@gaonzaika.azbxae5.mongodb.net/', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('--- Checking Customers with recent OTPs ---');
    
    const customers = await Customer.find({
      'phoneOTP.expiresAt': { $exists: true }
    }).sort({ 'phoneOTP.expiresAt': -1 }).limit(10);

    for (let c of customers) {
      console.log(`Name: ${c.name}, Phone: ${c.phone}, Active: ${c.isActive}, OTP Expires: ${c.phoneOTP.expiresAt}`);
    }
  } catch(e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
check();
