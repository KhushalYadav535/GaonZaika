const mongoose = require('mongoose');
const dotenv = require('dotenv');

const Vendor = require('./models/Vendor');
const GroceryCategory = require('./models/GroceryCategory');
const GroceryItem = require('./models/GroceryItem');
const Restaurant = require('./models/Restaurant');

dotenv.config();

const seedMart = async () => {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/gaonzaika', {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('Connected.');

    // 1. Create a Gaon Mart Vendor
    const vendorEmail = 'martvendor@gaonzaika.com';
    const vendorPhone = '9999999999';
    const vendorPassword = 'password123';
    
    let vendor = await Vendor.findOne({ email: vendorEmail });
    if (!vendor) {
      console.log('Creating Gaon Mart Vendor...');
      const dummyRestaurantId = new mongoose.Types.ObjectId();
      vendor = new Vendor({
        name: 'Gaon Mart Official',
        email: vendorEmail,
        phone: vendorPhone,
        password: vendorPassword,
        pin: '1234',
        restaurantId: dummyRestaurantId,
        isActive: true,
        accountStatus: 'approved',
        isEmailVerified: true,
        vendorType: 'gaon_mart'
      });
      await vendor.save();

      const store = new Restaurant({
        name: 'Gaon Mart Store',
        cuisine: 'Groceries',
        vendorId: vendor._id,
        address: { fullAddress: 'Central Warehouse' },
        contact: { phone: vendorPhone, email: vendorEmail },
        isActive: true,
        isOpen: true
      });
      await store.save();

      vendor.restaurantId = store._id;
      await vendor.save();
      
      console.log('Gaon Mart Vendor Created!');
      console.log(`Email: ${vendorEmail}`);
      console.log(`Password: ${vendorPassword}`);
    } else {
      console.log('Vendor already exists.');
    }

    // 2. Create Categories
    console.log('Creating Categories...');
    const catData = [
      { name: 'Fresh Vegetables', image: 'https://images.unsplash.com/photo-1566385101042-1a0aa0c1268c?w=200&q=80', sortOrder: 1 },
      { name: 'Fruits', image: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=200&q=80', sortOrder: 2 },
      { name: 'Dairy & Bakery', image: 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=200&q=80', sortOrder: 3 },
      { name: 'Snacks & Biscuits', image: 'https://images.unsplash.com/photo-1621939514649-280e2ee25f60?w=200&q=80', sortOrder: 4 },
      { name: 'Atta, Rice & Dal', image: 'https://images.unsplash.com/photo-1586201375761-83865001e8ac?w=200&q=80', sortOrder: 5 }
    ];

    const categoryMap = {};
    for (const data of catData) {
      let cat = await GroceryCategory.findOne({ name: data.name });
      if (!cat) {
        cat = new GroceryCategory(data);
        await cat.save();
      }
      categoryMap[data.name] = cat._id;
    }

    // 3. Create Items
    console.log('Creating Items...');
    const itemData = [
      { name: 'Onion (Pyaz)', price: 40, discountPrice: 35, category: categoryMap['Fresh Vegetables'], unit: '1 kg', vendorId: vendor._id, stock: 100, image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=200&q=80' },
      { name: 'Tomato (Tamatar)', price: 60, discountPrice: 50, category: categoryMap['Fresh Vegetables'], unit: '1 kg', vendorId: vendor._id, stock: 50, image: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=200&q=80' },
      { name: 'Fresh Banana', price: 60, discountPrice: 50, category: categoryMap['Fruits'], unit: '1 Dozen', vendorId: vendor._id, stock: 20, image: 'https://images.unsplash.com/photo-1481349518771-20055b2a7b24?w=200&q=80' },
      { name: 'Amul Taza Milk', price: 33, discountPrice: 33, category: categoryMap['Dairy & Bakery'], unit: '500 ml', vendorId: vendor._id, stock: 30, image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=200&q=80' },
      { name: 'Lays Classic Salted', price: 20, discountPrice: 20, category: categoryMap['Snacks & Biscuits'], unit: '50 g', vendorId: vendor._id, stock: 50, image: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=200&q=80' },
      { name: 'Aashirvaad Atta', price: 250, discountPrice: 220, category: categoryMap['Atta, Rice & Dal'], unit: '5 kg', vendorId: vendor._id, stock: 10, image: 'https://images.unsplash.com/photo-1586201375761-83865001e8ac?w=200&q=80' },
    ];

    for (const data of itemData) {
      let item = await GroceryItem.findOne({ name: data.name });
      if (!item) {
        item = new GroceryItem(data);
        await item.save();
      }
    }
    console.log('DONE!');
  } catch (error) {
    console.error('Error:', error);
  } finally {
    mongoose.connection.close();
  }
};
seedMart();
