/**
 * GaonMartComponent — Premium Quick-Commerce UI (Blinkit / Instamart Inspired)
 *
 * Features:
 *  • Fresh emerald-mint header strip with rotating search hints & live ETA promise
 *  • Shimmer skeleton loaders (moti/skeleton) & pull-to-refresh
 *  • Snap hero banner carousel with rich gradient fallback & pagination dots
 *  • Quick filter pills (All, Best Sellers, Deals, In Stock)
 *  • 4-column soft pastel category squircle grid with active emerald selection
 *  • Curated Best Sellers & Hot Deals shelves with live deal countdown badges
 *  • Quick-commerce product cards with discount ribbons, scarcity tags,
 *    unit pills, & morphing green ADD / stepper pills
 *  • Interactive Product Quick-View bottom sheet modal
 *  • Floating emerald cart capsule with free-delivery progress bar & savings callout
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Dimensions,
  DeviceEventEmitter,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Skeleton } from 'moti/skeleton';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../../utils/theme';
import { apiClient } from '../../services/apiService';
import { showToast } from '../../components/ToastProvider';
import MartProductCard, {
  getEffectivePrice,
  getDiscountPct,
  formatDealCountdown,
} from '../../components/mart/MartProductCard';
import MartQuickViewSheet from '../../components/mart/MartQuickViewSheet';
import MartFloatingCartCapsule from '../../components/mart/MartFloatingCartCapsule';

const MART_CART_STORAGE_KEY = 'mart_cart';

const { width } = Dimensions.get('window');

const MART_PRIMARY = theme.colors.martPrimary || '#0C831F';
const MART_LIGHT = theme.colors.martPrimaryLight || '#ECFBF4';
const MART_BG = theme.colors.martBg || '#F4F6F4';
const MART_BORDER = theme.colors.martBorder || '#E3ECE5';
const MART_PASTELS = theme.martPastels || [
  '#ECFDF3', '#FFF7E6', '#EEF4FF', '#FDF2F8',
  '#F3EFFE', '#ECFEFF', '#FEF2F2', '#F4FCE3',
];

const BANNER_WIDTH = width - 32;
const BANNER_GAP = 12;
const BANNER_SNAP = BANNER_WIDTH + BANNER_GAP;

const SEARCH_HINTS = [
  'Search "milk, curd & paneer"',
  'Search "fresh fruits & veggies"',
  'Search "atta, dal & rice"',
  'Search "chips, biscuits & tea"',
  'Search "cold drinks & juices"',
];

const QUICK_FILTERS = [
  { id: 'all', label: 'All', icon: 'apps' },
  { id: 'bestseller', label: 'Best Sellers', icon: 'local-fire-department' },
  { id: 'deals', label: 'Deals', icon: 'bolt' },
  { id: 'instock', label: 'In Stock', icon: 'check-circle-outline' },
];

const GaonMartComponent = ({ navigation, userLocation, freeDeliveryThreshold = 200 }) => {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [banners, setBanners] = useState([]);
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [quickFilter, setQuickFilter] = useState('all');
  const [selectedItem, setSelectedItem] = useState(null);
  const [hintIndex, setHintIndex] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());

  const bannerRef = useRef(null);
  const cartHydratedRef = useRef(false);

  // Hydrate persisted Gaon Mart cart from AsyncStorage
  useEffect(() => {
    let mounted = true;
    const hydrateCart = async () => {
      try {
        const stored = await AsyncStorage.getItem(MART_CART_STORAGE_KEY);
        if (stored && mounted) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) setCart(parsed);
        }
      } catch {}
      finally {
        cartHydratedRef.current = true;
      }
    };
    hydrateCart();
    return () => { mounted = false; };
  }, []);

  // Persist Gaon Mart cart whenever it changes (after initial hydration)
  useEffect(() => {
    if (!cartHydratedRef.current) return;
    if (cart.length === 0) {
      AsyncStorage.removeItem(MART_CART_STORAGE_KEY).catch(() => {});
    } else {
      AsyncStorage.setItem(MART_CART_STORAGE_KEY, JSON.stringify(cart)).catch(() => {});
    }
  }, [cart]);

  useEffect(() => {
    fetchData();
    const clearSub = DeviceEventEmitter.addListener('clearCart', (data) => {
      if (data?.orderType === 'grocery') {
        setCart([]);
        AsyncStorage.removeItem(MART_CART_STORAGE_KEY).catch(() => {});
      }
    });
    const updateSub = DeviceEventEmitter.addListener('updateGroceryCart', (updatedCart) => {
      if (Array.isArray(updatedCart)) {
        setCart(updatedCart);
      }
    });
    return () => {
      clearSub.remove();
      updateSub.remove();
    };
  }, []);

  // Rotate search placeholder copy for lively quick-commerce feel
  useEffect(() => {
    const t = setInterval(() => {
      setHintIndex((i) => (i + 1) % SEARCH_HINTS.length);
    }, 3200);
    return () => clearInterval(t);
  }, []);

  // Tick deal countdowns once per minute
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const fetchData = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const [catsRes, itemsRes, bannersRes] = await Promise.all([
        apiClient.get('/grocery/categories'),
        apiClient.get('/grocery/items'),
        apiClient.get('/banners', { params: { platform: 'grocery' } }).catch(() => ({ data: { success: false } })),
      ]);
      if (catsRes.data?.success) setCategories(catsRes.data.data || []);
      if (itemsRes.data?.success) setItems(itemsRes.data.data || []);
      if (bannersRes.data?.success) setBanners(bannersRes.data.data || []);
    } catch (error) {
      console.error('Error fetching mart data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = useCallback(() => fetchData(true), []);

  const bestSellers = useMemo(
    () => (items || []).filter((i) => i.isBestSeller && i.stock > 0),
    [items]
  );

  const hotDeals = useMemo(
    () =>
      (items || []).filter((i) => {
        const hasDiscount = getDiscountPct(i) > 0;
        const hasActiveDeal = Boolean(formatDealCountdown(i.dealEndTime, nowMs));
        return (hasDiscount || hasActiveDeal) && i.stock > 0;
      }),
    [items, nowMs]
  );

  const filteredItems = useMemo(() => {
    let res = items || [];
    if (selectedCategory) {
      res = res.filter(
        (i) => i?.category?._id === selectedCategory || i?.category === selectedCategory
      );
    }
    if (quickFilter === 'bestseller') {
      res = res.filter((i) => i.isBestSeller);
    } else if (quickFilter === 'deals') {
      res = res.filter(
        (i) => getDiscountPct(i) > 0 || Boolean(formatDealCountdown(i.dealEndTime, nowMs))
      );
    } else if (quickFilter === 'instock') {
      res = res.filter((i) => i.stock > 0);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      res = res.filter(
        (i) =>
          i?.name?.toLowerCase().includes(q) ||
          i?.description?.toLowerCase().includes(q) ||
          (typeof i?.category === 'object' && i?.category?.name?.toLowerCase().includes(q))
      );
    }
    return res;
  }, [items, selectedCategory, quickFilter, searchQuery, nowMs]);

  const addToCart = useCallback((item) => {
    if (!item || item.stock <= 0) return;
    setCart((prevCart) => {
      const existing = prevCart.find((i) => i._id === item._id);
      if (existing) {
        if (item.maxQuantityPerUser > 0 && existing.quantity >= item.maxQuantityPerUser) {
          showToast(
            `Max ${item.maxQuantityPerUser} unit(s) allowed for ${item.name}`,
            'warning'
          );
          return prevCart;
        }
        if (item.stock > 0 && existing.quantity >= item.stock) {
          showToast(`Only ${item.stock} left in stock`, 'warning');
          return prevCart;
        }
        return prevCart.map((i) =>
          i._id === item._id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prevCart, { ...item, quantity: 1 }];
    });
  }, []);

  const removeFromCart = useCallback((item) => {
    setCart((prevCart) => {
      const existing = prevCart.find((i) => i._id === item._id);
      if (!existing) return prevCart;
      if (existing.quantity === 1) {
        return prevCart.filter((i) => i._id !== item._id);
      }
      return prevCart.map((i) =>
        i._id === item._id ? { ...i, quantity: i.quantity - 1 } : i
      );
    });
  }, []);

  const getItemQty = (itemId) => cart.find((i) => i._id === itemId)?.quantity || 0;

  const cartSummary = useMemo(() => {
    let totalItems = 0;
    let totalPrice = 0;
    let totalMrp = 0;
    cart.forEach((b) => {
      const eff = getEffectivePrice(b);
      totalItems += b.quantity;
      totalPrice += eff * b.quantity;
      totalMrp += (b.price || eff) * b.quantity;
    });
    const savings = Math.max(0, totalMrp - totalPrice);
    const threshold = freeDeliveryThreshold > 0 ? freeDeliveryThreshold : 200;
    const amountNeeded = Math.max(0, threshold - totalPrice);
    const progress = Math.min(1, threshold > 0 ? totalPrice / threshold : 1);
    return { totalItems, totalPrice, savings, threshold, amountNeeded, progress };
  }, [cart, freeDeliveryThreshold]);

  // ── Unified Search & Express Promise Strip ────────────────────────────────
  const renderSearchHeader = () => (
    <LinearGradient
      colors={['#EAF9F0', '#F5FCF8', MART_BG]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.searchHeaderBg}
    >
      <View style={styles.promiseRow}>
        <View style={styles.etaPill}>
          <MaterialIcons name="bolt" size={14} color="#FFFFFF" />
          <Text style={styles.etaPillText}>15–30 mins</Text>
        </View>
        <Text style={styles.promiseText} numberOfLines={1}>
          Fresh groceries • Best village prices
        </Text>
        <View style={styles.countChip}>
          <Text style={styles.countChipText}>{items.length} items</Text>
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={19} color={MART_PRIMARY} />
        <TextInput
          placeholder={SEARCH_HINTS[hintIndex]}
          placeholderTextColor="#7A867E"
          style={styles.searchInput}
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
            <Ionicons name="close-circle" size={19} color="#94A39B" />
          </TouchableOpacity>
        ) : (
          <View style={styles.searchBadge}>
            <MaterialIcons name="eco" size={15} color={MART_PRIMARY} />
          </View>
        )}
      </View>

      {/* Quick filter pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickFilterScroll}
      >
        {QUICK_FILTERS.map((f) => {
          const active = quickFilter === f.id;
          return (
            <TouchableOpacity
              key={f.id}
              activeOpacity={0.85}
              onPress={() => setQuickFilter(active && f.id !== 'all' ? 'all' : f.id)}
              style={[styles.quickFilterChip, active && styles.quickFilterChipActive]}
            >
              <MaterialIcons
                name={f.icon}
                size={14}
                color={active ? '#FFFFFF' : MART_PRIMARY}
              />
              <Text style={[styles.quickFilterText, active && styles.quickFilterTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </LinearGradient>
  );

  // ── Hero Banner Carousel ──────────────────────────────────────────────────
  const renderBanners = () => {
    if (banners.length === 0) {
      return (
        <View style={styles.fallbackHeroWrap}>
          <LinearGradient
            colors={['#0A721B', '#0C831F', '#18A84B']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            {/* Decorative soft circles */}
            <View style={styles.heroGlowOne} />
            <View style={styles.heroGlowTwo} />

            <View style={styles.heroLeft}>
              <View style={styles.heroEyebrow}>
                <MaterialIcons name="bolt" size={12} color="#0A721B" />
                <Text style={styles.heroEyebrowText}>GAON MART EXPRESS</Text>
              </View>
              <Text style={styles.heroTitle}>Daily Essentials{'\n'}Delivered Fresh</Text>
              <Text style={styles.heroSub}>
                Free delivery above ₹{cartSummary.threshold}
              </Text>
              <View style={styles.trustRow}>
                {['Farm Fresh', 'Best Prices', 'COD'].map((t) => (
                  <View key={t} style={styles.trustChip}>
                    <Text style={styles.trustChipText}>{t}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.heroRight}>
              <View style={styles.heroIconCircle}>
                <Text style={{ fontSize: 42 }}>🧺</Text>
              </View>
            </View>
          </LinearGradient>
        </View>
      );
    }

    return (
      <View style={styles.bannerSection}>
        <ScrollView
          ref={bannerRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={BANNER_SNAP}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: 16, gap: BANNER_GAP }}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / BANNER_SNAP);
            if (idx >= 0 && idx < banners.length) setActiveBannerIdx(idx);
          }}
        >
          {banners.map((item) => (
            <TouchableOpacity
              key={item._id}
              activeOpacity={0.92}
              style={styles.bannerSlide}
              onPress={() => {
                if (item.linkTo === 'grocery_category' && item.linkId) {
                  setSelectedCategory(item.linkId);
                } else if (item.linkTo === 'grocery_item' && item.linkId) {
                  const found = items.find((it) => it._id === item.linkId);
                  if (found) setSelectedItem(found);
                }
              }}
            >
              <Image
                source={{ uri: item.imageUrl }}
                style={styles.bannerImage}
                contentFit="cover"
                transition={180}
                cachePolicy="memory-disk"
              />
            </TouchableOpacity>
          ))}
        </ScrollView>
        {banners.length > 1 && (
          <View style={styles.dotsRow}>
            {banners.map((_, i) => (
              <View
                key={i}
                style={[styles.dot, activeBannerIdx === i && styles.dotActive]}
              />
            ))}
          </View>
        )}
      </View>
    );
  };

  // ── 4-Column Pastel Category Grid ─────────────────────────────────────────
  const renderCategoryGrid = () => {
    if (categories.length === 0) return null;
    return (
      <View style={styles.categorySection}>
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={styles.sectionTitle}>Shop by Category</Text>
            <Text style={styles.sectionSub}>Pick what you need in a tap</Text>
          </View>
          {selectedCategory && (
            <TouchableOpacity
              onPress={() => setSelectedCategory(null)}
              style={styles.clearPill}
            >
              <Text style={styles.clearPillText}>Reset</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.categoryGrid}>
          {categories.map((cat, index) => {
            const isSelected = selectedCategory === cat._id;
            const pastel = MART_PASTELS[index % MART_PASTELS.length];
            return (
              <TouchableOpacity
                key={cat._id}
                style={styles.categoryTile}
                onPress={() => setSelectedCategory(isSelected ? null : cat._id)}
                activeOpacity={0.78}
              >
                <View
                  style={[
                    styles.categoryImageWell,
                    { backgroundColor: pastel },
                    isSelected && styles.categoryImageWellActive,
                  ]}
                >
                  {cat.image ? (
                    <Image
                      source={{ uri: cat.image }}
                      style={styles.categoryImage}
                      contentFit="cover"
                      transition={180}
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <MaterialIcons
                      name="local-grocery-store"
                      size={26}
                      color={MART_PRIMARY}
                    />
                  )}
                  {isSelected && (
                    <View style={styles.catCheckDot}>
                      <MaterialIcons name="check" size={11} color="#FFFFFF" />
                    </View>
                  )}
                </View>
                <Text
                  style={[
                    styles.categoryName,
                    isSelected && styles.categoryNameActive,
                  ]}
                  numberOfLines={2}
                >
                  {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  // ── Horizontal Shelves ────────────────────────────────────────────────────
  const renderCuratedShelf = (title, subtitle, data, onSeeAll, badgeColor) => {
    if (!data || data.length === 0) return null;
    return (
      <View style={styles.shelfContainer}>
        <View style={styles.shelfHeader}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {badgeColor ? (
                <View style={[styles.shelfDot, { backgroundColor: badgeColor }]} />
              ) : null}
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {title}
              </Text>
            </View>
            {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
          </View>
          {onSeeAll && (
            <TouchableOpacity style={styles.seeAllPill} onPress={onSeeAll} activeOpacity={0.8}>
              <Text style={styles.seeAllText}>See all</Text>
              <MaterialIcons name="chevron-right" size={16} color={MART_PRIMARY} />
            </TouchableOpacity>
          )}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.shelfScroll}
        >
          {data.slice(0, 10).map((item) => (
            <MartProductCard
              key={item._id}
              item={item}
              quantity={getItemQty(item._id)}
              nowMs={nowMs}
              isHorizontal
              onPress={setSelectedItem}
              onAdd={addToCart}
              onRemove={removeFromCart}
            />
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderCategoryShelves = () =>
    categories.map((cat) => {
      const catItems = items.filter(
        (i) => i?.category?._id === cat._id || i?.category === cat._id
      );
      if (catItems.length === 0) return null;
      return (
        <View key={cat._id}>
          {renderCuratedShelf(
            cat.name,
            `${catItems.length} item${catItems.length > 1 ? 's' : ''} available`,
            catItems,
            () => setSelectedCategory(cat._id)
          )}
        </View>
      );
    });

  // ── Shimmer Skeleton Loading ──────────────────────────────────────────────
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: MART_BG }}>
        <View style={styles.skeletonWrap}>
          <Skeleton colorMode="light" width="60%" height={20} radius={10} />
          <Skeleton colorMode="light" width="100%" height={48} radius={14} />
          <Skeleton colorMode="light" width="100%" height={140} radius={20} />
          <View style={styles.skeletonCatRow}>
            {[1, 2, 3, 4].map((k) => (
              <Skeleton key={k} colorMode="light" width={(width - 68) / 4} height={72} radius={18} />
            ))}
          </View>
          <View style={styles.skeletonCardRow}>
            {[1, 2].map((k) => (
              <Skeleton key={k} colorMode="light" width={(width - 44) / 2} height={210} radius={18} />
            ))}
          </View>
        </View>
      </View>
    );
  }

  const isFiltering =
    searchQuery.trim().length > 0 || selectedCategory !== null || quickFilter !== 'all';

  const activeCategoryObj = categories.find((c) => c._id === selectedCategory);

  return (
    <View style={{ flex: 1, backgroundColor: MART_BG }}>
      {renderSearchHeader()}

      {isFiltering ? (
        <FlatList
          data={filteredItems}
          renderItem={({ item }) => (
            <MartProductCard
              item={item}
              quantity={getItemQty(item._id)}
              nowMs={nowMs}
              isHorizontal={false}
              onPress={setSelectedItem}
              onAdd={addToCart}
              onRemove={removeFromCart}
            />
          )}
          keyExtractor={(item) => item._id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[MART_PRIMARY]}
              tintColor={MART_PRIMARY}
            />
          }
          ListHeaderComponent={() => (
            <View style={styles.filterHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle} numberOfLines={1}>
                  {activeCategoryObj?.name ||
                    (searchQuery.trim()
                      ? `Results for "${searchQuery.trim()}"`
                      : QUICK_FILTERS.find((f) => f.id === quickFilter)?.label || 'All Items')}
                </Text>
                <Text style={styles.sectionSub}>
                  {filteredItems.length} product{filteredItems.length !== 1 ? 's' : ''} found
                </Text>
              </View>
              <TouchableOpacity
                style={styles.clearPill}
                onPress={() => {
                  setSelectedCategory(null);
                  setSearchQuery('');
                  setQuickFilter('all');
                }}
              >
                <Text style={styles.clearPillText}>Clear all</Text>
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons name="search-off" size={40} color={MART_PRIMARY} />
              </View>
              <Text style={styles.emptyTitle}>No groceries found</Text>
              <Text style={styles.emptySub}>Try another keyword or clear your active filter</Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={() => {
                  setSelectedCategory(null);
                  setSearchQuery('');
                  setQuickFilter('all');
                }}
              >
                <Text style={styles.emptyBtnText}>Browse Everything</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: cart.length > 0 ? 132 : 40 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[MART_PRIMARY]}
              tintColor={MART_PRIMARY}
            />
          }
        >
          {renderBanners()}
          {renderCategoryGrid()}
          {renderCuratedShelf(
            '🔥 Best Sellers',
            'Most loved by your neighbours',
            bestSellers,
            () => setQuickFilter('bestseller'),
            '#EA580C'
          )}
          {renderCuratedShelf(
            '⚡ Hot Deals',
            'Limited-time price drops',
            hotDeals,
            () => setQuickFilter('deals'),
            '#2563EB'
          )}
          {renderCategoryShelves()}
        </ScrollView>
      )}

      {/* ── Product Quick-View Bottom Sheet Modal ──────────────────────────── */}
      <MartQuickViewSheet
        item={selectedItem}
        quantity={selectedItem ? getItemQty(selectedItem._id) : 0}
        nowMs={nowMs}
        onClose={() => setSelectedItem(null)}
        onAdd={addToCart}
        onRemove={removeFromCart}
      />

      {/* ── Floating Emerald Cart Capsule with Progress Bar ────────────────── */}
      {cart.length > 0 && (
        <MartFloatingCartCapsule
          cartSummary={cartSummary}
          onPress={() =>
            navigation.navigate('Cart', {
              cart,
              orderType: 'grocery',
            })
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // Skeleton
  skeletonWrap: {
    padding: 16,
    gap: 16,
  },
  skeletonCatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  skeletonCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  // Search & Promise Header
  searchHeaderBg: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  promiseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  etaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: MART_PRIMARY,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  etaPillText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  promiseText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#1E3A26',
  },
  countChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MART_BORDER,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  countChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#4B5E51',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1.2,
    borderColor: '#D6E8DA',
    shadowColor: '#0A721B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    marginLeft: 9,
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '600',
  },
  searchBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: MART_LIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickFilterScroll: {
    paddingTop: 10,
    gap: 8,
  },
  quickFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MART_BORDER,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 999,
  },
  quickFilterChipActive: {
    backgroundColor: MART_PRIMARY,
    borderColor: MART_PRIMARY,
  },
  quickFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E3A26',
  },
  quickFilterTextActive: {
    color: '#FFFFFF',
  },

  // Hero Banners
  fallbackHeroWrap: {
    paddingHorizontal: 16,
    marginTop: 6,
    marginBottom: 20,
  },
  heroCard: {
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0A721B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  heroGlowOne: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.1)',
    top: -40,
    right: -30,
  },
  heroGlowTwo: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(253,224,71,0.15)',
    bottom: -30,
    left: -15,
  },
  heroLeft: {
    flex: 1,
    paddingRight: 8,
  },
  heroEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    alignSelf: 'flex-start',
    backgroundColor: '#FDE047',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 8,
  },
  heroEyebrowText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#0A721B',
    letterSpacing: 0.5,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
    lineHeight: 25,
    letterSpacing: -0.4,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 5,
  },
  trustRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  trustChip: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  trustChipText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  heroRight: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  bannerSection: {
    marginTop: 6,
    marginBottom: 18,
  },
  bannerSlide: {
    width: BANNER_WIDTH,
    height: 148,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#E8F2EA',
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#CBD5CE',
  },
  dotActive: {
    width: 18,
    backgroundColor: MART_PRIMARY,
  },

  // Category Grid
  categorySection: {
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  sectionSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  clearPill: {
    backgroundColor: MART_LIGHT,
    borderWidth: 1,
    borderColor: '#C6EAD1',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  clearPillText: {
    color: MART_PRIMARY,
    fontSize: 11.5,
    fontWeight: '800',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    rowGap: 14,
    columnGap: 10,
  },
  categoryTile: {
    width: (width - 32 - 30) / 4,
    alignItems: 'center',
  },
  categoryImageWell: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 6,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  categoryImageWellActive: {
    borderColor: MART_PRIMARY,
  },
  categoryImage: {
    width: '100%',
    height: '100%',
  },
  catCheckDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: MART_PRIMARY,
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryName: {
    fontSize: 11.2,
    textAlign: 'center',
    color: '#1E293B',
    fontWeight: '700',
    lineHeight: 14,
  },
  categoryNameActive: {
    color: MART_PRIMARY,
    fontWeight: '900',
  },

  // Shelves
  shelfContainer: {
    marginBottom: 22,
  },
  shelfHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  shelfDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  seeAllPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MART_LIGHT,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 5,
    borderRadius: 999,
  },
  seeAllText: {
    color: MART_PRIMARY,
    fontWeight: '800',
    fontSize: 12,
  },
  shelfScroll: {
    paddingHorizontal: 16,
    gap: 12,
    paddingBottom: 6,
  },

  // Filtered 2-Col Grid
  gridContainer: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 132,
  },
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  filterHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },

  // Empty State
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 56,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: MART_LIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 17,
    color: '#0F172A',
    fontWeight: '900',
    marginTop: 14,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 5,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: 18,
    backgroundColor: MART_PRIMARY,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13.5,
  },
});

export default GaonMartComponent;
