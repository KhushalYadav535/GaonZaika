/**
 * OrderStatusScreen — Live Order Tracker & History (Light Theme)
 *
 * Swiggy / Zomato inspired split live tracking + crisp past orders:
 *  • Airy warm light gradient header with live pulsing emerald "Live Updates" pill
 *  • Filter pills (All, Active, Delivered, Cancelled) with counts
 *  • Active order hero white card: ETA headline, 5-step horizontal milestone timeline,
 *    MapTrackerWebView in rounded 16px frame, soft-emerald rider card with 1-tap Call
 *  • Past order cards with expo-image thumbnail, status chip, veg/non-veg rows,
 *    expandable receipt summary, 1-tap Reorder & Rate Order pills
 *  • Light-theme Rating bottom sheet, Cancel modal, Logged-out & Empty states
 *  • Preserves 100% Socket.IO room subscriptions, GPS coords, push updates & API calls
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StatusBar,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import apiService from '../../services/apiService';
import usePushNotifications from '../../hooks/usePushNotifications';
import { theme } from '../../utils/theme';
import { connectSocket, getSocket, joinOrderRoom, leaveOrderRoom } from '../../services/socketService';
import { showToast } from '../../components/ToastProvider';
import OrderStatusCard from '../../components/orders/OrderStatusCard';
import OrderRateModal from '../../components/orders/OrderRateModal';
import OrderCancelModal from '../../components/orders/OrderCancelModal';

const normalizeCoords = (coords) => {
  if (!coords) return null;
  if (Array.isArray(coords) && coords.length >= 2) {
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }
  const lat = Number(coords.lat ?? coords.latitude);
  const lng = Number(coords.lng ?? coords.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
  primaryBorder: '#FFD7B5',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  emeraldSoft: theme?.colors?.martPrimaryLight || '#ECFBF4',
  emeraldBorder: '#C6F0D6',
};

const OrderStatusScreen = () => {
  const navigation = useNavigation();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [notLoggedIn, setNotLoggedIn] = useState(false);
  const [liveDriverCoords, setLiveDriverCoords] = useState({});
  const joinedRoomsRef = useRef(new Set());

  // Tabs: 'all' | 'active' | 'delivered' | 'cancelled'
  const [activeTab, setActiveTab] = useState('all');
  const [expandedOrderIds, setExpandedOrderIds] = useState(new Set());
  const [failedImageIds, setFailedImageIds] = useState(new Set());

  // Cancel order modal
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelOrderId, setCancelOrderId] = useState(null);

  // Rating modal
  const [rateModalVisible, setRateModalVisible] = useState(false);
  const [ratingOrderId, setRatingOrderId] = useState(null);
  const [ratingOrderMongoId, setRatingOrderMongoId] = useState(null);
  const [selectedRating, setSelectedRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [selectedCompliments, setSelectedCompliments] = useState(new Set());
  const [ratingLoading, setRatingLoading] = useState(false);

  const { addNotificationListener } = usePushNotifications
    ? usePushNotifications()
    : { addNotificationListener: null };

  useEffect(() => {
    loadOrders();
    let removeListener;
    if (addNotificationListener) {
      removeListener = addNotificationListener((notification) => {
        if (notification?.data?.type === 'order_status_update') loadOrders(false);
      });
    }
    return () => {
      if (removeListener) removeListener();
    };
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    // Socket.IO handles real-time updates; keep a lightweight 60s fallback poll when disconnected
    const interval = setInterval(() => {
      if (!getSocket()?.connected) loadOrders(false);
    }, 60000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const loadOrders = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const customerData = await AsyncStorage.getItem('customerData');
      const customerId = customerData ? JSON.parse(customerData).id : null;
      if (!customerId) {
        setOrders([]);
        setNotLoggedIn(true);
        return;
      }
      setNotLoggedIn(false);
      const response = await apiService.getOrders('customer', customerId);
      if (response.data && response.data.success) {
        setOrders(response.data.data || []);
        setLastUpdated(new Date());
      } else {
        setOrders([]);
      }
    } catch (error) {
      console.error('Error loading orders:', error);
      setOrders([]);
    } finally {
      if (showSpinner) setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders(false);
  };

  // Filtered Orders
  const activeOrders = useMemo(
    () =>
      orders.filter((o) =>
        ['Order Placed', 'Accepted', 'Preparing', 'Out for Delivery', 'Arriving Soon'].includes(
          o.status
        )
      ),
    [orders]
  );

  const deliveredOrders = useMemo(
    () => orders.filter((o) => o.status === 'Delivered'),
    [orders]
  );

  const cancelledOrders = useMemo(
    () => orders.filter((o) => o.status === 'Cancelled'),
    [orders]
  );

  // Stable key of active order IDs for Socket.IO room subscriptions
  const activeRoomIdsKey = useMemo(
    () =>
      activeOrders
        .map((o) => String(o._id))
        .filter(Boolean)
        .sort()
        .join(','),
    [activeOrders]
  );

  // Subscribe once to real-time order status and rider GPS events
  useEffect(() => {
    let mounted = true;
    let activeSocket = null;

    const handleOrderStatusUpdated = (payload) => {
      if (!mounted || !payload?.status) return;
      setOrders((prev) =>
        prev.map((o) =>
          String(o._id) === String(payload.orderMongoId) || o.orderId === payload.orderId
            ? { ...o, status: payload.status }
            : o
        )
      );
      showToast(
        `Order #${payload.orderId || ''} is now ${payload.status}`,
        payload.status === 'Cancelled' ? 'warning' : 'success'
      );
      if (['Delivered', 'Cancelled'].includes(payload.status) || payload.deliveryPersonId) {
        loadOrders(false);
      }
    };

    const handleDeliveryLocationUpdated = (payload) => {
      if (!mounted || !payload) return;
      const lat = Number(payload.latitude);
      const lng = Number(payload.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      setLiveDriverCoords((prev) => {
        const next = { ...prev };
        if (payload.orderMongoId) next[String(payload.orderMongoId)] = { lat, lng };
        if (payload.orderId) next[String(payload.orderId)] = { lat, lng };
        return next;
      });
    };

    (async () => {
      const s = await connectSocket();
      if (!mounted || !s) return;
      activeSocket = s;
      s.on('orderStatusUpdated', handleOrderStatusUpdated);
      s.on('deliveryLocationUpdated', handleDeliveryLocationUpdated);
    })();

    return () => {
      mounted = false;
      if (activeSocket) {
        activeSocket.off('orderStatusUpdated', handleOrderStatusUpdated);
        activeSocket.off('deliveryLocationUpdated', handleDeliveryLocationUpdated);
      }
      joinedRoomsRef.current.forEach((roomId) => leaveOrderRoom(roomId));
      joinedRoomsRef.current.clear();
    };
  }, []);

  // Join/leave rooms as the set of active orders changes
  useEffect(() => {
    const desiredIds = new Set(activeRoomIdsKey ? activeRoomIdsKey.split(',') : []);
    joinedRoomsRef.current.forEach((roomId) => {
      if (!desiredIds.has(roomId)) {
        leaveOrderRoom(roomId);
        joinedRoomsRef.current.delete(roomId);
      }
    });
    desiredIds.forEach((roomId) => {
      if (!joinedRoomsRef.current.has(roomId)) {
        joinOrderRoom(roomId);
        joinedRoomsRef.current.add(roomId);
      }
    });
  }, [activeRoomIdsKey]);

  const displayedOrders = useMemo(() => {
    switch (activeTab) {
      case 'active':
        return activeOrders;
      case 'delivered':
        return deliveredOrders;
      case 'cancelled':
        return cancelledOrders;
      default:
        return orders;
    }
  }, [activeTab, orders, activeOrders, deliveredOrders, cancelledOrders]);

  const toggleExpand = (orderId) => {
    setExpandedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  // ── Reorder handler ────────────────────────────────────────────────────────
  const handleReorder = async (order) => {
    try {
      const restaurantId = order.restaurantId?._id || order.restaurantId;
      const restaurantName = order.restaurantId?.name || order.restaurantName || 'Restaurant';

      const cartItems = (order.items || []).map((item) => ({
        id: item.menuItemId || item._id || item.id,
        _id: item.menuItemId || item._id || item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity || 1,
        isVeg: item.isVeg !== undefined ? item.isVeg : true,
        isAvailable: true,
      }));

      if (cartItems.length === 0) {
        Alert.alert('Reorder Failed', 'No items found in this order.');
        return;
      }

      Alert.alert(
        'Reorder from ' + restaurantName,
        `Would you like to add ${cartItems.length} item${cartItems.length > 1 ? 's' : ''} to your cart and open the menu?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Yes, Reorder',
            onPress: () => {
              navigation.navigate('RestaurantMenu', {
                restaurant: order.restaurantId || { id: restaurantId, name: restaurantName },
                restaurantId,
                restaurantName,
                reorderCart: cartItems,
              });
            },
          },
        ]
      );
    } catch {
      Alert.alert('Notice', 'Unable to reorder at this time.');
    }
  };

  // ── Cancellation ───────────────────────────────────────────────────────────
  const handleCancelOrder = (orderId) => {
    setCancelOrderId(orderId);
    setCancelReason('');
    setCancelModalVisible(true);
  };

  const confirmCancelOrder = async () => {
    if (!cancelReason.trim()) {
      Alert.alert('Reason Required', 'Please enter a brief cancellation reason.');
      return;
    }
    try {
      setLoading(true);
      await apiService.cancelOrder(cancelOrderId, cancelReason);
      setCancelModalVisible(false);
      setCancelOrderId(null);
      setCancelReason('');
      loadOrders(false);
      Alert.alert('Order Cancelled', 'Your order has been cancelled successfully.');
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to cancel order.';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  // ── Rating Modal ───────────────────────────────────────────────────────────
  const openRateModal = (order) => {
    setRatingOrderId(order.orderId || order.id);
    setRatingOrderMongoId(order._id || order.id);
    setSelectedRating(0);
    setReviewText('');
    setSelectedCompliments(new Set());
    setRateModalVisible(true);
  };

  const toggleCompliment = (chip) => {
    setSelectedCompliments((prev) => {
      const next = new Set(prev);
      if (next.has(chip)) next.delete(chip);
      else next.add(chip);
      return next;
    });
  };

  const submitRating = async () => {
    if (selectedRating === 0) {
      Alert.alert('Rating Required', 'Please tap a star to select a rating.');
      return;
    }
    setRatingLoading(true);
    try {
      const complimentsText =
        selectedCompliments.size > 0
          ? `[Compliments: ${Array.from(selectedCompliments).join(', ')}]`
          : '';
      const finalReview = [complimentsText, reviewText.trim()].filter(Boolean).join('\n');

      const res = await apiService.rateOrder(ratingOrderMongoId, selectedRating, finalReview);
      if (res.data?.success) {
        setRateModalVisible(false);
        Alert.alert('Thank You!', 'Your feedback helps us serve you better.');
        loadOrders(false);
      } else {
        Alert.alert('Notice', res.data?.message || 'Could not submit rating.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to submit rating';
      Alert.alert('Error', msg);
    } finally {
      setRatingLoading(false);
    }
  };

  const handleImageError = (orderKey) => {
    setFailedImageIds((prev) => {
      const next = new Set(prev);
      next.add(orderKey);
      return next;
    });
  };

  // ── Individual Order Card ──────────────────────────────────────────────────
  const renderOrderItem = ({ item, index }) => (
    <OrderStatusCard
      item={item}
      index={index}
      isExpanded={expandedOrderIds.has(item.id || item._id)}
      isImageFailed={failedImageIds.has(String(item.id || item._id))}
      restaurantCoords={
        normalizeCoords(item.restaurantId?.location?.coordinates) ||
        normalizeCoords(item.restaurantId?.address?.coordinates)
      }
      customerCoords={normalizeCoords(item.customerInfo?.deliveryDetails?.coordinates)}
      driverCoords={liveDriverCoords[String(item._id)] || liveDriverCoords[item.orderId]}
      onToggleExpand={toggleExpand}
      onImageError={handleImageError}
      onCancelOrder={handleCancelOrder}
      onReorder={handleReorder}
      onRateOrder={openRateModal}
    />
  );

  // ── Not Logged In State ───────────────────────────────────────────────────
  if (notLoggedIn) {
    return (
      <SafeAreaView style={s.safeContainer} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />
        <LinearGradient colors={['#FFF2E5', '#FFF9F4', C.canvas]} style={s.simpleHeaderGrad}>
          <Text style={s.headerTitle}>My Orders</Text>
        </LinearGradient>
        <View style={s.emptyStateWrap}>
          <View style={s.emptyStateCard}>
            <View style={[s.emptyIllustrationCircle, { backgroundColor: C.primarySoft }]}>
              <MaterialIcons name="lock-outline" size={38} color={C.primary} />
            </View>
            <Text style={s.emptyHeadline}>Sign In to View Orders</Text>
            <Text style={s.emptyBody}>
              Log in to your Gaon Zaika account to track live deliveries and reorder your favorites in one tap.
            </Text>
            <TouchableOpacity
              style={s.primaryExploreBtn}
              activeOpacity={0.9}
              onPress={() => navigation.navigate('CustomerAuth')}
            >
              <Text style={s.primaryExploreBtnText}>Sign In Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safeContainer} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />

      {/* ── Airy Light Gradient Header ──────────────────────────────────────── */}
      <LinearGradient
        colors={['#FFF2E5', '#FFF9F4', '#FFFFFF']}
        style={s.headerContainer}
      >
        <View style={s.headerTopRow}>
          <View style={{ flex: 1 }}>
            <View style={s.titleWithPillRow}>
              <Text style={s.headerTitle}>My Orders</Text>
              <View style={[s.liveUpdatesPill, !autoRefresh && s.liveUpdatesPillOff]}>
                <MotiView
                  from={{ opacity: 0.45, scale: 0.85 }}
                  animate={{ opacity: autoRefresh ? 1 : 0.4, scale: autoRefresh ? 1.1 : 0.9 }}
                  transition={
                    autoRefresh
                      ? { type: 'timing', duration: 900, loop: true }
                      : { type: 'timing', duration: 200 }
                  }
                  style={[
                    s.livePulsingDot,
                    { backgroundColor: autoRefresh ? C.emerald : C.textMuted },
                  ]}
                />
                <Text
                  style={[
                    s.liveUpdatesText,
                    { color: autoRefresh ? C.emerald : C.textSec },
                  ]}
                >
                  Live Updates
                </Text>
              </View>
            </View>
            <Text style={s.headerSubtitle}>
              {activeOrders.length > 0
                ? `${activeOrders.length} active • ${orders.length} total`
                : `${orders.length} total order${orders.length === 1 ? '' : 's'} placed`}
              {lastUpdated ? ' • synced' : ''}
            </Text>
          </View>

          <View style={s.headerActions}>
            <TouchableOpacity
              style={[s.iconButton, autoRefresh && s.iconButtonActive]}
              onPress={() => setAutoRefresh(!autoRefresh)}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name={autoRefresh ? 'sync' : 'sync-disabled'}
                size={19}
                color={autoRefresh ? C.primaryDeep : C.textSec}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={s.iconButton}
              onPress={onRefresh}
              activeOpacity={0.8}
            >
              <MaterialIcons name="refresh" size={19} color={C.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Filter Pills Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.filterTabsRow}
        >
          {[
            { key: 'all', label: 'All', count: orders.length },
            { key: 'active', label: 'Active', count: activeOrders.length, liveDot: activeOrders.length > 0 },
            { key: 'delivered', label: 'Delivered', count: deliveredOrders.length },
            { key: 'cancelled', label: 'Cancelled', count: cancelledOrders.length },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[s.filterChip, active && s.filterChipActive]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.85}
              >
                {tab.liveDot && (
                  <View
                    style={[
                      s.activeDot,
                      { backgroundColor: active ? '#FFFFFF' : C.emerald },
                    ]}
                  />
                )}
                <Text style={[s.filterChipText, active && s.filterChipTextActive]}>
                  {tab.label} ({tab.count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </LinearGradient>

      {/* ── Body: Loading / Empty / Orders List ────────────────────────────── */}
      {loading && orders.length === 0 ? (
        <View style={s.loadingContainer}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={s.loadingLabel}>Loading your orders...</Text>
        </View>
      ) : displayedOrders.length === 0 ? (
        <View style={s.emptyStateWrap}>
          <View style={s.emptyStateCard}>
            <View style={s.emptyIllustrationCircle}>
              <MaterialIcons name="receipt-long" size={38} color={C.primary} />
            </View>
            <Text style={s.emptyHeadline}>
              {activeTab === 'all'
                ? 'No Orders Placed Yet'
                : `No ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Orders`}
            </Text>
            <Text style={s.emptyBody}>
              {activeTab === 'all'
                ? 'Fresh meals from local restaurants and essentials from Gaon Mart are just a tap away.'
                : `You currently have no ${activeTab} orders right now.`}
            </Text>
            <TouchableOpacity
              style={s.primaryExploreBtn}
              activeOpacity={0.9}
              onPress={() => navigation.navigate('Home')}
            >
              <MaterialIcons name="restaurant" size={17} color="#FFFFFF" />
              <Text style={s.primaryExploreBtnText}>Browse Restaurants</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <FlatList
          data={displayedOrders}
          renderItem={renderOrderItem}
          keyExtractor={(item, index) => `${item.id || item._id}_${index}`}
          contentContainerStyle={s.listPadding}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[C.primary]}
              tintColor={C.primary}
            />
          }
        />
      )}

      {/* ── Cancel Order Modal (Light Theme) ────────────────────────────────── */}
      <OrderCancelModal
        visible={cancelModalVisible}
        reason={cancelReason}
        onChangeReason={setCancelReason}
        onClose={() => setCancelModalVisible(false)}
        onConfirm={confirmCancelOrder}
      />

      {/* ── Rating Bottom Sheet Modal (Light Theme) ─────────────────────────── */}
      <OrderRateModal
        visible={rateModalVisible}
        orderId={ratingOrderId}
        selectedRating={selectedRating}
        onSelectRating={setSelectedRating}
        selectedCompliments={selectedCompliments}
        onToggleCompliment={toggleCompliment}
        reviewText={reviewText}
        onChangeReviewText={setReviewText}
        loading={ratingLoading}
        onClose={() => setRateModalVisible(false)}
        onSubmit={submitRating}
      />
    </SafeAreaView>
  );
};

const s = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  simpleHeaderGrad: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },

  // ── Header ──
  headerContainer: {
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  titleWithPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: C.text,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: C.textSec,
    marginTop: 2,
    fontWeight: '500',
  },
  liveUpdatesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.emeraldSoft,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.emeraldBorder,
  },
  liveUpdatesPillOff: {
    backgroundColor: C.canvas,
    borderColor: C.cardBorder,
  },
  livePulsingDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
  },
  liveUpdatesText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  iconButtonActive: {
    backgroundColor: C.primarySoft,
    borderColor: C.primaryBorder,
  },

  // ── Filter Chips ──
  filterTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  filterChipActive: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: C.textSec,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  listPadding: {
    padding: 14,
    paddingBottom: 110,
  },

  // ── Empty / Logged-out States ──
  emptyStateWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  emptyStateCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.cardBorder,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  emptyIllustrationCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyHeadline: {
    fontSize: 18.5,
    fontWeight: '900',
    color: C.text,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 13,
    color: C.textSec,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 22,
  },
  primaryExploreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.primary,
    paddingHorizontal: 22,
    paddingVertical: 12.5,
    borderRadius: 16,
  },
  primaryExploreBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  // ── Loading ──
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingLabel: {
    fontSize: 13,
    color: C.textSec,
    fontWeight: '600',
  },
});

export default OrderStatusScreen;
