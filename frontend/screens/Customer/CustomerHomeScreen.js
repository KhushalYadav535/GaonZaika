/**
 * CustomerHomeScreen — Flagship Swiggy / Zomato / Instamart Inspired UI
 *
 * Features:
 *  • Dynamic dual-mode gradient header (Warm Saffron for Food ↔ Fresh Emerald for Gaon Mart)
 *  • Reverse-geocoded location header with live status indicator, notifications & profile avatar
 *  • Tactile segmented mode switcher (Food Delivery vs Gaon Mart Instant)
 *  • Auto-scrolling Hero Carousel combining admin banners & dynamic MongoDB offers/coupons
 *  • Circular "What's on your mind?" category strip with active states
 *  • Quick filter pills (Fast Delivery, Rating 4.0+, Offers, Under ₹100, Pure Veg)
 *  • Editorial swipeable dish-carousel Restaurant Cards with gradient scrims,
 *    genuine dynamic offers, floating ETA pill, rating count, & inline Quick-Add dish bar
 *  • Single unified search bar per mode (no duplicate search bars in Mart)
 *  • Floating obsidian global cart pill & shimmer skeleton loading state
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Alert,
  StatusBar,
  DeviceEventEmitter,
  Platform,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import { Skeleton } from 'moti/skeleton';
import { apiService } from '../../services/apiService';
import locationService from '../../services/locationService';
import LocationSettingsModal from '../../components/LocationSettingsModal';
import GaonMartComponent from './GaonMartComponent';
import RestaurantFoodCard from '../../components/home/RestaurantFoodCard';
import HomeHeroCarousel from '../../components/home/HomeHeroCarousel';
import HomeCategoryStrip from '../../components/home/HomeCategoryStrip';
import ZoneServiceBanner from '../../components/home/ZoneServiceBanner';
import { getRestaurantImageUrl, getMenuItemImageUrl } from '../../utils/imageUtils';
import { showToast } from '../../components/ToastProvider';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../../utils/theme';

const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 0;
const BRAND = theme.colors.primary || '#FC8019';
const MART_PRIMARY = theme.colors.martPrimary || '#0C831F';
const VEG_GREEN = '#0F8A3C';

const FOOD_CATEGORIES = [
  { id: 'all', name: 'All', filter: null, image: 'https://images.unsplash.com/photo-1546833998-877b37c2e5c6?w=200&q=80' },
  { id: 1, name: 'North Indian', filter: 'North Indian', image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=200&q=80' },
  { id: 2, name: 'Biryani', filter: 'Biryani', image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=200&q=80' },
  { id: 3, name: 'Thali', filter: 'Thali', image: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=200&q=80' },
  { id: 4, name: 'Pizza & Burger', filter: 'Fast Food', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=200&q=80' },
  { id: 5, name: 'Chinese', filter: 'Chinese', image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=200&q=80' },
  { id: 6, name: 'Tea & Snacks', filter: 'Snacks', image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=200&q=80' },
  { id: 7, name: 'Sweets', filter: 'Desserts', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=200&q=80' },
];

const CustomerHomeScreen = ({ navigation }) => {
  const [activeTab, setActiveTab] = useState('food');
  const [customerName, setCustomerName] = useState('');
  const [filteredRestaurants, setFilteredRestaurants] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  // Dynamic Location state
  const [userLocation, setUserLocation] = useState(null);
  const [userAddress, setUserAddress] = useState({ locality: '', fullAddress: '', city: '' });
  const [searchRadius, setSearchRadius] = useState(10);
  const [showLocationModal, setShowLocationModal] = useState(false);

  // Categories & filters
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedStory, setSelectedStory] = useState(null);
  const [vegOnly, setVegOnly] = useState(false);
  const [activeFilter, setActiveFilter] = useState(null);

  // Dynamic Offers & Banners from Database
  const [activeOffers, setActiveOffers] = useState([]);
  const [activeCoupons, setActiveCoupons] = useState([]);
  const [banners, setBanners] = useState([]);
  const [copiedPromo, setCopiedPromo] = useState(null);

  const [dynamicCategories, setDynamicCategories] = useState([]);

  const [favourites, setFavourites] = useState(new Set());
  const [appConfig, setAppConfig] = useState({ customerDeliveryFee: 20, freeDeliveryThreshold: 0 });
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [zoneCheck, setZoneCheck] = useState(null);

  const [featuredItems, setFeaturedItems] = useState({});
  const [homeCart, setHomeCart] = useState({});
  const viewableIds = useRef(new Set());

  // ── Data loading ──────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      try {
        const cd = await AsyncStorage.getItem('customerData');
        if (cd) setCustomerName(JSON.parse(cd).name || '');
      } catch {}
      await initLocation();
      fetchActiveOffers();
      fetchCategories();
      loadFavourites();
      fetchDeliveryConfig();
      fetchNotifications();
      fetchBanners();
      loadAllHomeCarts();
    };
    init();
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      fetchNotifications();
      loadAllHomeCarts();
    });
    const sub = DeviceEventEmitter.addListener('clearCart', async (data) => {
      if (data?.orderType === 'food') {
        if (data.id) await AsyncStorage.removeItem(`cart_${data.id}`);
        loadAllHomeCarts();
      }
    });
    const sub2 = DeviceEventEmitter.addListener('updateCart', (data) => {
      if (data?.id && data?.cart) {
        setHomeCart((prev) => ({ ...prev, [data.id]: data.cart }));
      }
    });
    return () => {
      unsub();
      sub.remove();
      sub2.remove();
    };
  }, [navigation]);

  useEffect(() => {
    filterRestaurants();
  }, [searchQuery, restaurants, selectedCategory, selectedStory, vegOnly, activeFilter]);

  useEffect(() => {
    if (!userLocation?.latitude || !userLocation?.longitude) return;
    let active = true;
    apiService
      .checkZoneServiceability(userLocation.latitude, userLocation.longitude)
      .then((res) => {
        if (active && res.data?.success) {
          setZoneCheck(res.data);
        }
      })
      .catch(() => {
        if (active) setZoneCheck(null);
      });
    return () => {
      active = false;
    };
  }, [userLocation?.latitude, userLocation?.longitude]);

  const fetchNotifications = async () => {
    try {
      const res = await apiService.getNotifications();
      if (res.data?.success) setUnreadNotifications(res.data.unreadCount || 0);
    } catch {}
  };

  const fetchBanners = async () => {
    try {
      const res = await apiService.getBanners('food');
      if (res.data?.success) setBanners(res.data.data || []);
    } catch {}
  };

  const fetchActiveOffers = async () => {
    try {
      const res = await apiService.getActiveOffers();
      if (res.data?.success) {
        if (Array.isArray(res.data.data)) setActiveOffers(res.data.data);
        if (Array.isArray(res.data.coupons)) setActiveCoupons(res.data.coupons);
      }
    } catch {}
  };

  const fetchCategories = async () => {
    try {
      const res = await apiService.getFoodCategories();
      if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
        setDynamicCategories(res.data.data);
      }
    } catch {}
  };

  const fetchDeliveryConfig = async () => {
    try {
      const res = await apiService.getGlobalConfig();
      if (res.data?.success) {
        setAppConfig({
          customerDeliveryFee: res.data.data.customerDeliveryFee ?? 20,
          freeDeliveryThreshold: res.data.data.freeDeliveryThreshold ?? 0,
          isRainModeActive: res.data.data.isRainModeActive ?? false,
          surgeFeeValue: res.data.data.surgeFeeValue ?? 15,
        });
      }
    } catch {}
  };

  const loadFavourites = async () => {
    try {
      const res = await apiService.getFavourites();
      if (res.data?.success && Array.isArray(res.data.data)) {
        setFavourites(new Set(res.data.data.map((r) => r._id || r.id)));
      }
    } catch {}
  };

  const isCoordsString = (str) => {
    if (!str || typeof str !== 'string') return false;
    return /^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(str.trim());
  };

  const initLocation = async () => {
    try {
      const saved = await locationService.getSavedDeliveryLocation();
      if (saved && saved.latitude && saved.longitude) {
        setUserLocation({ latitude: saved.latitude, longitude: saved.longitude });
        let locName = saved.locality;
        let fullAddr = saved.address;
        if (!locName || isCoordsString(locName)) locName = 'Current Location';
        if (!fullAddr || isCoordsString(fullAddr)) fullAddr = locName;
        setUserAddress({ locality: locName, fullAddress: fullAddr, city: saved.city || '' });

        if (isCoordsString(saved.address) || isCoordsString(saved.locality) || !saved.locality) {
          locationService
            .getDetailedAddressFromLocation(saved.latitude, saved.longitude)
            .then((detailed) => {
              if (detailed && detailed.locality) {
                setUserAddress({
                  locality: detailed.locality,
                  fullAddress: detailed.fullAddress,
                  city: detailed.city,
                });
                locationService.saveDeliveryLocation({
                  ...saved,
                  address: detailed.fullAddress,
                  locality: detailed.locality,
                  city: detailed.city,
                });
              }
            })
            .catch(() => {});
        }
        if (saved.searchRadius) setSearchRadius(saved.searchRadius);
        await loadNearbyRestaurants(saved.latitude, saved.longitude);
        return;
      }

      const loc = await locationService.getCurrentLocation();
      const l = loc || { latitude: 23.2324, longitude: 77.4344 };
      setUserLocation(l);

      const detailed = await locationService.getDetailedAddressFromLocation(l.latitude, l.longitude);
      if (detailed && detailed.locality && !isCoordsString(detailed.locality)) {
        setUserAddress({
          locality: detailed.locality,
          fullAddress: detailed.fullAddress,
          city: detailed.city,
        });
        await locationService.saveDeliveryLocation({
          latitude: l.latitude,
          longitude: l.longitude,
          address: detailed.fullAddress,
          locality: detailed.locality,
          city: detailed.city,
          searchRadius,
        });
      } else {
        const raw = await locationService.getAddressFromLocation(l.latitude, l.longitude);
        if (raw && !isCoordsString(raw)) {
          setUserAddress({
            locality: raw.split(',')[0] || 'Current Location',
            fullAddress: raw,
            city: '',
          });
        } else {
          setUserAddress({
            locality: 'Bhopal Central',
            fullAddress: 'MP Nagar Zone-II, Bhopal',
            city: 'Bhopal',
          });
        }
      }
      await loadNearbyRestaurants(l.latitude, l.longitude);
    } catch {
      const fb = { latitude: 23.2324, longitude: 77.4344 };
      setUserLocation(fb);
      setUserAddress({
        locality: 'Bhopal Central',
        fullAddress: 'MP Nagar Zone-II, Bhopal',
        city: 'Bhopal',
      });
      await loadNearbyRestaurants(fb.latitude, fb.longitude);
    }
  };

  const handleLocationSet = async (ld) => {
    setUserLocation({ latitude: ld.latitude, longitude: ld.longitude });
    let loc = ld.locality;
    let addr = ld.address;
    if (!loc || isCoordsString(loc)) loc = 'Selected Location';
    if (!addr || isCoordsString(addr)) addr = loc;
    setUserAddress({ locality: loc, fullAddress: addr, city: ld.city || '' });
    setSearchRadius(ld.searchRadius || 10);
    await loadNearbyRestaurants(ld.latitude, ld.longitude);
  };

  const loadNearbyRestaurants = async (lat, lng) => {
    try {
      setLoading(true);
      const res = await apiService.getNearbyRestaurants(lat, lng, searchRadius, {});
      if (res.data?.success) {
        const transformed = res.data.data.map((r) => ({
          id: r.id,
          name: r.name,
          cuisine: r.cuisine,
          rating: r.rating || 0,
          deliveryTime: r.deliveryTime,
          estimatedDeliveryTime: r.estimatedDeliveryTime,
          minOrder: r.minOrder || 100,
          deliveryFee: r.deliveryFee,
          image: getRestaurantImageUrl(r.image),
          isOpen: r.isOpen || false,
          distance: r.distance || (r.distanceKm ? `${Number(r.distanceKm).toFixed(2)} km` : '1.00 km'),
          distanceKm:
            r.distanceKm !== undefined && r.distanceKm !== null
              ? Number(Number(r.distanceKm).toFixed(2))
              : r.distance
              ? Number(parseFloat(r.distance).toFixed(2))
              : 1.0,
          address:
            typeof r.address === 'string' && !isCoordsString(r.address)
              ? r.address
              : r.name
              ? `${r.name}, Local Area`
              : 'Local Area',
          totalRatings: r.totalRatings || 0,
          isRecommended: r.isRecommended || false,
          isPureVeg:
            r.isPureVeg || r.isVeg || (r.cuisine && r.cuisine.toLowerCase().includes('pure veg')),
          offers: r.offers || [],
        }));
        setRestaurants(transformed);
        setCategories([
          ...new Set(transformed.map((r) => r.cuisine).filter((c) => c && c.toLowerCase() !== 'mixed')),
        ]);
      } else {
        setRestaurants([]);
        setCategories([]);
      }
    } catch {
      setRestaurants([]);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  const loadAllHomeCarts = async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cartKeys = keys.filter((k) => k.startsWith('cart_'));
      const pairs = await AsyncStorage.multiGet(cartKeys);
      const carts = {};
      pairs.forEach(([key, val]) => {
        if (val) {
          const rId = key.replace('cart_', '');
          try {
            carts[rId] = JSON.parse(val);
          } catch {}
        }
      });
      setHomeCart(carts);
    } catch {}
  };

  const filterRestaurants = () => {
    let f = [...restaurants];
    if (selectedStory) {
      const qStory = selectedStory.toLowerCase();
      f = f.filter((r) => {
        const c = (r.cuisine || '').toLowerCase();
        const n = (r.name || '').toLowerCase();
        if (c.includes(qStory) || n.includes(qStory)) return true;
        switch (selectedStory) {
          case 'Offers':
            return (r.deliveryFee !== undefined && r.deliveryFee <= 10) || r.minOrder <= 150;
          case 'Healthy':
            return c.includes('healthy') || c.includes('salad') || n.includes('healthy');
          case 'Desserts':
          case 'Bakery':
          case 'Sweets':
            return c.includes('dessert') || c.includes('bakery') || c.includes('sweet') || n.includes('cake') || c.includes('mithai');
          case 'Fast Food':
          case 'Pizza':
            return c.includes('fast food') || c.includes('burger') || c.includes('pizza');
          case 'Chinese':
            return c.includes('chinese') || c.includes('noodle') || c.includes('manchurian');
          case 'Biryani':
            return c.includes('biryani') || n.includes('biryani');
          case 'North Indian':
            return c.includes('north') || c.includes('punjabi') || c.includes('mughlai') || c.includes('curry');
          case 'Thali':
            return c.includes('thali') || n.includes('thali');
          case 'Rolls':
          case 'Sandwich':
            return c.includes('roll') || c.includes('wrap') || c.includes('sandwich');
          case 'Dosa':
            return c.includes('dosa') || c.includes('south indian') || c.includes('idli');
          case 'Beverages':
            return c.includes('beverage') || c.includes('drink') || c.includes('tea') || c.includes('coffee') || c.includes('shake');
          default:
            return c.includes(qStory) || n.includes(qStory);
        }
      });
    }
    if (selectedCategory) f = f.filter((r) => r.cuisine === selectedCategory);
    if (vegOnly) f = f.filter((r) => r.isPureVeg);
    if (activeFilter === 'min100') f = f.filter((r) => r.minOrder <= 100);
    if (activeFilter === 'fast') {
      f = f.filter((r) => {
        const m = parseInt(r.estimatedDeliveryTime || r.deliveryTime, 10);
        return !Number.isNaN(m) && m <= 30;
      });
    }
    if (activeFilter === 'rating4') f = f.filter((r) => Number(r.rating || 0) >= 4.0);
    if (activeFilter === 'offers') {
      f = f.filter(
        (r) =>
          (r.offers && r.offers.length > 0) ||
          (r.deliveryFee !== undefined && r.deliveryFee <= 10) ||
          r.minOrder <= 150
      );
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      f = f.filter(
        (r) => r.name.toLowerCase().includes(q) || (r.cuisine && r.cuisine.toLowerCase().includes(q))
      );
    }
    setFilteredRestaurants(f);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await initLocation();
    await Promise.all([
      fetchActiveOffers(),
      fetchCategories(),
      fetchBanners(),
      loadAllHomeCarts(),
    ]);
    setRefreshing(false);
  };

  const clearFilters = () => {
    setSelectedCategory(null);
    setSelectedStory(null);
    setSearchQuery('');
    setActiveFilter(null);
    setVegOnly(false);
  };

  // ── Featured item loader ──────────────────────────────────────────────────
  const loadFeaturedItem = useCallback(async (restaurantId) => {
    if (featuredItems[restaurantId]) return;
    setFeaturedItems((prev) => ({
      ...prev,
      [restaurantId]: { loading: true, item: null, allItems: [] },
    }));
    try {
      const res = await apiService.getRestaurantMenu(restaurantId);
      if (res.data?.success) {
        const rawItems = res.data.data.menu || [];
        const items = rawItems.map((it, i) => ({
          id: it._id || `t${i}`,
          name: it.name,
          price: it.price,
          image: getMenuItemImageUrl(it.image),
          isVeg: it.isVeg,
          description: it.description || '',
          category: it.category || 'Menu',
          isAvailable: it.isAvailable !== false,
        }));
        const featured = items.find((i) => i.isAvailable) || items[0] || null;
        setFeaturedItems((prev) => ({
          ...prev,
          [restaurantId]: { loading: false, item: featured, allItems: items },
        }));
      } else {
        setFeaturedItems((prev) => ({
          ...prev,
          [restaurantId]: { loading: false, item: null, allItems: [] },
        }));
      }
    } catch {
      setFeaturedItems((prev) => ({
        ...prev,
        [restaurantId]: { loading: false, item: null, allItems: [] },
      }));
    }
  }, [featuredItems]);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    viewableItems.forEach((vi) => {
      const rId = vi.item?.id;
      if (rId && !viewableIds.current.has(rId)) {
        viewableIds.current.add(rId);
        loadFeaturedItem(rId);
      }
    });
  }).current;

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 30 }).current;

  useEffect(() => {
    if (restaurants.length > 0) {
      restaurants.slice(0, 5).forEach((r) => loadFeaturedItem(r.id));
    }
  }, [restaurants, loadFeaturedItem]);

  // ── Cart actions ──────────────────────────────────────────────────────────
  const addItemToCart = useCallback((restaurant, menuItem) => {
    const rId = restaurant.id;
    setHomeCart((prev) => {
      const existing = prev[rId] || [];
      const found = existing.find((c) => c.id === menuItem.id);
      const newCart = found
        ? existing.map((c) => (c.id === menuItem.id ? { ...c, quantity: c.quantity + 1 } : c))
        : [...existing, { ...menuItem, quantity: 1, restaurantId: rId, restaurantName: restaurant.name }];
      AsyncStorage.setItem(`cart_${rId}`, JSON.stringify(newCart));
      return { ...prev, [rId]: newCart };
    });
  }, []);

  const removeItemFromCart = useCallback((restaurantId, itemId) => {
    setHomeCart((prev) => {
      const existing = prev[restaurantId] || [];
      const found = existing.find((c) => c.id === itemId);
      const newCart =
        found?.quantity > 1
          ? existing.map((c) => (c.id === itemId ? { ...c, quantity: c.quantity - 1 } : c))
          : existing.filter((c) => c.id !== itemId);
      AsyncStorage.setItem(`cart_${restaurantId}`, JSON.stringify(newCart.length ? newCart : []));
      return { ...prev, [restaurantId]: newCart };
    });
  }, []);

  const getItemQty = (restaurantId, itemId) =>
    (homeCart[restaurantId] || []).find((c) => c.id === itemId)?.quantity || 0;

  const getRestaurantCartTotal = (restaurantId) =>
    (homeCart[restaurantId] || []).reduce((t, i) => t + i.price * i.quantity, 0);

  const getTotalItemsAllCarts = () =>
    Object.values(homeCart).reduce((t, cart) => t + cart.reduce((s, i) => s + i.quantity, 0), 0);

  const getTotalAmountAllCarts = () =>
    Object.values(homeCart).reduce((t, cart) => t + cart.reduce((s, i) => s + i.price * i.quantity, 0), 0);

  const goToRestaurantCart = (restaurantId, restaurantName) => {
    const cart = homeCart[restaurantId] || [];
    if (!cart.length) return;
    const r = restaurants.find((rest) => rest.id === restaurantId) || {
      id: restaurantId,
      name: restaurantName,
    };
    navigation.navigate('DeliveryInfo', { restaurant: r, cart });
  };

  const handleToggleFav = useCallback(async (id) => {
    try {
      await apiService.toggleFavourite(id);
      setFavourites((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    } catch {}
  }, []);

  const displayedCategories = useMemo(() => {
    if (dynamicCategories && dynamicCategories.length > 0) return dynamicCategories;
    return FOOD_CATEGORIES;
  }, [dynamicCategories]);

  const handleCopyCode = useCallback((code) => {
    if (!code) return;
    setCopiedPromo(code);
    showToast(`Promo code "${code}" ready — apply at checkout!`, 'success', 3000);
    setTimeout(() => setCopiedPromo((prev) => (prev === code ? null : prev)), 3000);
  }, []);

  // ── Unified Hero Carousel (Admin Banners + Real Offers + Real Coupons) ────
  const heroSlides = useMemo(() => {
    const slides = [];
    const GRADIENTS = [
      ['#FF5200', '#FC8019'],
      ['#7C3AED', '#C026D3'],
      ['#0C831F', '#16A34A'],
      ['#DC2626', '#F97316'],
      ['#1D4ED8', '#7C3AED'],
    ];

    // 1. Admin-uploaded Food Banners
    (banners || []).forEach((b, i) => {
      if (b?.imageUrl) {
        slides.push({
          kind: 'image',
          id: b._id || `bn_${i}`,
          imageUrl: b.imageUrl,
          title: b.title || '',
          action: () => {
            if (b.linkTo === 'restaurant' && b.linkId) {
              const target = restaurants.find((r) => r.id === b.linkId);
              if (target) navigation.navigate('RestaurantMenu', { restaurant: target });
            } else if (b.linkTo === 'grocery_category' || b.linkTo === 'grocery_item') {
              setActiveTab('mart');
            }
          },
        });
      }
    });

    // 2. Real MongoDB Offers
    (activeOffers || []).forEach((o, i) => {
      const tag =
        o.customLabel ||
        (o.type === 'percentage'
          ? `${o.value}% OFF`
          : o.type === 'flat'
          ? `FLAT ₹${o.value} OFF`
          : o.type === 'free_delivery'
          ? 'FREE DELIVERY'
          : 'SPECIAL OFFER');
      slides.push({
        kind: 'promo',
        id: o._id || `ao_${i}`,
        title: o.title || tag,
        subtitle: o.description || (o.minOrder ? `Valid on orders above ₹${o.minOrder}` : 'Freshly prepared local favorites'),
        tag,
        code: o.code || '',
        gradient: o.backgroundColor ? [o.backgroundColor, '#0F172A'] : GRADIENTS[i % GRADIENTS.length],
        emoji: o.type === 'free_delivery' ? '🛵' : '🔥',
        action: () => {
          if (o.code) handleCopyCode(o.code);
          else setActiveFilter((f) => (f === 'offers' ? null : 'offers'));
        },
      });
    });

    // 3. Real MongoDB Coupons
    (activeCoupons || []).forEach((c, idx) => {
      if (slides.some((s) => s.code && s.code.toUpperCase() === (c.code || '').toUpperCase())) return;
      const discountText =
        c.type === 'percentage'
          ? `${c.discount}% OFF`
          : c.type === 'free_delivery'
          ? 'Free Delivery'
          : `Flat ₹${c.discount} OFF`;
      slides.push({
        kind: 'promo',
        id: c._id || `cp_${c.code}`,
        title: discountText,
        subtitle: c.description || (c.minOrder ? `Orders above ₹${c.minOrder}` : 'Limited-time promo code'),
        tag: c.customLabel || 'PROMO CODE',
        code: c.code,
        gradient: GRADIENTS[(slides.length + idx) % GRADIENTS.length],
        emoji: '🎁',
        action: () => handleCopyCode(c.code),
      });
    });

    // 4. Fallback welcome banner only when DB has zero banners/offers/coupons
    if (slides.length === 0) {
      slides.push({
        kind: 'promo',
        id: 'welcome_hero',
        title: 'Fresh Village Food\nDelivered Hot',
        subtitle:
          appConfig.freeDeliveryThreshold > 0
            ? `Free delivery on orders above ₹${appConfig.freeDeliveryThreshold}`
            : 'Authentic local kitchens right at your doorstep',
        tag: 'GAON ZAIKA',
        code: '',
        gradient: ['#FF5200', '#FC8019'],
        emoji: '🍲',
        action: () => setActiveFilter(null),
      });
    }

    return slides;
  }, [banners, activeOffers, activeCoupons, restaurants, appConfig.freeDeliveryThreshold, handleCopyCode, navigation]);

  // Genuine dynamic offer per restaurant (no fake hardcoded spam)
  const getRestaurantDynamicOffer = (r) => {
    if (r.offers && r.offers.length > 0) {
      const o = r.offers[0];
      return { main: o.title || 'SPECIAL OFFER', sub: o.description || '' };
    }
    if (r.deliveryFee === 0 || (r.deliveryFee !== undefined && r.deliveryFee <= 10)) {
      return { main: 'FREE DELIVERY', sub: `Min order ₹${r.minOrder || 100}` };
    }
    if (r.minOrder && r.minOrder <= 100) {
      return { main: `STARTS AT ₹${r.minOrder}`, sub: 'Budget-friendly picks' };
    }
    return null;
  };

  // ── RENDER: Dynamic Dual-Mode Header ──────────────────────────────────────
  const renderHeader = () => {
    const isMart = activeTab === 'mart';
    let displayLocality = userAddress.locality;
    if (!displayLocality || isCoordsString(displayLocality)) {
      displayLocality = userLocation ? 'Current Location' : 'Set Location';
    }
    let displaySubtitle = userAddress.fullAddress;
    if (!displaySubtitle || isCoordsString(displaySubtitle)) {
      displaySubtitle = userLocation
        ? `Within ${Number(searchRadius).toFixed(0)} km • Tap to change`
        : 'Tap to pick delivery address';
    }

    return (
      <LinearGradient
        colors={
          isMart
            ? theme.gradients.martHeader || ['#E2F7EB', '#F3FCF7', '#FFFFFF']
            : theme.gradients.foodHeader || ['#FFF1E3', '#FFF9F3', '#FFFFFF']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={st.headerGradient}
      >
        {/* Top Row: Location + Bell + Avatar */}
        <View style={st.topRow}>
          <TouchableOpacity
            style={st.locationBtn}
            onPress={() => setShowLocationModal(true)}
            activeOpacity={0.78}
          >
            <View
              style={[
                st.locPinWrap,
                { backgroundColor: isMart ? '#D7F5E3' : '#FFE7D1' },
              ]}
            >
              <MaterialIcons
                name="navigation"
                size={17}
                color={isMart ? MART_PRIMARY : BRAND}
                style={{ transform: [{ rotate: '45deg' }] }}
              />
              <View style={st.locPulseDot} />
            </View>
            <View style={st.locationTextWrap}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <Text style={st.locationLabel} numberOfLines={1}>
                  {displayLocality}
                </Text>
                <MaterialIcons name="keyboard-arrow-down" size={18} color="#0F172A" />
              </View>
              <Text style={st.locationAddress} numberOfLines={1}>
                {displaySubtitle}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={st.headerActions}>
            <TouchableOpacity
              style={st.headerIconBtn}
              onPress={() => navigation.navigate('Notifications')}
              activeOpacity={0.8}
            >
              <MaterialIcons name="notifications-none" size={22} color="#0F172A" />
              {unreadNotifications > 0 && (
                <View
                  style={[
                    st.notifBadge,
                    { backgroundColor: isMart ? MART_PRIMARY : BRAND },
                  ]}
                >
                  <Text style={st.notifBadgeText}>
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                st.avatarBtn,
                {
                  backgroundColor: isMart ? MART_PRIMARY : BRAND,
                  borderColor: isMart ? '#C4EDD2' : '#FFD8B5',
                },
              ]}
              onPress={() => navigation.navigate('Profile')}
              activeOpacity={0.85}
            >
              <Text style={st.avatarText}>
                {customerName ? customerName.charAt(0).toUpperCase() : 'G'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Tactile Dual-Mode Segmented Switcher */}
        <View style={st.modeTrack}>
          <TouchableOpacity
            style={[st.modeTab, !isMart && st.modeTabFoodActive]}
            onPress={() => setActiveTab('food')}
            activeOpacity={0.9}
          >
            <View style={[st.modeEmojiWrap, !isMart && { backgroundColor: '#FFF4EB' }]}>
              <Text style={st.modeEmoji}>🍔</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[st.modeTitle, !isMart && { color: '#0F172A', fontWeight: '900' }]}>
                Food Delivery
              </Text>
              <Text style={[st.modeSub, !isMart && { color: '#C25B0A' }]}>
                Hot meals & cafes
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[st.modeTab, isMart && st.modeTabMartActive]}
            onPress={() => setActiveTab('mart')}
            activeOpacity={0.9}
          >
            <View style={[st.modeEmojiWrap, isMart && { backgroundColor: '#ECFBF4' }]}>
              <Text style={st.modeEmoji}>⚡</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={[st.modeTitle, isMart && { color: '#0F172A', fontWeight: '900' }]}>
                  Gaon Mart
                </Text>
                <View style={st.instantBadge}>
                  <Text style={st.instantBadgeText}>NEW</Text>
                </View>
              </View>
              <Text style={[st.modeSub, isMart && { color: MART_PRIMARY }]}>
                Groceries 15–30m
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  };

  // ── RENDER: Food Search Bar + Veg Mode Switch ─────────────────────────────
  const renderFoodSearchBar = () => (
    <View style={st.searchRow}>
      <View style={st.searchBar}>
        <MaterialIcons name="search" size={21} color={BRAND} style={{ marginRight: 8 }} />
        <TextInput
          style={st.searchInput}
          placeholder='Search "biryani", "pizza" or restaurant...'
          placeholderTextColor="#8E96A4"
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <MaterialIcons name="close" size={19} color="#64748B" />
          </TouchableOpacity>
        ) : null}
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => setVegOnly((v) => !v)}
        style={[st.vegPill, vegOnly && st.vegPillActive]}
      >
        <Text style={[st.vegPillLabel, vegOnly && { color: VEG_GREEN }]}>VEG</Text>
        <Switch
          value={vegOnly}
          onValueChange={setVegOnly}
          trackColor={{ false: '#E2E8F0', true: VEG_GREEN }}
          thumbColor="#FFFFFF"
          style={{ transform: [{ scaleX: 0.72 }, { scaleY: 0.72 }], marginVertical: -6 }}
        />
      </TouchableOpacity>
    </View>
  );

  // ── RENDER: Food List Header (Hero Carousel + Categories + Quick Filters) ──
  const renderFoodListHeader = () => {
    const hasActiveFilter =
      Boolean(selectedStory) || Boolean(selectedCategory) || Boolean(activeFilter) || vegOnly || Boolean(searchQuery.trim());

    return (
      <View style={st.whiteCanvas}>
        {renderFoodSearchBar()}

        {/* Hero Banners & Offers Carousel */}
        <HomeHeroCarousel
          slides={heroSlides}
          copiedPromo={copiedPromo}
          autoScrollEnabled={activeTab === 'food'}
        />

        {/* What's on your mind? Circular Categories + Quick Filter Chips */}
        <HomeCategoryStrip
          categories={displayedCategories}
          selectedStory={selectedStory}
          selectedCategory={selectedCategory}
          activeFilter={activeFilter}
          onClearCategory={() => {
            setSelectedStory(null);
            setSelectedCategory(null);
          }}
          onSelectCategory={(isAll, filterVal, active) => {
            if (isAll) {
              setSelectedStory(null);
              setSelectedCategory(null);
            } else {
              setSelectedStory(active ? null : filterVal);
              setSelectedCategory(null);
            }
          }}
          onToggleFilter={setActiveFilter}
        />

        {/* Restaurants count header */}
        <View style={st.countRow}>
          <View>
            <Text style={st.countTitle}>
              {filteredRestaurants.length} restaurant{filteredRestaurants.length === 1 ? '' : 's'} near you
            </Text>
            <Text style={st.countSub}>
              {hasActiveFilter ? 'Filtered results' : 'Handpicked local favorites'}
            </Text>
          </View>
          {hasActiveFilter && (
            <TouchableOpacity style={st.clearFilterPill} onPress={clearFilters}>
              <MaterialIcons name="close" size={13} color={BRAND} />
              <Text style={st.clearFilterText}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renderRestaurant = useCallback(
    ({ item: restaurant }) => {
      const fi = featuredItems[restaurant.id];
      const cartItems = homeCart[restaurant.id] || [];
      const cartTotal = getRestaurantCartTotal(restaurant.id);
      const isFav = favourites.has(restaurant.id);
      const dynamicOffer = getRestaurantDynamicOffer(restaurant);
      const quickQty = fi?.item ? getItemQty(restaurant.id, fi.item.id) : 0;

      return (
        <RestaurantFoodCard
          restaurant={restaurant}
          featuredData={fi}
          isFav={isFav}
          onToggleFav={handleToggleFav}
          onPress={() => navigation.navigate('RestaurantMenu', { restaurant })}
          cartItems={cartItems}
          cartTotal={cartTotal}
          onGoToCart={() => goToRestaurantCart(restaurant.id, restaurant.name)}
          dynamicOffer={dynamicOffer}
          quickQty={quickQty}
          onQuickAdd={addItemToCart}
          onQuickRemove={removeItemFromCart}
        />
      );
    },
    [featuredItems, homeCart, favourites, handleToggleFav, addItemToCart, removeItemFromCart, navigation]
  );

  // ── Skeleton Loading State ────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF1E3" />
        <LinearGradient
          colors={theme.gradients.foodHeader || ['#FFF1E3', '#FFFFFF']}
          style={{ padding: 16, paddingTop: STATUS_BAR_HEIGHT + 14, gap: 12 }}
        >
          <Skeleton colorMode="light" width="55%" height={20} radius={8} />
          <Skeleton colorMode="light" width="100%" height={54} radius={18} />
        </LinearGradient>
        <View style={{ padding: 16, gap: 18 }}>
          <Skeleton colorMode="light" width="100%" height={48} radius={15} />
          <Skeleton colorMode="light" width="100%" height={138} radius={22} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {[1, 2, 3, 4].map((k) => (
              <Skeleton key={k} colorMode="light" width={64} height={64} radius={32} />
            ))}
          </View>
          <View style={{ borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: '#EEF0F4' }}>
            <Skeleton colorMode="light" width="100%" height={190} radius={0} />
            <View style={{ padding: 14, gap: 8 }}>
              <Skeleton colorMode="light" width="60%" height={18} radius={6} />
              <Skeleton colorMode="light" width="42%" height={13} radius={6} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const totalCartItems = getTotalItemsAllCarts();
  const totalCartAmount = getTotalAmountAllCarts();
  const isMart = activeTab === 'mart';

  return (
    <SafeAreaView style={st.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={isMart ? '#E2F7EB' : '#FFF1E3'}
      />

      {renderHeader()}

      <ZoneServiceBanner
        zoneCheck={zoneCheck}
        activeTab={activeTab}
        onChangeLocation={() => setShowLocationModal(true)}
      />

      {appConfig.isRainModeActive && (
        <View style={st.rainModeBanner}>
          <Text style={{ fontSize: 16, marginRight: 8 }}>☔</Text>
          <Text style={st.rainModeText}>
            Rainy weather — delivery may take a little longer (+₹{appConfig.surgeFeeValue || 15} surge fee).
          </Text>
        </View>
      )}

      {!isMart ? (
        <>
          <FlatList
            data={filteredRestaurants}
            renderItem={renderRestaurant}
            keyExtractor={(item, i) => `${item.id}_${i}`}
            ListHeaderComponent={renderFoodListHeader()}
            contentContainerStyle={st.listContent}
            showsVerticalScrollIndicator={false}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[BRAND]}
                tintColor={BRAND}
              />
            }
            ListEmptyComponent={
              <View style={st.emptyState}>
                <View style={st.emptyIconCircle}>
                  <Text style={{ fontSize: 38 }}>🍽️</Text>
                </View>
                <Text style={st.emptyTitle}>No restaurants found</Text>
                <Text style={st.emptySub}>
                  {userLocation
                    ? 'Try clearing your filters or expanding your delivery area.'
                    : 'Set your delivery location to discover nearby kitchens.'}
                </Text>
                <View style={st.emptyActions}>
                  {(selectedStory || selectedCategory || activeFilter || vegOnly || searchQuery) && (
                    <TouchableOpacity style={st.emptyBtnSecondary} onPress={clearFilters}>
                      <Text style={st.emptyBtnSecondaryText}>Clear Filters</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={st.emptyBtn} onPress={() => setShowLocationModal(true)}>
                    <MaterialIcons name="location-on" size={16} color="#FFFFFF" />
                    <Text style={st.emptyBtnText}>Change Location</Text>
                  </TouchableOpacity>
                </View>
              </View>
            }
          />

          {/* Floating Obsidian Global Cart Capsule */}
          {totalCartItems > 0 && (
            <MotiView
              from={{ translateY: 80, opacity: 0 }}
              animate={{ translateY: 0, opacity: 1 }}
              transition={{ type: 'spring', damping: 18 }}
              style={st.globalCartWrap}
            >
              <TouchableOpacity
                style={st.globalCartBar}
                activeOpacity={0.92}
                onPress={() => {
                  const rId = Object.keys(homeCart).find((id) => homeCart[id]?.length > 0);
                  if (rId) {
                    const r = restaurants.find((rest) => rest.id === rId) || {
                      id: rId,
                      name: 'Restaurant',
                    };
                    navigation.navigate('DeliveryInfo', { restaurant: r, cart: homeCart[rId] });
                  }
                }}
                onLongPress={() => {
                  Alert.alert(
                    'Clear Cart',
                    'Do you want to clear all items in your food cart?',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Clear All',
                        style: 'destructive',
                        onPress: async () => {
                          const keys = await AsyncStorage.getAllKeys();
                          const cartKeys = keys.filter((k) => k.startsWith('cart_'));
                          await AsyncStorage.multiRemove(cartKeys);
                          setHomeCart({});
                          DeviceEventEmitter.emit('clearCart', { orderType: 'food' });
                        },
                      },
                    ]
                  );
                }}
              >
                <View style={st.globalCartLeft}>
                  <View style={st.globalCartBubble}>
                    <Text style={st.globalCartBubbleText}>{totalCartItems}</Text>
                  </View>
                  <View>
                    <Text style={st.globalCartTotal}>₹{totalCartAmount}</Text>
                    <Text style={st.globalCartLabel}>
                      {totalCartItems} item{totalCartItems > 1 ? 's' : ''} • Hold to clear
                    </Text>
                  </View>
                </View>
                <View style={st.globalCartCtaPill}>
                  <Text style={st.globalCartCta}>View Cart</Text>
                  <MaterialIcons name="arrow-forward" size={15} color="#0F172A" />
                </View>
              </TouchableOpacity>
            </MotiView>
          )}
        </>
      ) : (
        <View style={{ flex: 1 }}>
          <GaonMartComponent
            navigation={navigation}
            userLocation={userLocation}
            freeDeliveryThreshold={
              appConfig.freeDeliveryThreshold > 0 ? appConfig.freeDeliveryThreshold : 200
            }
          />
        </View>
      )}

      <LocationSettingsModal
        visible={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onLocationSet={handleLocationSet}
      />
    </SafeAreaView>
  );
};

// ── STYLES ────────────────────────────────────────────────────────────────────
const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },

  // Dual-Mode Gradient Header
  headerGradient: {
    paddingTop: STATUS_BAR_HEIGHT + 8,
    paddingBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  locationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
    marginRight: 10,
  },
  locPinWrap: {
    width: 38,
    height: 38,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  locPulseDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#16A34A',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  locationTextWrap: { flex: 1 },
  locationLabel: {
    color: '#0F172A',
    fontSize: 16.5,
    fontWeight: '900',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  locationAddress: {
    color: '#5B6270',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  notifBadge: {
    position: 'absolute',
    top: 1,
    right: 1,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  notifBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  avatarText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },

  // Tactile Segmented Mode Switcher
  modeTrack: {
    flexDirection: 'row',
    marginHorizontal: 14,
    padding: 4,
    borderRadius: 18,
    backgroundColor: 'rgba(15,23,42,0.055)',
    gap: 4,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  modeTabFoodActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFD6B0',
    shadowColor: '#FC8019',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 3,
  },
  modeTabMartActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#B8E8C7',
    shadowColor: '#0C831F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 3,
  },
  modeEmojiWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeEmoji: { fontSize: 19 },
  modeTitle: { fontSize: 13, fontWeight: '700', color: '#475569' },
  modeSub: { fontSize: 10, fontWeight: '600', color: '#64748B', marginTop: 1 },
  instantBadge: {
    backgroundColor: MART_PRIMARY,
    paddingHorizontal: 4.5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  instantBadgeText: { color: '#FFFFFF', fontSize: 7.5, fontWeight: '900', letterSpacing: 0.3 },

  // Rain Mode
  rainModeBanner: {
    backgroundColor: '#1E3A5F',
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rainModeText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700', flex: 1 },

  // Food Search Bar
  whiteCanvas: { backgroundColor: '#FFFFFF' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F5F8',
    borderRadius: 15,
    paddingHorizontal: 13,
    height: 48,
    borderWidth: 1,
    borderColor: '#E9ECF1',
  },
  searchInput: { flex: 1, fontSize: 13.5, color: '#0F172A', fontWeight: '600' },
  vegPill: {
    height: 48,
    paddingHorizontal: 8,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vegPillActive: {
    backgroundColor: '#ECFDF3',
    borderColor: VEG_GREEN,
  },
  vegPillLabel: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#475569',
    letterSpacing: 0.5,
    marginBottom: 1,
  },

  // Count Header
  countRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: '#F4F5F7',
  },
  countTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  countSub: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  clearFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#FFD6B0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  clearFilterText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: BRAND,
  },

  // List Container
  listContent: {
    paddingBottom: 112,
    backgroundColor: '#F4F5F7',
  },

  // Empty State
  emptyState: { alignItems: 'center', paddingTop: 52, paddingHorizontal: 28 },
  emptyIconCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#FFF4EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginTop: 14 },
  emptySub: { fontSize: 13, color: '#64748B', marginTop: 6, textAlign: 'center', lineHeight: 19 },
  emptyActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 13,
  },
  emptyBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
  emptyBtnSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 13,
  },
  emptyBtnSecondaryText: { color: '#0F172A', fontWeight: '800', fontSize: 13.5 },

  // Floating Global Cart Capsule
  globalCartWrap: { position: 'absolute', bottom: 14, left: 14, right: 14, zIndex: 200 },
  globalCartBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F172A',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 15,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  globalCartLeft: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  globalCartBubble: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
  },
  globalCartBubbleText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  globalCartTotal: { color: '#FFFFFF', fontSize: 16.5, fontWeight: '900', letterSpacing: -0.2 },
  globalCartLabel: { color: 'rgba(255,255,255,0.72)', fontSize: 10.5, fontWeight: '600' },
  globalCartCtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  globalCartCta: { color: '#0F172A', fontSize: 13, fontWeight: '900' },
});

export default CustomerHomeScreen;
