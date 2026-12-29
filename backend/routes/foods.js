const express = require('express');
const router = express.Router();
const Restaurant = require('../models/Restaurant');
const mongoose = require('mongoose');

/**
 * DEBUG ENDPOINT: GET /api/foods/debug
 * Check database structure and available dishes
 */
router.get('/debug', async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ success: false, message: 'Not found' });
  }
  try {
    const restaurants = await Restaurant.find().select('name menu').limit(3);
    
    console.log('\n📊 DEBUG: First 3 Restaurants:');
    restaurants.forEach(r => {
      console.log(`  Restaurant: ${r.name}`);
      console.log(`  menu count: ${r.menu ? r.menu.length : 0}`);
      if (r.menu && r.menu.length > 0) {
        console.log(`  Sample item:`, r.menu[0]);
      }
    });

    const allRestaurants = await Restaurant.countDocuments();
    const restaurantsWithItems = await Restaurant.countDocuments({ 'menu.0': { $exists: true } });

    res.json({
      success: true,
      debug: {
        totalRestaurants: allRestaurants,
        restaurantsWithMenuItems: restaurantsWithItems,
        sampleData: restaurants,
      }
    });
  } catch (error) {
    console.error('Debug error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/foods/categories
 * Get all dynamic food categories with photos from all restaurants
 */
router.get('/categories', async (req, res) => {
  try {
    const restaurants = await Restaurant.find().select('name cuisine menu isPureVeg').lean();

    // Curated high-res images for known cuisines/dishes
    const categoryPresets = [
      { key: 'pizza', name: 'Pizza & Burger', filter: 'Pizza', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=200&q=80' },
      { key: 'chinese', name: 'Chinese & Noodles', filter: 'Chinese', image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=200&q=80' },
      { key: 'bakery', name: 'Cakes & Bakery', filter: 'Bakery', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=200&q=80' },
      { key: 'dosa', name: 'Dosa & South Indian', filter: 'Dosa', image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=200&q=80' },
      { key: 'sandwich', name: 'Sandwich & Rolls', filter: 'Sandwich', image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=200&q=80' },
      { key: 'sweets', name: 'Sweets & Mithai', filter: 'Sweets', image: 'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?w=200&q=80' },
      { key: 'snacks', name: 'Snacks & Chaat', filter: 'Snacks', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=200&q=80' },
      { key: 'biryani', name: 'Biryani & Rice', filter: 'Biryani', image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=200&q=80' },
      { key: 'thali', name: 'Thali & Meals', filter: 'Thali', image: 'https://images.unsplash.com/photo-1546833998-877b37c2e5c6?w=200&q=80' },
      { key: 'beverages', name: 'Beverages & Drinks', filter: 'Beverages', image: 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?w=200&q=80' },
    ];

    // Scan all menu items and restaurant names
    const matchedCategories = [];
    const allText = [];

    restaurants.forEach(r => {
      allText.push(r.name.toLowerCase());
      if (r.cuisine) allText.push(r.cuisine.toLowerCase());
      if (Array.isArray(r.menu)) {
        r.menu.forEach(m => {
          if (m.name) allText.push(m.name.toLowerCase());
          if (m.category) allText.push(m.category.toLowerCase());
        });
      }
    });

    const combinedText = allText.join(' ');

    categoryPresets.forEach(preset => {
      let count = 0;
      const lowerKey = preset.key.toLowerCase();
      const lowerFilter = preset.filter.toLowerCase();

      restaurants.forEach(r => {
        const rName = (r.name || '').toLowerCase();
        const rCuisine = (r.cuisine || '').toLowerCase();
        let matches = rName.includes(lowerKey) || rCuisine.includes(lowerKey) || rName.includes(lowerFilter);

        if (!matches && Array.isArray(r.menu)) {
          matches = r.menu.some(m => {
            const mName = (m.name || '').toLowerCase();
            const mCat = (m.category || '').toLowerCase();
            return mName.includes(lowerKey) || mName.includes(lowerFilter) || mCat.includes(lowerKey);
          });
        }

        if (matches) count++;
      });

      if (count > 0 || combinedText.includes(lowerKey) || combinedText.includes(lowerFilter)) {
        matchedCategories.push({
          id: preset.key,
          name: preset.name,
          filter: preset.filter,
          image: preset.image,
          count,
        });
      }
    });

    // If still empty, return all presets
    const result = matchedCategories.length > 0 ? matchedCategories : categoryPresets;

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('❌ Error fetching food categories:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch food categories',
      error: error.message,
    });
  }
});

/**
 * GET /api/foods/popular
 * Get popular food items from all restaurants
 */
router.get('/popular', async (req, res) => {
  try {
    // Get all restaurants with their menu items
    const restaurants = await Restaurant.find().select('name menu').lean();

    console.log(`\n🔍 Checking ${restaurants.length} restaurants for dishes...`);

    // Map to track unique dishes
    const dishMap = new Map();

    restaurants.forEach((restaurant, idx) => {
      // Handle both direct menu and potentially nested structures
      const menuItems = restaurant.menu || [];
      
      if (!Array.isArray(menuItems)) {
        console.warn(`⚠️ Restaurant "${restaurant.name}" menu not an array:`, typeof menuItems);
        return;
      }

      console.log(`  [${idx + 1}] ${restaurant.name}: ${menuItems.length} items`);

      menuItems.forEach(item => {
        if (!item || !item.name) return; // Skip invalid items
        
        const dishKey = item.name.toLowerCase();

        if (!dishMap.has(dishKey)) {
          dishMap.set(dishKey, {
            _id: item._id || Math.random().toString(),
            name: item.name,
            description: item.description || '',
            category: item.category || 'Other',
            image: item.image?.url || null,
            minPrice: item.price || 0,
            restaurantCount: 1,
            restaurants: [
              {
                restaurantId: restaurant._id,
                name: restaurant.name,
                price: item.price,
              },
            ],
          });
        } else {
          const existing = dishMap.get(dishKey);
          existing.restaurantCount += 1;
          existing.minPrice = Math.min(existing.minPrice, item.price || 0);
          existing.restaurants.push({
            restaurantId: restaurant._id,
            name: restaurant.name,
            price: item.price,
          });
        }
      });
    });

    const dishesList = Array.from(dishMap.values())
      .sort((a, b) => b.restaurantCount - a.restaurantCount)
      .slice(0, 100);

    console.log(`✅ Found ${dishesList.length} unique dishes from ${restaurants.length} restaurants\n`);

    res.json({
      success: true,
      data: dishesList,
      meta: {
        totalDishes: dishesList.length,
        totalRestaurants: restaurants.length,
      }
    });
  } catch (error) {
    console.error('❌ Error fetching popular dishes:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch popular dishes',
      error: error.message,
    });
  }
});

/**
 * GET /api/foods/restaurants/:dishName
 * Get all restaurants serving a specific dish
 */
router.get('/restaurants/:dishName', async (req, res) => {
  try {
    const { dishName } = req.params;
    const searchQuery = dishName.toLowerCase();

    console.log(`🔍 Searching for dish: "${dishName}"`);

    // Find all restaurants that have menu items matching the dish name (all restaurants, not just active)
    const restaurants = await Restaurant.find({
      'menu.name': { $regex: searchQuery, $options: 'i' },
    })
      .select('_id name cuisine rating totalRatings deliveryTime deliveryFee minOrder image offer address')
      .lean();

    // Filter and enhance restaurant data
    const restaurantList = restaurants.map(restaurant => ({
      _id: restaurant._id,
      name: restaurant.name,
      cuisine: restaurant.cuisine,
      rating: restaurant.rating || 0,
      totalRatings: restaurant.totalRatings || 0,
      deliveryTime: restaurant.deliveryTime?.estimated || 30,
      deliveryFee: restaurant.deliveryFee || 20,
      minOrder: restaurant.minOrder || 150,
      image: restaurant.image || null,
      offer: restaurant.offer || null,
      address: restaurant.address?.fullAddress || 'Address not available',
    }));

    // Sort by rating
    restaurantList.sort((a, b) => b.rating - a.rating);

    console.log(`✅ Found ${restaurantList.length} restaurants serving "${dishName}"`);

    res.json({
      success: true,
      data: restaurantList,
      count: restaurantList.length,
    });
  } catch (error) {
    console.error('Error fetching restaurants by dish:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch restaurants',
      error: error.message,
    });
  }
});

/**
 * GET /api/foods/search
 * Search for foods and restaurants
 * Query params: q (search query), category (optional)
 */
router.get('/search', async (req, res) => {
  try {
    const { q, category } = req.query;

    if (!q || q.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required',
      });
    }

    const searchRegex = { $regex: q, $options: 'i' };

    // Search in menu items (all restaurants, not just active)
    let query = {
      menu: {
        $elemMatch: {
          name: searchRegex,
        },
      },
    };

    if (category) {
      query.menu.$elemMatch.category = category;
    }

    const restaurants = await Restaurant.find(query)
      .select('_id name cuisine rating totalRatings deliveryTime deliveryFee minOrder image offer')
      .lean();

    // Also search in restaurant names
    const restaurantsByName = await Restaurant.find({
      name: searchRegex,
    })
      .select('_id name cuisine rating totalRatings deliveryTime deliveryFee minOrder image offer')
      .lean();

    // Combine and deduplicate
    const combinedMap = new Map();
    [...restaurants, ...restaurantsByName].forEach(r => {
      if (!combinedMap.has(r._id.toString())) {
        combinedMap.set(r._id.toString(), {
          _id: r._id,
          name: r.name,
          cuisine: r.cuisine,
          rating: r.rating || 0,
          totalRatings: r.totalRatings || 0,
          deliveryTime: r.deliveryTime?.estimated || 30,
          deliveryFee: r.deliveryFee || 20,
          minOrder: r.minOrder || 150,
          image: r.image || null,
          offer: r.offer || null,
        });
      }
    });

    const results = Array.from(combinedMap.values()).sort((a, b) => b.rating - a.rating);

    console.log(`🔎 Search "${q}" found ${results.length} results`);

    res.json({
      success: true,
      data: results,
      count: results.length,
    });
  } catch (error) {
    console.error('Error during food search:', error);
    res.status(500).json({
      success: false,
      message: 'Search failed',
      error: error.message,
    });
  }
});

/**
 * GET /api/foods/by-category/:category
 * Get all dishes in a specific category
 */
router.get('/by-category/:category', async (req, res) => {
  try {
    const { category } = req.params;

    // Get all restaurants (active or not) to find all dishes in category
    const restaurants = await Restaurant.find().lean();

    const dishesByCategory = [];
    const dishMap = new Map();

    restaurants.forEach(restaurant => {
      if (restaurant.menu && Array.isArray(restaurant.menu)) {
        restaurant.menu
          .filter(item => item.category === category)
          .forEach(item => {
            const dishKey = item.name.toLowerCase();

            if (!dishMap.has(dishKey)) {
              dishMap.set(dishKey, {
                _id: item._id || Math.random().toString(),
                name: item.name,
                description: item.description || '',
                category: item.category,
                image: item.image?.url || null,
                minPrice: item.price,
                restaurantCount: 1,
              });
            } else {
              const existing = dishMap.get(dishKey);
              existing.restaurantCount += 1;
              existing.minPrice = Math.min(existing.minPrice, item.price);
            }
          });
      }
    });

    const dishes = Array.from(dishMap.values()).sort(
      (a, b) => b.restaurantCount - a.restaurantCount
    );

    console.log(`📋 Found ${dishes.length} dishes in category "${category}"`);

    res.json({
      success: true,
      data: dishes,
      category: category,
      count: dishes.length,
    });
  } catch (error) {
    console.error('Error fetching dishes by category:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dishes',
      error: error.message,
    });
  }
});

module.exports = router;
