/**
 * RestaurantMenuScreen — Editorial Restaurant Menu Page (Light Theme)
 *
 * Zomato / Swiggy inspired ultra-clean light menu experience:
 *  • Pure light canvas #F6F7F9 & crisp #FFFFFF restaurant hero card
 *    (optional cover image banner, #0C831F rating pill, delivery time/distance & offer chips)
 *  • Sticky search bar + Veg / Egg / Non-Veg / Top Picks / Category filter chips
 *  • Grouped white dish cards with subtle hairlines, VegMarker, bestseller pill,
 *    description toggle, Customisable tag & 120x108 rounded expo-image with overlapping ADD/stepper
 *  • Light-theme Addon Customization bottom sheet modal (expo-image thumb, selection pills, orange CTA)
 *  • Floating bottom View Cart capsule in vibrant saffron-orange gradient
 *  • Preserves 100% menu fetch, AsyncStorage cart persistence, DeviceEventEmitter,
 *    addon logic, bookmark/share, offers modal, info modal & DeliveryInfo navigation params
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  StatusBar,
  ActivityIndicator,
  ScrollView,
  Modal,
  Pressable,
  TextInput,
  Share,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiService } from '../../services/apiService';
import { theme } from '../../utils/theme';
import { getMenuItemImageUrl, getRestaurantImageUrl } from '../../utils/imageUtils';
import VegMarker from '../../components/menu/VegMarker';
import RestaurantHeroCard from '../../components/menu/RestaurantHeroCard';
import MenuDishCard from '../../components/menu/MenuDishCard';
import CustomizationSheet from '../../components/menu/CustomizationSheet';
import MenuFloatingCartBar from '../../components/menu/MenuFloatingCartBar';

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  card: '#FFFFFF',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  hairline: '#F1F3F6',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
  primaryBorder: '#FFD7B5',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  emeraldSoft: theme?.colors?.martPrimaryLight || '#ECFBF4',
  veg: theme?.colors?.veg || '#0F8A3C',
  nonVeg: theme?.colors?.nonVeg || '#E43B4F',
  gold: theme?.colors?.gold || '#D97706',
  goldSoft: theme?.colors?.goldLight || '#FFF8E6',
};

const RestaurantMenuScreen = ({ route, navigation }) => {
  const insets = useSafeAreaInsets();
  const { restaurant, restaurantId, restaurantName } = route.params || {};

  const [restaurantData, setRestaurantData] = useState(restaurant || null);
  const [menuItems, setMenuItems] = useState([]);
  const [cart, setCart] = useState([]);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all', 'veg', 'egg', 'nonveg', 'bestseller'
  const [activeCategoryPill, setActiveCategoryPill] = useState('all');
  const [collapsedCategories, setCollapsedCategories] = useState(new Set());
  const [favourites, setFavourites] = useState(new Set());
  const [expandedDescriptions, setExpandedDescriptions] = useState(new Set());

  // Customisation Bottom Sheet state
  const [customiseModalVisible, setCustomiseModalVisible] = useState(false);
  const [activeCustomiseItem, setActiveCustomiseItem] = useState(null);
  const [customiseQty, setCustomiseQty] = useState(1);
  const [selectedAddonIds, setSelectedAddonIds] = useState(new Set());
  const [showMoreAddons, setShowMoreAddons] = useState(false);

  // Floating Category Jump Sheet, Restaurant Info & Offers Modals
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [infoModalVisible, setInfoModalVisible] = useState(false);
  const [offersModalVisible, setOffersModalVisible] = useState(false);

  const [appConfig, setAppConfig] = useState({ customerDeliveryFee: 0, freeDeliveryThreshold: 49 });

  const scrollRef = useRef(null);
  const sectionOffsetsRef = useRef({});

  // ── Load Menu, Cart, Offers & Config ──────────────────────────────────────
  useEffect(() => {
    loadMenu();
    loadCart();
    loadOffers();
    fetchConfig();
  }, []);

  const loadMenu = async () => {
    try {
      setLoading(true);
      const rId = restaurant?.id || restaurant?._id || restaurantId;
      if (!rId) {
        Alert.alert('Error', 'Restaurant ID missing');
        setLoading(false);
        return;
      }
      const res = await apiService.getRestaurantMenu(rId);
      if (res.data?.success) {
        if (!restaurantData && res.data.data.restaurant) {
          setRestaurantData(res.data.data.restaurant);
        }
        const items = (res.data.data.menu || []).map((item, idx) => ({
          id: item._id || item.id || `tmp_${idx}`,
          name: item.name,
          description: item.description || '',
          price: item.price || 0,
          originalPrice: item.originalPrice || null,
          category: item.category || 'Special Menu',
          image: getMenuItemImageUrl(item.image),
          isVeg: item.isVeg !== undefined ? item.isVeg : true,
          isEgg: item.name?.toLowerCase().includes('egg'),
          isSpicy:
            item.name?.toLowerCase().includes('chilli') ||
            item.name?.toLowerCase().includes('spicy'),
          isAvailable: item.isAvailable !== false,
          isBestseller: idx < 2 || item.price > 60,
          addons: Array.isArray(item.addons) ? item.addons : [],
        }));
        setMenuItems(items);
      } else {
        setMenuItems([]);
      }
    } catch {
      setMenuItems([]);
    } finally {
      setLoading(false);
    }
  };

  const loadCart = async () => {
    try {
      const rId = restaurant?.id || restaurant?._id || restaurantId;
      const saved = await AsyncStorage.getItem(`cart_${rId}`);
      if (saved) setCart(JSON.parse(saved));
    } catch { }
  };

  const saveCart = async (newCart) => {
    try {
      const rId = restaurant?.id || restaurant?._id || restaurantId;
      await AsyncStorage.setItem(`cart_${rId}`, JSON.stringify(newCart));
      DeviceEventEmitter.emit('updateCart', { id: rId, cart: newCart });
    } catch { }
  };

  const loadOffers = async () => {
    try {
      const rId = restaurant?.id || restaurant?._id || restaurantId;
      if (!rId) return;
      const res = await apiService.getRestaurantOffers(rId);
      if (res.data?.success) {
        const rawOffers = res.data.offers || res.data.data?.offers || [];
        const rawCoupons = res.data.coupons || res.data.data?.coupons || [];
        const combined = [
          ...rawOffers,
          ...rawCoupons.map((c) => ({
            _id: c._id,
            title:
              c.description || (c.type === 'flat' ? `Flat ₹${c.discount} OFF` : `${c.discount}% OFF`),
            code: c.code,
            description: c.minOrder ? `On orders above ₹${c.minOrder}` : 'No minimum order',
            type: c.type,
            value: c.discount,
          })),
        ];
        setOffers(combined);
      }
    } catch { }
  };

  const fetchConfig = async () => {
    try {
      const res = await apiService.getConfig();
      if (res.data?.success) {
        setAppConfig({
          customerDeliveryFee: res.data.data.customerDeliveryFee ?? 0,
          freeDeliveryThreshold: res.data.data.freeDeliveryThreshold ?? 49,
        });
      }
    } catch { }
  };

  // ── Cart Quantity Helpers ─────────────────────────────────────────────────
  const getItemQty = (itemId) =>
    cart.filter((c) => c.id === itemId).reduce((sum, c) => sum + c.quantity, 0);

  const totalItems = cart.reduce((t, i) => t + i.quantity, 0);
  const totalAmount = cart.reduce((t, i) => t + i.price * i.quantity, 0);

  // ── Dynamic Real Accompaniments from This Restaurant ──────────────────────
  const allAvailableAddons = useMemo(() => {
    if (!activeCustomiseItem) return [];

    if (Array.isArray(activeCustomiseItem.addons) && activeCustomiseItem.addons.length > 0) {
      return activeCustomiseItem.addons.map((a) => ({
        id: a.id || a._id || a.name,
        name: a.name,
        price: Number(a.price || 0),
        isVeg: a.isVeg !== undefined ? a.isVeg : activeCustomiseItem.isVeg,
        image: a.image ? getMenuItemImageUrl(a.image) : activeCustomiseItem.image,
        isOutOfStock: a.isAvailable === false,
      }));
    }

    const otherItems = menuItems.filter((m) => m.id !== activeCustomiseItem.id);
    const categoryPriority = [
      'Beverages',
      'Drinks',
      'Desserts',
      'Sweets',
      'Starters',
      'Sides',
      'Breads',
    ];
    const sorted = [...otherItems].sort((a, b) => {
      const aPrio = categoryPriority.indexOf(a.category);
      const bPrio = categoryPriority.indexOf(b.category);
      if (aPrio !== -1 && bPrio === -1) return -1;
      if (bPrio !== -1 && aPrio === -1) return 1;
      return a.price - b.price;
    });

    return sorted.map((it) => ({
      id: it.id,
      name: it.name,
      price: it.price,
      isVeg: it.isVeg,
      image: it.image,
      isOutOfStock: !it.isAvailable,
      originalItem: it,
    }));
  }, [activeCustomiseItem, menuItems]);

  const currentAddonList = useMemo(() => {
    if (showMoreAddons) return allAvailableAddons;
    return allAvailableAddons.slice(0, 4);
  }, [allAvailableAddons, showMoreAddons]);

  const remainingAddonCount = Math.max(0, allAvailableAddons.length - 4);

  const currentAddonsTotalPrice = useMemo(() => {
    if (!activeCustomiseItem) return 0;
    return currentAddonList
      .filter((a) => selectedAddonIds.has(a.id || a._id || a.name))
      .reduce((sum, a) => sum + (a.price || 0), 0);
  }, [currentAddonList, selectedAddonIds, activeCustomiseItem]);

  const rName = restaurantData?.name || restaurantName || 'Restaurant';
  const rRating = Number(restaurantData?.rating || 5.0).toFixed(1);
  const rRatingsCount =
    restaurantData?.totalRatings > 0 ? `${restaurantData.totalRatings}+` : 'Verified';
  const rDistance =
    restaurantData?.distanceKm !== undefined && restaurantData?.distanceKm !== null
      ? `${Number(restaurantData.distanceKm).toFixed(2)} km`
      : restaurantData?.distance
        ? `${restaurantData.distance}`
        : '1.00 km';
  const rAddress =
    typeof restaurantData?.address === 'string' &&
    !/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(restaurantData.address.trim())
      ? restaurantData.address
      : 'Local Market';
  const rDeliveryTime =
    restaurantData?.estimatedDeliveryTime || restaurantData?.deliveryTime || '25–35 mins';
  const heroBannerUrl =
    restaurantData?.image || restaurantData?.coverImage
      ? getRestaurantImageUrl(restaurantData.coverImage || restaurantData.image)
      : null;

  const addonsSectionTitle = useMemo(() => {
    if (!activeCustomiseItem) return 'Frequently Ordered Together';
    if (Array.isArray(activeCustomiseItem.addons) && activeCustomiseItem.addons.length > 0) {
      return `Customise ${activeCustomiseItem.name}`;
    }
    return 'Frequently Ordered Together';
  }, [activeCustomiseItem]);

  const addonsSectionSub = useMemo(() => {
    if (!activeCustomiseItem) return 'Select up to 3 options';
    if (Array.isArray(activeCustomiseItem.addons) && activeCustomiseItem.addons.length > 0) {
      return 'Select your preferred add-ons (up to 3)';
    }
    return `Pair with sides & drinks from ${rName} (up to 3)`;
  }, [activeCustomiseItem, rName]);

  // ── Customisation Modal Handlers ──────────────────────────────────────────
  const handleOpenCustomise = (item) => {
    setActiveCustomiseItem(item);
    setCustomiseQty(1);
    setSelectedAddonIds(new Set());
    setShowMoreAddons(false);
    setCustomiseModalVisible(true);
  };

  const handleToggleAddon = (addonId) => {
    setSelectedAddonIds((prev) => {
      const next = new Set(prev);
      if (next.has(addonId)) {
        next.delete(addonId);
      } else {
        if (next.size >= 3) {
          Alert.alert('Limit Reached', 'You can select up to 3 options.');
          return prev;
        }
        next.add(addonId);
      }
      return next;
    });
  };

  const handleConfirmCustomise = () => {
    if (!activeCustomiseItem) return;

    const chosenAddons = currentAddonList.filter((a) =>
      selectedAddonIds.has(a.id || a._id || a.name)
    );
    const addonsTotal = chosenAddons.reduce((sum, a) => sum + (a.price || 0), 0);
    const unitPrice = activeCustomiseItem.price + addonsTotal;

    const addonKey = chosenAddons
      .map((a) => a.name)
      .sort()
      .join('|');
    const cartItemId = `${activeCustomiseItem.id}_${addonKey || 'plain'}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.cartItemId === cartItemId);
      const newCart = existing
        ? prev.map((c) =>
            c.cartItemId === cartItemId ? { ...c, quantity: c.quantity + customiseQty } : c
          )
        : [
            ...prev,
            {
              ...activeCustomiseItem,
              cartItemId,
              quantity: customiseQty,
              price: unitPrice,
              basePrice: activeCustomiseItem.price,
              chosenAddons,
              restaurantId: restaurant?.id || restaurant?._id || restaurantId,
              restaurantName: restaurant?.name || restaurantName,
            },
          ];

      saveCart(newCart);
      return newCart;
    });

    setCustomiseModalVisible(false);
  };

  const handleAdjustQuantity = (item, delta) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex((c) => c.id === item.id);
      if (existingIndex === -1 && delta > 0) {
        handleOpenCustomise(item);
        return prev;
      }
      if (existingIndex !== -1) {
        const existing = prev[existingIndex];
        const newQty = existing.quantity + delta;
        let newCart;
        if (newQty <= 0) {
          newCart = prev.filter((_, i) => i !== existingIndex);
        } else {
          newCart = prev.map((c, i) => (i === existingIndex ? { ...c, quantity: newQty } : c));
        }
        saveCart(newCart);
        return newCart;
      }
      return prev;
    });
  };

  const handleToggleFavDish = (dishId) => {
    setFavourites((prev) => {
      const next = new Set(prev);
      if (next.has(dishId)) next.delete(dishId);
      else next.add(dishId);
      return next;
    });
  };

  const handleToggleDescription = (dishId) => {
    setExpandedDescriptions((prev) => {
      const next = new Set(prev);
      if (next.has(dishId)) next.delete(dishId);
      else next.add(dishId);
      return next;
    });
  };

  const handleShareDish = async (dish) => {
    try {
      await Share.share({
        message: `Order "${dish.name}" from ${rName} on Gaon Zaika!`,
      });
    } catch { }
  };

  const handleViewCart = () => {
    const r = restaurantData || { id: restaurantId, name: restaurantName };
    navigation.navigate('DeliveryInfo', { restaurant: r, cart });
  };

  const jumpToCategory = (title) => {
    setActiveCategoryPill(title);
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      next.delete(title);
      return next;
    });
    const y = sectionOffsetsRef.current[title];
    if (y !== undefined && scrollRef.current) {
      scrollRef.current.scrollTo({ y: Math.max(0, y - 10), animated: true });
    }
  };

  // ── Filter Menu Items & Grouping ──────────────────────────────────────────
  const allCategories = useMemo(() => {
    const set = new Set();
    menuItems.forEach((i) => set.add(i.category || 'Menu'));
    return Array.from(set);
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    let list = [...menuItems];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (i) =>
          i.name?.toLowerCase().includes(q) ||
          i.category?.toLowerCase().includes(q) ||
          i.description?.toLowerCase().includes(q)
      );
    }
    if (activeFilter === 'veg') list = list.filter((i) => i.isVeg);
    if (activeFilter === 'nonveg') list = list.filter((i) => !i.isVeg);
    if (activeFilter === 'egg') list = list.filter((i) => i.isEgg);
    if (activeFilter === 'bestseller') list = list.filter((i) => i.isBestseller);
    return list;
  }, [menuItems, searchQuery, activeFilter]);

  const groupedSections = useMemo(() => {
    const grouped = {};
    filteredItems.forEach((item) => {
      const cat = item.category || 'Menu';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(item);
    });
    return Object.keys(grouped).map((title) => ({
      title,
      data: grouped[title],
    }));
  }, [filteredItems]);

  // ── Loading State ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={ss.centerContainer} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={C.canvas} />
        <ActivityIndicator size="large" color={C.primary} />
        <Text style={ss.loadingText}>Loading {rName}'s menu...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={ss.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* ── Sticky Search Header Bar ── */}
      <View style={ss.topBar}>
        <TouchableOpacity
          style={ss.topBarIconBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <MaterialIcons name="arrow-back" size={21} color={C.text} />
        </TouchableOpacity>

        <View style={ss.searchPill}>
          <MaterialIcons name="search" size={19} color={C.textMuted} />
          <TextInput
            style={ss.searchInput}
            placeholder={`Search in ${rName.length > 18 ? rName.substring(0, 16) + '...' : rName}`}
            placeholderTextColor={C.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons name="close" size={17} color={C.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={ss.topBarIconBtn}
          onPress={() =>
            Alert.alert('Group Order', 'Invite friends to add dishes together to this order! Link copied.')
          }
          activeOpacity={0.8}
        >
          <MaterialIcons name="group-add" size={20} color={C.text} />
        </TouchableOpacity>

        <TouchableOpacity
          style={ss.topBarIconBtn}
          onPress={() => setInfoModalVisible(true)}
          activeOpacity={0.8}
        >
          <MaterialIcons name="more-vert" size={20} color={C.text} />
        </TouchableOpacity>
      </View>

      {/* ── Scrollable Editorial Menu ── */}
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[1]}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 12) + (totalItems > 0 ? 136 : 92),
        }}
      >
        {/* ── Child 0: Pure White Restaurant Hero Card ── */}
        <RestaurantHeroCard
          name={rName}
          heroBannerUrl={heroBannerUrl}
          rating={rRating}
          ratingsCount={rRatingsCount}
          deliveryTime={rDeliveryTime}
          distance={rDistance}
          address={rAddress}
          isPureVeg={restaurantData?.isPureVeg}
          offers={offers}
          freeDeliveryThreshold={appConfig.freeDeliveryThreshold}
          onPressInfo={() => setInfoModalVisible(true)}
          onPressSchedule={() =>
            Alert.alert('Schedule for Later', 'You can pre-order for any time today!')
          }
          onPressOffers={() => setOffersModalVisible(true)}
        />

        {/* ── Child 1: Sticky Filter & Category Chips Strip ── */}
        <View style={ss.stickyFilterWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={ss.filterStripContent}
          >
            <TouchableOpacity
              style={[ss.filterChip, activeFilter !== 'all' && ss.filterChipActive]}
              onPress={() => setActiveFilter('all')}
              activeOpacity={0.85}
            >
              <MaterialIcons
                name="tune"
                size={14}
                color={activeFilter !== 'all' ? C.primaryDeep : C.textSec}
              />
              <Text style={[ss.filterChipText, activeFilter !== 'all' && ss.filterChipTextActive]}>
                All
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[ss.filterChip, activeFilter === 'veg' && ss.filterChipActiveVeg]}
              onPress={() => setActiveFilter((f) => (f === 'veg' ? 'all' : 'veg'))}
              activeOpacity={0.85}
            >
              <VegMarker isVeg={true} size={12.5} />
              <Text style={[ss.filterChipText, activeFilter === 'veg' && ss.filterChipTextVeg]}>
                Veg
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[ss.filterChip, activeFilter === 'egg' && ss.filterChipActiveEgg]}
              onPress={() => setActiveFilter((f) => (f === 'egg' ? 'all' : 'egg'))}
              activeOpacity={0.85}
            >
              <Text style={[ss.filterChipText, activeFilter === 'egg' && ss.filterChipTextEgg]}>
                Egg
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[ss.filterChip, activeFilter === 'nonveg' && ss.filterChipActiveNonveg]}
              onPress={() => setActiveFilter((f) => (f === 'nonveg' ? 'all' : 'nonveg'))}
              activeOpacity={0.85}
            >
              <VegMarker isVeg={false} size={12.5} />
              <Text
                style={[ss.filterChipText, activeFilter === 'nonveg' && ss.filterChipTextNonveg]}
              >
                Non-veg
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[ss.filterChip, activeFilter === 'bestseller' && ss.filterChipActive]}
              onPress={() => setActiveFilter((f) => (f === 'bestseller' ? 'all' : 'bestseller'))}
              activeOpacity={0.85}
            >
              <MaterialIcons
                name="local-fire-department"
                size={14}
                color={activeFilter === 'bestseller' ? C.primaryDeep : C.gold}
              />
              <Text
                style={[ss.filterChipText, activeFilter === 'bestseller' && ss.filterChipTextActive]}
              >
                Bestseller
              </Text>
            </TouchableOpacity>

            {allCategories.length > 1 && <View style={ss.chipDivider} />}

            {allCategories.length > 1 &&
              allCategories.map((cat) => {
                const isCatActive = activeCategoryPill === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[ss.filterChip, isCatActive && ss.filterChipActive]}
                    onPress={() => jumpToCategory(cat)}
                    activeOpacity={0.85}
                  >
                    <Text style={[ss.filterChipText, isCatActive && ss.filterChipTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </ScrollView>
        </View>

        {/* ── Child 2+: Grouped Sections & Dish Cards ── */}
        {groupedSections.length === 0 ? (
          <View style={ss.emptyCardWrap}>
            <View style={ss.emptyStateCard}>
              <View style={ss.emptyIconCircle}>
                <MaterialIcons name="restaurant-menu" size={34} color={C.primary} />
              </View>
              <Text style={ss.emptyTitle}>No dishes found</Text>
              <Text style={ss.emptySub}>Try clearing your search or selecting another filter</Text>
              {(activeFilter !== 'all' || searchQuery.length > 0) && (
                <TouchableOpacity
                  style={ss.emptyResetBtn}
                  onPress={() => {
                    setActiveFilter('all');
                    setSearchQuery('');
                  }}
                >
                  <Text style={ss.emptyResetText}>Reset Filters</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          groupedSections.map((section, sIdx) => {
            const isCollapsed = collapsedCategories.has(section.title);
            return (
              <View
                key={section.title || sIdx}
                style={ss.sectionCard}
                onLayout={(e) => {
                  sectionOffsetsRef.current[section.title] = e.nativeEvent.layout.y;
                }}
              >
                {/* Collapsible Section Header */}
                <TouchableOpacity
                  style={ss.categoryHeader}
                  activeOpacity={0.8}
                  onPress={() => {
                    setCollapsedCategories((prev) => {
                      const next = new Set(prev);
                      if (next.has(section.title)) next.delete(section.title);
                      else next.add(section.title);
                      return next;
                    });
                  }}
                >
                  <View style={ss.catTitleRow}>
                    <Text style={ss.categoryTitle}>{section.title}</Text>
                    <View style={ss.catCountBadge}>
                      <Text style={ss.catCountText}>{section.data.length}</Text>
                    </View>
                  </View>
                  <MaterialIcons
                    name={isCollapsed ? 'keyboard-arrow-down' : 'keyboard-arrow-up'}
                    size={22}
                    color={C.textSec}
                  />
                </TouchableOpacity>

                {/* Dish Item Cards */}
                {!isCollapsed &&
                  section.data.map((dish, dIdx) => (
                    <MenuDishCard
                      key={dish.id}
                      dish={dish}
                      qty={getItemQty(dish.id)}
                      isFav={favourites.has(dish.id)}
                      isDescExpanded={expandedDescriptions.has(dish.id)}
                      isFirst={dIdx === 0}
                      onToggleDescription={handleToggleDescription}
                      onToggleFav={handleToggleFavDish}
                      onShare={handleShareDish}
                      onAdd={handleOpenCustomise}
                      onDecrement={(d) => handleAdjustQuantity(d, -1)}
                    />
                  ))}
              </View>
            );
          })
        )}
      </ScrollView>

      <MenuFloatingCartBar
        bottomInset={insets.bottom}
        totalItems={totalItems}
        totalAmount={totalAmount}
        freeDeliveryThreshold={appConfig.freeDeliveryThreshold}
        onOpenMenu={() => setCategoryModalVisible(true)}
        onViewCart={handleViewCart}
      />

      <CustomizationSheet
        visible={customiseModalVisible}
        bottomInset={insets.bottom}
        item={activeCustomiseItem}
        isFav={activeCustomiseItem ? favourites.has(activeCustomiseItem.id) : false}
        customiseQty={customiseQty}
        addonsSectionTitle={addonsSectionTitle}
        addonsSectionSub={addonsSectionSub}
        addonList={currentAddonList}
        selectedAddonIds={selectedAddonIds}
        showMoreAddons={showMoreAddons}
        remainingAddonCount={remainingAddonCount}
        addonsTotalPrice={currentAddonsTotalPrice}
        onClose={() => setCustomiseModalVisible(false)}
        onToggleFav={handleToggleFavDish}
        onShare={handleShareDish}
        onToggleAddon={handleToggleAddon}
        onShowMoreAddons={() => setShowMoreAddons(true)}
        onDecrementQty={() => setCustomiseQty((q) => Math.max(1, q - 1))}
        onIncrementQty={() => setCustomiseQty((q) => q + 1)}
        onConfirm={handleConfirmCustomise}
      />

      {/* ── Category Quick Jump Modal ── */}
      <Modal
        visible={categoryModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCategoryModalVisible(false)}
      >
        <Pressable style={ss.menuJumpBackdrop} onPress={() => setCategoryModalVisible(false)}>
          <View style={ss.menuJumpBox}>
            <View style={ss.menuJumpHeader}>
              <Text style={ss.menuJumpTitle}>{rName}'s Menu</Text>
              <TouchableOpacity
                style={ss.modalCloseSmall}
                onPress={() => setCategoryModalVisible(false)}
              >
                <MaterialIcons name="close" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {groupedSections.map((sec) => (
                <TouchableOpacity
                  key={sec.title}
                  style={ss.menuJumpItem}
                  onPress={() => {
                    setCategoryModalVisible(false);
                    jumpToCategory(sec.title);
                  }}
                >
                  <Text style={ss.menuJumpItemTitle}>{sec.title}</Text>
                  <Text style={ss.menuJumpItemCount}>{sec.data.length}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      {/* ── Restaurant Info Modal ── */}
      <Modal
        visible={infoModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInfoModalVisible(false)}
      >
        <View style={ss.modalBackdrop}>
          <View
            style={[
              ss.infoModalBox,
              { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            <View style={ss.sheetHandle} />
            <View style={ss.infoModalHeader}>
              <Text style={ss.infoModalTitle}>{rName}</Text>
              <TouchableOpacity
                style={ss.modalCloseSmall}
                onPress={() => setInfoModalVisible(false)}
              >
                <MaterialIcons name="close" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>

            <View style={ss.infoRowCard}>
              <MaterialIcons name="location-on" size={18} color={C.primary} />
              <Text style={ss.infoRowText}>{rAddress}</Text>
            </View>
            <View style={ss.infoRowCard}>
              <MaterialIcons name="star" size={18} color={C.emerald} />
              <Text style={ss.infoRowText}>
                {rRating} rating ({rRatingsCount})
              </Text>
            </View>
            <View style={ss.infoRowCard}>
              <MaterialIcons name="schedule" size={18} color={C.primaryDeep} />
              <Text style={ss.infoRowText}>Estimated delivery: {rDeliveryTime}</Text>
            </View>
            <View style={ss.infoRowCard}>
              <MaterialIcons name="verified-user" size={18} color={C.emerald} />
              <Text style={ss.infoRowText}>
                {restaurantData?.isPureVeg ? '100% Pure Veg Kitchen' : 'Multi-Cuisine Kitchen'} •
                Prepared fresh & hygienic
              </Text>
            </View>

            <TouchableOpacity
              style={ss.infoModalCloseBtn}
              onPress={() => setInfoModalVisible(false)}
            >
              <Text style={ss.infoModalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Offers Modal ── */}
      <Modal
        visible={offersModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setOffersModalVisible(false)}
      >
        <View style={ss.modalBackdrop}>
          <View
            style={[
              ss.infoModalBox,
              { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            <View style={ss.sheetHandle} />
            <View style={ss.infoModalHeader}>
              <Text style={ss.infoModalTitle}>Available Offers</Text>
              <TouchableOpacity
                style={ss.modalCloseSmall}
                onPress={() => setOffersModalVisible(false)}
              >
                <MaterialIcons name="close" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {offers.length > 0 ? (
                offers.map((off) => (
                  <View key={off._id || off.code || off.title} style={ss.offerItemRow}>
                    <View style={ss.offerItemIcon}>
                      <MaterialIcons name="local-offer" size={16} color={C.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={ss.offerItemTitle}>{off.title}</Text>
                      {off.description && (
                        <Text style={ss.offerItemDesc}>{off.description}</Text>
                      )}
                      {off.code && (
                        <View style={ss.offerCodePill}>
                          <Text style={ss.offerCodeText}>CODE: {off.code}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                ))
              ) : (
                <View style={ss.noOffersWrap}>
                  <Text style={ss.noOffersText}>
                    Free delivery available on orders above ₹{appConfig.freeDeliveryThreshold || 49}!
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const ss = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: C.canvas,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.textSec,
  },

  // Top Header
  topBar: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
    gap: 7,
  },
  topBarIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.canvas,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.canvas,
    borderRadius: 18,
    paddingHorizontal: 12,
    height: 38,
    borderWidth: 1,
    borderColor: C.cardBorder,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: C.text,
    paddingVertical: 0,
    fontWeight: '500',
  },

  // Sticky Filter & Category Chips
  stickyFilterWrap: {
    backgroundColor: C.canvas,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EAEDF2',
  },
  filterStripContent: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.cardBorder,
    backgroundColor: '#FFFFFF',
  },
  filterChipActive: {
    borderColor: C.primary,
    backgroundColor: C.primarySoft,
  },
  filterChipActiveVeg: {
    borderColor: C.veg,
    backgroundColor: C.emeraldSoft,
  },
  filterChipActiveEgg: {
    borderColor: C.gold,
    backgroundColor: C.goldSoft,
  },
  filterChipActiveNonveg: {
    borderColor: C.nonVeg,
    backgroundColor: '#FEF2F2',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: C.textSec,
  },
  filterChipTextActive: {
    color: C.primaryDeep,
    fontWeight: '800',
  },
  filterChipTextVeg: {
    color: C.veg,
    fontWeight: '800',
  },
  filterChipTextEgg: {
    color: C.gold,
    fontWeight: '800',
  },
  filterChipTextNonveg: {
    color: C.nonVeg,
    fontWeight: '800',
  },
  chipDivider: {
    width: 1,
    height: 18,
    backgroundColor: '#D6DBE4',
    marginHorizontal: 2,
  },

  // Grouped Section Card
  sectionCard: {
    backgroundColor: C.card,
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.cardBorder,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: C.hairline,
  },
  catTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: C.text,
    letterSpacing: -0.2,
  },
  catCountBadge: {
    backgroundColor: C.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  catCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: C.primaryDeep,
  },

  // Shared modal backdrop & handle
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DDE2EA',
    alignSelf: 'center',
    marginBottom: 12,
  },

  // Category Jump Modal
  menuJumpBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  menuJumpBox: {
    width: '100%',
    maxHeight: '65%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
  },
  menuJumpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.hairline,
  },
  menuJumpTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: C.text,
  },
  modalCloseSmall: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuJumpItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.hairline,
  },
  menuJumpItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: C.text,
  },
  menuJumpItemCount: {
    fontSize: 11.5,
    fontWeight: '800',
    color: C.primaryDeep,
    backgroundColor: C.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    borderRadius: 10,
  },

  // Info & Offers Modals
  infoModalBox: {
    width: '100%',
    maxHeight: '75%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  infoModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  infoModalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: C.text,
  },
  infoRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.canvas,
    borderRadius: 14,
    padding: 12,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  infoRowText: {
    fontSize: 13,
    color: C.text,
    fontWeight: '600',
    flex: 1,
  },
  infoModalCloseBtn: {
    backgroundColor: C.primary,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  infoModalCloseText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  offerItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: C.primarySoft,
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.primaryBorder,
  },
  offerItemIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offerItemTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: C.text,
  },
  offerItemDesc: {
    fontSize: 12,
    color: C.textSec,
    marginTop: 2,
  },
  offerCodePill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 7,
    alignSelf: 'flex-start',
    marginTop: 7,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    borderStyle: 'dashed',
  },
  offerCodeText: {
    fontSize: 11,
    fontWeight: '900',
    color: C.primaryDeep,
  },
  noOffersWrap: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  noOffersText: {
    fontSize: 13.5,
    color: C.textSec,
    fontWeight: '600',
    textAlign: 'center',
  },

  // Empty State
  emptyCardWrap: {
    paddingHorizontal: 14,
    paddingTop: 18,
  },
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  emptyIconCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: C.text,
  },
  emptySub: {
    fontSize: 12.5,
    color: C.textSec,
    marginTop: 4,
    textAlign: 'center',
  },
  emptyResetBtn: {
    marginTop: 16,
    backgroundColor: C.primarySoft,
    borderWidth: 1,
    borderColor: C.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emptyResetText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: C.primaryDeep,
  },
});

export default RestaurantMenuScreen;
