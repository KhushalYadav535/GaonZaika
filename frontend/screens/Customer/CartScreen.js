/**
 * CartScreen — Transparent Value Checkout Experience (Light Theme)
 *
 * Swiggy / Toing inspired ultra-clean light checkout:
 *  • Clean white top bar with back button, restaurant/Gaon Mart name, item count & Clear chip
 *  • Prominent emerald Savings Banner right under the header
 *  • Pure white itemized card with veg/non-veg dots, addon chips, orange stepper & cooking notes
 *  • Horizontal Complete Your Meal suggestions shelf with expo-image & + ADD pills
 *  • Coupons & Offers card with dashed saffron-tint vouchers
 *  • Warm gold-tinted Zaika Coins redemption toggle card
 *  • Delivery instructions 2x2 grid & Delivery partner tip pills
 *  • Receipt-style Bill Summary card (scroll anchor for "View Bill")
 *  • Sticky white bottom bar with bold total, View Bill tap & vibrant #FC8019 CTA
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  TextInput,
  StatusBar,
  ScrollView,
  DeviceEventEmitter,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from '../../services/apiService';
import { theme } from '../../utils/theme';
import { getMenuItemImageUrl } from '../../utils/imageUtils';
import CartSavingsBanner from '../../components/cart/CartSavingsBanner';
import CartItemCard from '../../components/cart/CartItemCard';
import CartSuggestionsShelf from '../../components/cart/CartSuggestionsShelf';
import CartCouponsCard from '../../components/cart/CartCouponsCard';
import CartBillSummary from '../../components/cart/CartBillSummary';
import CartStickyFooter from '../../components/cart/CartStickyFooter';

const { width } = Dimensions.get('window');

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  card: '#FFFFFF',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  error: theme?.colors?.error || '#E43B4F',
  errorSoft: theme?.colors?.errorLight || '#FEF2F2',
  gold: theme?.colors?.gold || '#D97706',
  goldSoft: theme?.colors?.goldLight || '#FFF8E6',
  goldBorder: '#FDE68A',
};

const DELIVERY_INSTRUCTION_OPTIONS = [
  { id: 'door', label: 'Leave at the door', icon: 'meeting-room' },
  { id: 'call', label: 'Avoid calling', icon: 'phone-disabled' },
  { id: 'bell', label: "Don't ring bell", icon: 'notifications-off' },
  { id: 'guard', label: 'Leave with security', icon: 'shield' },
];

const CartScreen = ({ route, navigation }) => {
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef(null);
  const billSectionYRef = useRef(0);

  const { restaurant, cart, deliveryInfo, orderType = 'food', vendor } = route.params || {};
  const isMissingFoodRestaurant = !restaurant && orderType === 'food';

  const [customerInfo, setCustomerInfo] = useState({
    name: deliveryInfo?.name || '',
    phone: deliveryInfo?.phone || '',
    address: `${deliveryInfo?.houseNumber || ''} ${deliveryInfo?.areaOrVillage || ''}`.trim(),
  });
  const [loading, setLoading] = useState(false);
  const [appConfig, setAppConfig] = useState({ customerDeliveryFee: 20, freeDeliveryThreshold: 0 });
  const [zaikaCoins, setZaikaCoins] = useState(0);
  const [useZaikaCoins, setUseZaikaCoins] = useState(false);

  const [localCart, setLocalCart] = useState(cart || []);

  // ── Coupon state ──────────────────────────────────────────────────────────
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [availableCoupons, setAvailableCoupons] = useState([]);

  // ── Order notes & instructions ────────────────────────────────────────────
  const [orderNotes, setOrderNotes] = useState('');
  const [selectedInstructions, setSelectedInstructions] = useState([]);
  const [selectedTip, setSelectedTip] = useState(0);

  // ── Menu suggestions (same restaurant / grocery) ──────────────────────────
  const [menuSuggestions, setMenuSuggestions] = useState([]);
  const [suggestionLoading, setSuggestionLoading] = useState(false);

  useEffect(() => {
    const fetchConfigAndProfile = async () => {
      try {
        const response = await apiService.getGlobalConfig();
        if (response.data?.success) {
          setAppConfig({
            customerDeliveryFee: response.data.data.customerDeliveryFee ?? 20,
            freeDeliveryThreshold: response.data.data.freeDeliveryThreshold ?? 0,
            isRainModeActive: response.data.data.isRainModeActive ?? false,
            surgeFeeValue: response.data.data.surgeFeeValue ?? 15,
            tieredDeliveryFees: response.data.data.tieredDeliveryFees || [],
          });
        }
      } catch (err) {
        console.error('Failed to fetch config', err);
      }
      try {
        const profileRes = await apiService.getCustomerProfile();
        if (profileRes.data?.success) {
          setZaikaCoins(profileRes.data.data.zaikaCoins || 0);
        }
      } catch (err) {
        console.error('Failed to fetch customer profile', err);
      }
      try {
        const restaurantId = restaurant?._id || restaurant?.id;
        if (restaurantId) {
          const couponsRes = await apiService.getAvailableCoupons(restaurantId);
          if (couponsRes.data?.success) {
            setAvailableCoupons(couponsRes.data.data || []);
          }
        }
      } catch (err) {
        console.error('Failed to fetch coupons', err);
      }

      // Auto-populate customer address from saved location if empty
      try {
        const cd = await AsyncStorage.getItem('customerData');
        if (cd) {
          const parsedCd = JSON.parse(cd);
          setCustomerInfo((prev) => ({
            ...prev,
            name: prev.name || parsedCd.name || '',
            phone: prev.phone || parsedCd.phone || '',
          }));
        }
        const savedLoc = await AsyncStorage.getItem('customerDeliveryLocation');
        if (savedLoc) {
          const parsedLoc = JSON.parse(savedLoc);
          setCustomerInfo((prev) => ({
            ...prev,
            address: prev.address || parsedLoc.address || parsedLoc.locality || '',
          }));
        }
      } catch { }
    };
    fetchConfigAndProfile();
  }, [restaurant]);

  // Fetch menu for same-restaurant suggestions or grocery suggestions
  useEffect(() => {
    const fetchMenuSuggestions = async () => {
      setSuggestionLoading(true);
      try {
        if (orderType === 'grocery') {
          const res = await apiService.getGroceryItems();
          if (res.data?.success) {
            const items = (res.data.data || []).map((it, i) => ({
              id: it._id || `g${i}`,
              name: it.name,
              price: it.discountPrice && it.discountPrice < it.price ? it.discountPrice : it.price,
              discountPrice: it.discountPrice || null,
              image: it.image,
              isVeg: true,
              category: typeof it.category === 'object' ? it.category?.name : (it.category || ''),
              description: it.description || '',
              isAvailable: it.stock > 0 && it.isActive !== false,
            }));
            setMenuSuggestions(items.filter((i) => i.isAvailable));
          }
        } else {
          const rId = restaurant?._id || restaurant?.id;
          if (!rId) {
            setSuggestionLoading(false);
            return;
          }
          const res = await apiService.getRestaurantMenu(rId);
          if (res.data?.success) {
            const items = (res.data.data.menu || []).map((it, i) => ({
              id: it._id || `t${i}`,
              name: it.name,
              price: it.discountPrice && it.discountPrice < it.price ? it.discountPrice : it.price,
              discountPrice: it.discountPrice || null,
              image: getMenuItemImageUrl(it.image),
              isVeg: it.isVeg,
              category: typeof it.category === 'object' ? it.category?.name : (it.category || ''),
              description: it.description || '',
              isAvailable: it.isAvailable !== false,
            }));
            setMenuSuggestions(items.filter((i) => i.isAvailable));
          }
        }
      } catch (e) {
        console.error('Error fetching suggestions', e);
      } finally {
        setSuggestionLoading(false);
      }
    };
    fetchMenuSuggestions();
  }, [restaurant, orderType]);

  const getEffectivePrice = (item) =>
    item?.discountPrice && item.discountPrice < item.price ? item.discountPrice : item.price;

  const activeCart = localCart.length ? localCart : (cart || []);
  const getTotalAmount = () => activeCart.reduce((t, i) => t + getEffectivePrice(i) * i.quantity, 0);
  const getTotalItems = () => activeCart.reduce((t, i) => t + i.quantity, 0);

  const getDeliveryFee = () => {
    if (useZaikaCoins && zaikaCoins >= 10) return 0;
    if (appliedCoupon?.type === 'free_delivery') return 0;
    const subtotal = getTotalAmount();
    if (appConfig.freeDeliveryThreshold > 0 && subtotal >= appConfig.freeDeliveryThreshold) return 0;

    if (appConfig.tieredDeliveryFees && appConfig.tieredDeliveryFees.length > 0) {
      const distanceStr = orderType === 'grocery'
        ? (vendor?.distanceKm || vendor?.distance)
        : (restaurant?.distanceKm || restaurant?.distance);
      const distance = typeof distanceStr === 'string' ? parseFloat(distanceStr) : distanceStr;

      if (distance !== undefined && distance !== null && !isNaN(distance)) {
        const tier = appConfig.tieredDeliveryFees.find(
          (t) => distance >= t.minDistance && distance <= t.maxDistance
        );
        if (tier) {
          return tier.fee;
        }
      }
    }

    return appConfig.customerDeliveryFee;
  };

  const isMinimumOrderMet = () => {
    const min = orderType === 'grocery' ? 100 : (restaurant?.minOrder || 0);
    if (!min) return true;
    return getTotalAmount() >= min;
  };

  const getShortfallAmount = () => {
    const min = orderType === 'grocery' ? 100 : (restaurant?.minOrder || 0);
    if (!min) return 0;
    return Math.max(0, min - getTotalAmount());
  };

  // ── Coupon handlers ───────────────────────────────────────────────────────
  const handleApplyCoupon = async (codeToApply) => {
    const code = (typeof codeToApply === 'string' ? codeToApply : couponCode).trim().toUpperCase();
    if (!code) {
      setCouponError('Please enter a coupon code');
      return;
    }
    setCouponLoading(true);
    setCouponError('');
    try {
      const subtotal = getTotalAmount();
      const restaurantId = restaurant?._id || restaurant?.id;
      const res = await apiService.applyCoupon(code, subtotal, restaurantId);
      if (res.data?.success) {
        setAppliedCoupon(res.data.data);
        setCouponCode('');
        setCouponError('');
      } else {
        setCouponError(res.data?.message || 'Invalid coupon');
        setAppliedCoupon(null);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid or expired coupon code';
      setCouponError(msg);
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleSelectCoupon = (code) => {
    setCouponCode(code);
    handleApplyCoupon(code);
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError('');
  };

  const toggleInstruction = (instLabel) => {
    setSelectedInstructions((prev) =>
      prev.includes(instLabel) ? prev.filter((item) => item !== instLabel) : [...prev, instLabel]
    );
  };

  const handleAddCookingChip = (chip) => {
    const textToAdd = chip.replace(/^[^\w\s]+/, '').trim();
    if (orderNotes.includes(textToAdd)) return;
    setOrderNotes((prev) => (prev ? `${prev}, ${textToAdd}` : textToAdd));
  };

  // ── Order place handler ───────────────────────────────────────────────────
  const handlePlaceOrder = async () => {
    if (!customerInfo.name.trim() || !customerInfo.phone.trim() || !customerInfo.address.trim()) {
      Alert.alert('Missing Information', 'Please fill in your name, phone number, and delivery address.');
      return;
    }
    if (customerInfo.phone.length < 10) {
      Alert.alert('Invalid Phone', 'Please enter a valid 10-digit phone number.');
      return;
    }

    setLoading(true);
    try {
      const customerData = await AsyncStorage.getItem('customerData');
      const customerId = customerData ? JSON.parse(customerData).id : null;
      if (!customerId) {
        Alert.alert('Error', 'Customer not authenticated. Please login again.');
        return;
      }

      const subtotal = activeCart.reduce((total, item) => total + getEffectivePrice(item) * item.quantity, 0);

      let combinedNotes = orderNotes.trim();
      if (selectedInstructions.length > 0) {
        const instText = `[Delivery: ${selectedInstructions.join(', ')}]`;
        combinedNotes = combinedNotes ? `${combinedNotes}\n${instText}` : instText;
      }
      if (selectedTip > 0) {
        const tipText = `[Tip: ₹${selectedTip} to Delivery Partner]`;
        combinedNotes = combinedNotes ? `${combinedNotes}\n${tipText}` : tipText;
      }

      const enhancedCustomerInfo = {
        ...customerInfo,
        deliveryDetails: {
          houseNumber: deliveryInfo?.houseNumber || '',
          apartment: deliveryInfo?.apartment || '',
          floor: deliveryInfo?.floor || '',
          landmark: deliveryInfo?.landmark || '',
          area: deliveryInfo?.area || '',
          city: deliveryInfo?.city || '',
          pincode: deliveryInfo?.pincode || '',
          state: deliveryInfo?.state || '',
          additionalInstructions: combinedNotes || deliveryInfo?.additionalInstructions || '',
        },
      };

      const currentDeliveryFee = getDeliveryFee();
      const currentSurgeFee = appConfig.isRainModeActive ? (appConfig.surgeFeeValue || 15) : 0;
      const couponDiscount = appliedCoupon?.discountAmount || 0;
      const calculatedTotal = subtotal + currentDeliveryFee + currentSurgeFee - couponDiscount;

      const orderData = {
        orderType,
        customerId,
        items: activeCart.map((item) => ({
          menuItemId: item._id || item.id,
          name:
            item.name +
            (item.chosenAddons && item.chosenAddons.length > 0
              ? ` (with ${item.chosenAddons.map((a) => a.name).join(', ')})`
              : ''),
          quantity: item.quantity,
          price: getEffectivePrice(item),
        })),
        customerInfo: enhancedCustomerInfo,
        subtotal,
        totalAmount: calculatedTotal,
        deliveryFee: currentDeliveryFee,
        surgeFee: currentSurgeFee,
        paymentMethod: 'Cash on Delivery',
        notes: combinedNotes || undefined,
        couponCode: appliedCoupon?.code || undefined,
        couponDiscount: couponDiscount || undefined,
        useZaikaCoins: useZaikaCoins && zaikaCoins >= 10 ? true : false,
      };

      if (orderType === 'food' && restaurant) {
        orderData.restaurantId = restaurant._id || restaurant.id;
      }
      if (orderType === 'grocery' && vendor) {
        orderData.vendorId = vendor._id || vendor.id;
      }

      const response = await apiService.placeOrder(orderData);
      if (response.data && response.data.success) {
        if (orderType === 'grocery') {
          await AsyncStorage.removeItem('mart_cart');
          DeviceEventEmitter.emit('clearCart', { orderType: 'grocery' });
        } else if (restaurant) {
          const rId = restaurant._id || restaurant.id;
          if (rId) {
            await AsyncStorage.removeItem(`cart_${rId}`);
            DeviceEventEmitter.emit('clearCart', { orderType: 'food', id: rId });
          }
        }
        navigation.navigate('OrderConfirmation', { order: response.data.data });
      } else {
        if (response.data?.errorType === 'MIN_ORDER_NOT_MET') {
          const errorData = response.data.data;
          Alert.alert(
            'Minimum Order Not Met',
            `Your current order is ₹${errorData.currentAmount}, but ${errorData.restaurantName} requires a minimum order of ₹${errorData.minimumAmount}.\n\nPlease add ₹${errorData.shortfall} more to your cart to proceed.`,
            [{ text: 'Continue Shopping', onPress: () => navigation.goBack() }, { text: 'OK' }]
          );
        } else {
          Alert.alert('Error', response.data?.message || 'Failed to place order');
        }
      }
    } catch (error) {
      console.error('Error placing order:', error);
      const serverMessage = error.response?.data?.message;
      Alert.alert('Notice', serverMessage || 'Unable to place order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const subtotal = getTotalAmount();
  const deliveryFee = getDeliveryFee();
  const surgeFee = appConfig.isRainModeActive ? (appConfig.surgeFeeValue || 15) : 0;
  const couponDiscount = appliedCoupon?.discountAmount || 0;
  const grandTotal = Math.max(0, subtotal + deliveryFee + surgeFee - couponDiscount);
  const freeDeliverySaving =
    deliveryFee === 0 && appConfig.customerDeliveryFee > 0 ? appConfig.customerDeliveryFee : 0;
  const totalSavings = couponDiscount + freeDeliverySaving;

  const syncGlobalCart = (newCart) => {
    if (orderType === 'food' && restaurant) {
      const k = `cart_${restaurant._id || restaurant.id}`;
      if (newCart.length === 0) {
        AsyncStorage.removeItem(k);
        DeviceEventEmitter.emit('clearCart', { orderType, id: restaurant._id || restaurant.id });
      } else {
        AsyncStorage.setItem(k, JSON.stringify(newCart));
        DeviceEventEmitter.emit('updateCart', { id: restaurant._id || restaurant.id, cart: newCart });
      }
    } else if (orderType === 'grocery') {
      if (newCart.length === 0) {
        AsyncStorage.removeItem('mart_cart');
        DeviceEventEmitter.emit('clearCart', { orderType: 'grocery' });
      } else {
        AsyncStorage.setItem('mart_cart', JSON.stringify(newCart));
        DeviceEventEmitter.emit('updateGroceryCart', newCart);
      }
    }
  };

  const addOne = (cartItemId) => {
    setLocalCart((prev) => {
      const found = prev.find((c) => (c.cartItemId || c.id || c._id) === cartItemId);
      if (found && found.maxQuantityPerUser > 0 && found.quantity >= found.maxQuantityPerUser) {
        Alert.alert(
          'Quantity Limit Reached',
          `You can only order up to ${found.maxQuantityPerUser} of this item.`
        );
        return prev;
      }
      const next = prev.map((c) =>
        (c.cartItemId || c.id || c._id) === cartItemId ? { ...c, quantity: c.quantity + 1 } : c
      );
      syncGlobalCart(next);
      return next;
    });
  };

  const removeOne = (cartItemId) => {
    setLocalCart((prev) => {
      const found = prev.find((c) => (c.cartItemId || c.id || c._id) === cartItemId);
      let next;
      if (found?.quantity <= 1) {
        next = prev.filter((c) => (c.cartItemId || c.id || c._id) !== cartItemId);
      } else {
        next = prev.map((c) =>
          (c.cartItemId || c.id || c._id) === cartItemId ? { ...c, quantity: c.quantity - 1 } : c
        );
      }
      syncGlobalCart(next);
      if (next.length === 0) {
        navigation.goBack();
      }
      return next;
    });
  };

  const handleAddSuggestion = (sugItem) => {
    setLocalCart((prev) => {
      const next = [
        ...prev,
        {
          ...sugItem,
          quantity: 1,
          restaurantId: restaurant?._id || restaurant?.id,
          restaurantName: restaurant?.name,
        },
      ];
      syncGlobalCart(next);
      return next;
    });
  };

  const handleClearCart = () => {
    Alert.alert('Clear Cart?', 'Are you sure you want to remove all items from your cart?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          if (orderType === 'grocery') {
            await AsyncStorage.removeItem('mart_cart');
          } else if (restaurant?._id || restaurant?.id) {
            await AsyncStorage.removeItem(`cart_${restaurant._id || restaurant.id}`);
          }
          DeviceEventEmitter.emit('clearCart', {
            orderType,
            id: restaurant?._id || restaurant?.id,
          });
          navigation.goBack();
        },
      },
    ]);
  };

  const handleScrollToBill = () => {
    if (scrollViewRef.current) {
      scrollViewRef.current.scrollTo({
        y: Math.max(0, billSectionYRef.current - 12),
        animated: true,
      });
    }
  };

  if (isMissingFoodRestaurant) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" backgroundColor={C.canvas} />
        <View style={styles.errorCardWrap}>
          <View style={styles.errorCard}>
            <View style={styles.errorIconCircle}>
              <MaterialIcons name="error-outline" size={40} color={C.error} />
            </View>
            <Text style={styles.errorTitle}>Restaurant Not Found</Text>
            <Text style={styles.errorSubtitle}>
              We could not load details for this cart. Please go back or reset your cart.
            </Text>
            <TouchableOpacity style={styles.errorBtn} onPress={() => navigation.goBack()} activeOpacity={0.85}>
              <Text style={styles.errorBtnText}>Go Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.errorBtnGhost}
              activeOpacity={0.85}
              onPress={() => {
                if (route.params?.restaurantId) {
                  AsyncStorage.removeItem(`cart_${route.params.restaurantId}`);
                  DeviceEventEmitter.emit('clearCart', {
                    orderType,
                    id: route.params.restaurantId,
                  });
                }
                navigation.goBack();
              }}
            >
              <Text style={styles.errorBtnGhostText}>Clear Corrupted Cart</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const itemCount = getTotalItems();
  const minOrder = orderType === 'grocery' ? 100 : (restaurant?.minOrder || 0);
  const freeDelTarget = appConfig.freeDeliveryThreshold || 0;
  const filteredSuggestions = menuSuggestions
    .filter((m) => !activeCart.find((c) => c.id === m.id))
    .slice(0, 8);
  const savingsTargetLabel =
    subtotal < minOrder
      ? `Add ₹${minOrder - subtotal} more for minimum order`
      : freeDelTarget > 0 && subtotal < freeDelTarget
        ? `Add ₹${freeDelTarget - subtotal} more for FREE delivery`
        : '';

  const addressDisplay =
    customerInfo.address && !/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(customerInfo.address.trim())
      ? customerInfo.address.slice(0, 24) + (customerInfo.address.length > 24 ? '...' : '')
      : 'Your Location';

  const savingsBreakdownParts = [];
  if (couponDiscount > 0) savingsBreakdownParts.push(`₹${couponDiscount} coupon`);
  if (freeDeliverySaving > 0) {
    savingsBreakdownParts.push(
      useZaikaCoins && zaikaCoins >= 10
        ? `₹${freeDeliverySaving} via Zaika Coins`
        : `₹${freeDeliverySaving} free delivery`
    );
  }

  const minimumOrderMet = isMinimumOrderMet();
  const shortfallAmount = getShortfallAmount();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* ── Clean White Top Bar ── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <MaterialIcons name="arrow-back" size={21} color={C.text} />
        </TouchableOpacity>

        <View style={styles.headerTitleCol}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {orderType === 'grocery' ? 'Gaon Mart' : (restaurant?.name || 'Checkout')}
            </Text>
            <View style={styles.itemCountPill}>
              <Text style={styles.itemCountPillText}>
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </Text>
            </View>
          </View>
          <View style={styles.headerSubtitleRow}>
            <MaterialIcons name="schedule" size={12} color={C.textMuted} />
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {orderType === 'grocery' ? '20–30 mins' : (restaurant?.deliveryTime || '25–30 mins')} •{' '}
              <Text style={styles.headerSubtitleStrong}>{addressDisplay}</Text>
            </Text>
          </View>
        </View>

        {activeCart.length > 0 && (
          <TouchableOpacity style={styles.clearChip} onPress={handleClearCart} activeOpacity={0.8}>
            <MaterialIcons name="delete-outline" size={14} color={C.error} />
            <Text style={styles.clearChipText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 112 }}
      >
        <CartSavingsBanner
          totalSavings={totalSavings}
          savingsTargetLabel={savingsTargetLabel}
          savingsBreakdownParts={savingsBreakdownParts}
        />

        <CartItemCard
          orderType={orderType}
          restaurant={restaurant}
          vendor={vendor}
          items={activeCart}
          getEffectivePrice={getEffectivePrice}
          onIncrement={addOne}
          onDecrement={removeOne}
          onAddMore={() => navigation.goBack()}
          orderNotes={orderNotes}
          onChangeOrderNotes={setOrderNotes}
          onAddCookingChip={handleAddCookingChip}
        />

        <CartSuggestionsShelf
          suggestions={filteredSuggestions}
          loading={suggestionLoading}
          savingsTargetLabel={savingsTargetLabel}
          orderType={orderType}
          restaurantName={restaurant?.name}
          onAddSuggestion={handleAddSuggestion}
        />

        <CartCouponsCard
          appliedCoupon={appliedCoupon}
          couponCode={couponCode}
          onChangeCouponCode={(t) => {
            setCouponCode(t);
            setCouponError('');
          }}
          couponLoading={couponLoading}
          couponError={couponError}
          availableCoupons={availableCoupons}
          onApplyCoupon={handleApplyCoupon}
          onSelectCoupon={handleSelectCoupon}
          onRemoveCoupon={handleRemoveCoupon}
        />

        {/* ── Zaika Coins Redemption Card (Warm Gold Tint) ── */}
        {zaikaCoins > 0 && (
          <View style={[styles.coinsCard, useZaikaCoins && styles.coinsCardActive]}>
            <View style={styles.coinsIconWrap}>
              <MaterialIcons name="stars" size={22} color={C.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.coinsTitleRow}>
                <Text style={styles.coinsTitle}>Zaika Coins</Text>
                <View style={styles.coinsBalancePill}>
                  <Text style={styles.coinsBalanceText}>{zaikaCoins} pts</Text>
                </View>
              </View>
              <Text style={styles.coinsSub}>
                {zaikaCoins >= 10
                  ? useZaikaCoins
                    ? '10 coins applied — Delivery Fee is FREE!'
                    : 'Redeem 10 coins to waive delivery fee'
                  : `Earn ${10 - zaikaCoins} more coin${10 - zaikaCoins === 1 ? '' : 's'} to unlock free delivery`}
              </Text>
            </View>
            {zaikaCoins >= 10 ? (
              <TouchableOpacity
                onPress={() => setUseZaikaCoins(!useZaikaCoins)}
                style={[styles.toggleTrack, useZaikaCoins && styles.toggleTrackOn]}
                activeOpacity={0.85}
              >
                <View style={[styles.toggleThumb, useZaikaCoins && styles.toggleThumbOn]} />
              </TouchableOpacity>
            ) : (
              <View style={styles.coinsLockedBadge}>
                <Text style={styles.coinsLockedText}>10 min</Text>
              </View>
            )}
          </View>
        )}

        {/* ── Delivery Instructions 2x2 Grid ── */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Delivery instructions</Text>
          <Text style={styles.cardSubNotice}>Let your delivery partner know your preference</Text>
          <View style={styles.instructionsGrid}>
            {DELIVERY_INSTRUCTION_OPTIONS.map((opt) => {
              const active = selectedInstructions.includes(opt.label);
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.instructionCard, active && styles.instructionCardActive]}
                  onPress={() => toggleInstruction(opt.label)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.instructionIconCircle, active && styles.instructionIconCircleActive]}>
                    <MaterialIcons
                      name={opt.icon}
                      size={17}
                      color={active ? C.primaryDeep : C.textSec}
                    />
                  </View>
                  <Text style={[styles.instructionLabel, active && styles.instructionLabelActive]}>
                    {opt.label}
                  </Text>
                  {active && (
                    <View style={styles.instructionCheck}>
                      <MaterialIcons name="check" size={10} color="#FFFFFF" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ── Tip Delivery Partner ── */}
        <View style={styles.card}>
          <View style={styles.tipHeaderRow}>
            <View>
              <Text style={styles.cardSectionTitle}>Say thanks with a tip</Text>
              <Text style={styles.cardSubNoticeNoMargin}>100% goes straight to your delivery partner</Text>
            </View>
            {selectedTip > 0 && (
              <TouchableOpacity onPress={() => setSelectedTip(0)} style={styles.clearTipBtn}>
                <Text style={styles.clearTipText}>Remove</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.tipRow}>
            {[10, 20, 30, 50].map((amount) => {
              const active = selectedTip === amount;
              return (
                <TouchableOpacity
                  key={amount}
                  style={[styles.tipChip, active && styles.tipChipActive]}
                  onPress={() => setSelectedTip(active ? 0 : amount)}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.tipText, active && styles.tipTextActive]}>₹{amount}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ── Delivery Details Card ── */}
        <View style={styles.card}>
          <View style={styles.addressHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.sectionIconTile, { backgroundColor: C.primarySoft }]}>
                <MaterialIcons name="place" size={16} color={C.primary} />
              </View>
              <Text style={styles.cardSectionTitle}>Deliver to</Text>
            </View>
            <View style={styles.homePill}>
              <MaterialIcons name="home" size={12} color={C.primaryDeep} />
              <Text style={styles.homePillText}>Address</Text>
            </View>
          </View>

          <View style={styles.inputContainer}>
            <MaterialIcons name="person-outline" size={18} color={C.textMuted} />
            <TextInput
              style={styles.input}
              placeholder="Your Full Name"
              placeholderTextColor={C.textMuted}
              value={customerInfo.name}
              onChangeText={(text) => setCustomerInfo({ ...customerInfo, name: text })}
            />
          </View>

          <View style={styles.inputContainer}>
            <MaterialIcons name="phone" size={18} color={C.textMuted} />
            <TextInput
              style={styles.input}
              placeholder="10-digit Phone Number"
              placeholderTextColor={C.textMuted}
              value={customerInfo.phone}
              onChangeText={(text) => setCustomerInfo({ ...customerInfo, phone: text })}
              keyboardType="phone-pad"
              maxLength={10}
            />
          </View>

          <View style={[styles.inputContainer, { alignItems: 'flex-start', marginBottom: 0 }]}>
            <MaterialIcons name="location-on" size={18} color={C.textMuted} style={{ marginTop: 12 }} />
            <TextInput
              style={[styles.input, { minHeight: 64, textAlignVertical: 'top', paddingTop: 11 }]}
              placeholder="House/Flat number, landmark, area"
              placeholderTextColor={C.textMuted}
              value={customerInfo.address}
              onChangeText={(text) => setCustomerInfo({ ...customerInfo, address: text })}
              multiline
            />
          </View>
        </View>

        <CartBillSummary
          onLayout={(e) => {
            billSectionYRef.current = e.nativeEvent.layout.y;
          }}
          subtotal={subtotal}
          deliveryFee={deliveryFee}
          customerDeliveryFee={appConfig.customerDeliveryFee}
          freeDeliverySaving={freeDeliverySaving}
          isRainModeActive={appConfig.isRainModeActive}
          surgeFee={surgeFee}
          appliedCoupon={appliedCoupon}
          couponDiscount={couponDiscount}
          useZaikaCoins={useZaikaCoins}
          zaikaCoins={zaikaCoins}
          selectedTip={selectedTip}
          grandTotal={grandTotal}
          totalSavings={totalSavings}
          restaurantMinOrder={restaurant?.minOrder}
          isMinimumOrderMet={minimumOrderMet}
          shortfallAmount={shortfallAmount}
        />

        {/* ── Cancellation Policy Note ── */}
        <View style={styles.cancellationCard}>
          <MaterialIcons name="shield" size={16} color={C.textMuted} />
          <Text style={styles.cancellationText}>
            Please review your order and delivery address carefully. Orders cannot be cancelled once preparation starts.
          </Text>
        </View>
      </ScrollView>

      <CartStickyFooter
        bottomInset={insets.bottom}
        grandTotal={grandTotal}
        totalSavings={totalSavings}
        loading={loading}
        isMinimumOrderMet={minimumOrderMet}
        shortfallAmount={shortfallAmount}
        onViewBill={handleScrollToBill}
        onCheckout={handlePlaceOrder}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.canvas,
  },

  // Error card
  errorCardWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorCard: {
    width: '100%',
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.cardBorder,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  errorIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: C.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: C.text,
  },
  errorSubtitle: {
    fontSize: 13,
    color: C.textSec,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 20,
  },
  errorBtn: {
    width: '100%',
    paddingVertical: 13,
    backgroundColor: C.primary,
    borderRadius: 14,
    alignItems: 'center',
  },
  errorBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  errorBtnGhost: {
    width: '100%',
    paddingVertical: 12,
    backgroundColor: C.errorSoft,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  errorBtnGhostText: {
    color: C.error,
    fontSize: 13.5,
    fontWeight: '700',
  },

  // Top Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.canvas,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: C.text,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  itemCountPill: {
    backgroundColor: C.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 10,
  },
  itemCountPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: C.primaryDeep,
  },
  headerSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  headerSubtitle: {
    fontSize: 11.5,
    color: C.textSec,
    flexShrink: 1,
  },
  headerSubtitleStrong: {
    fontWeight: '700',
    color: C.text,
  },
  clearChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.errorSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  clearChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.error,
  },

  // Shared Cards
  card: {
    backgroundColor: C.card,
    marginHorizontal: 14,
    marginTop: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.cardBorder,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: C.text,
    letterSpacing: -0.2,
  },
  cardSubNotice: {
    fontSize: 11.5,
    color: C.textSec,
    marginTop: 2,
    marginBottom: 12,
  },
  cardSubNoticeNoMargin: {
    fontSize: 11.5,
    color: C.textSec,
    marginTop: 1,
  },
  sectionIconTile: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Zaika Coins card
  coinsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.goldSoft,
    marginHorizontal: 14,
    marginTop: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.goldBorder,
    gap: 12,
  },
  coinsCardActive: {
    backgroundColor: '#FFFBEB',
    borderColor: C.gold,
  },
  coinsIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.goldBorder,
  },
  coinsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coinsTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#92400E',
  },
  coinsBalancePill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 8,
  },
  coinsBalanceText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#B45309',
  },
  coinsSub: {
    fontSize: 11.5,
    color: '#A16207',
    marginTop: 2,
    fontWeight: '500',
  },
  coinsLockedBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.goldBorder,
  },
  coinsLockedText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#B45309',
  },
  toggleTrack: {
    width: 44,
    height: 25,
    borderRadius: 13,
    backgroundColor: '#E5E7EB',
    padding: 2.5,
    justifyContent: 'center',
  },
  toggleTrackOn: {
    backgroundColor: C.gold,
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignSelf: 'flex-start',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleThumbOn: {
    alignSelf: 'flex-end',
  },

  // Delivery instructions
  instructionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  instructionCard: {
    width: (width - 70) / 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 11,
    position: 'relative',
  },
  instructionCardActive: {
    backgroundColor: C.primarySoft,
    borderColor: C.primary,
  },
  instructionIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  instructionIconCircleActive: {
    backgroundColor: '#FFFFFF',
  },
  instructionLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.textSec,
    flex: 1,
  },
  instructionLabelActive: {
    color: C.primaryDeep,
    fontWeight: '800',
  },
  instructionCheck: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: C.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Tips
  tipHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  clearTipBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: C.errorSoft,
  },
  clearTipText: {
    fontSize: 11,
    fontWeight: '700',
    color: C.error,
  },
  tipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tipChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: 12,
  },
  tipChipActive: {
    backgroundColor: C.primarySoft,
    borderColor: C.primary,
  },
  tipText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.textSec,
  },
  tipTextActive: {
    color: C.primaryDeep,
    fontWeight: '900',
  },

  // Address
  addressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  homePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  homePillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: C.primaryDeep,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.canvas,
    borderRadius: 14,
    paddingHorizontal: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    color: C.text,
    paddingVertical: 11,
    fontWeight: '600',
  },

  // Cancellation note
  cancellationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginHorizontal: 14,
    marginTop: 12,
    padding: 13,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  cancellationText: {
    fontSize: 11.5,
    color: C.textMuted,
    flex: 1,
    lineHeight: 16.5,
  },
});

export default CartScreen;
