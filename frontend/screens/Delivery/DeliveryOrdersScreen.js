import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import apiService from '../../services/apiService';
import { formatDeliveryAddress, getLocationSummary, getDeliveryInstructions } from '../../utils/addressUtils';
import { theme } from '../../utils/theme';

const TABS = [
  { key: 'Available', label: 'Available' },
  { key: 'Active', label: 'Active' },
  { key: 'Completed', label: 'Completed' },
];

const DeliveryOrdersScreen = ({ navigation }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [deliveryId, setDeliveryId] = useState(null);
  const [activeTab, setActiveTab] = useState('Available');

  useEffect(() => {
    loadDeliveryPersonData();
  }, []);

  useEffect(() => {
    if (deliveryId) {
      loadOrders();
    }
  }, [deliveryId]);

  // Refresh orders when screen is focused
  useFocusEffect(
    React.useCallback(() => {
      if (deliveryId) {
        loadOrders();
      }
    }, [deliveryId])
  );

  // Handle refresh parameter from navigation
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      const params = navigation.getState()?.routes?.find(
        (route) => route.name === 'DeliveryOrders'
      )?.params;
      if (params?.refresh && deliveryId) {
        loadOrders();
      }
    });

    return unsubscribe;
  }, [navigation, deliveryId]);

  const loadDeliveryPersonData = async () => {
    try {
      const deliveryData = await AsyncStorage.getItem('deliveryData');
      if (deliveryData) {
        const parsedData = JSON.parse(deliveryData);
        setDeliveryId(parsedData.id);
        console.log('Delivery person ID:', parsedData.id);
      }
    } catch (error) {
      console.error('Error loading delivery person data:', error);
    }
  };

  const loadOrders = async () => {
    if (!deliveryId) {
      console.log('No delivery person ID available');
      return;
    }

    setLoading(true);
    try {
      const response = await apiService.getDeliveryOrders(deliveryId);
      console.log('Delivery orders response:', response.data);
      setOrders(response.data.data || []);
    } catch (error) {
      console.error('Error loading orders:', error);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  };

  const handleAcceptOrder = async (orderId) => {
    // Find the order to check its current status
    const order = orders.find((o) => o._id === orderId);

    if (!order) {
      Alert.alert('Error', 'Order not found');
      return;
    }

    // Check if order is already assigned
    if (order.assignedTo) {
      Alert.alert(
        'Order Already Assigned',
        'This order has already been assigned to another delivery person.'
      );
      return;
    }

    Alert.alert('Accept Order', 'Do you want to accept this order for delivery?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Accept',
        onPress: async () => {
          try {
            const response = await apiService.acceptOrder(orderId);
            console.log('Order acceptance response:', response.data);

            if (response.data && response.data.success) {
              Alert.alert('Success', 'Order accepted for delivery!');
              // Refresh orders to show updated status
              loadOrders();
            } else {
              Alert.alert('Error', response.data?.message || 'Failed to accept order');
            }
          } catch (error) {
            console.error('Error accepting order:', error);
            const errorMessage =
              error.response?.data?.message || 'Failed to accept order. Please try again.';
            Alert.alert('Error', errorMessage);
          }
        },
      },
    ]);
  };

  const handleCompleteOrder = async (orderId) => {
    // Find the order to get its details
    const order = orders.find((o) => o._id === orderId);

    if (!order) {
      Alert.alert('Error', 'Order not found');
      return;
    }

    Alert.alert(
      'Complete Delivery',
      "To complete delivery, you need to verify the customer's OTP. This ensures secure delivery confirmation.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Verify OTP',
          onPress: () => {
            // Navigate to OTP verification screen
            navigation.navigate('DeliveryOTP', {
              orderId: orderId,
              orderDetails: order,
            });
          },
        },
      ]
    );
  };

  const handleCall = (phone) => {
    if (!phone) {
      Alert.alert('Unavailable', 'Customer phone number is not available.');
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  const categorized = useMemo(() => {
    const available = [];
    const active = [];
    const completed = [];

    orders.forEach((order) => {
      if (order.status === 'Delivered') {
        completed.push(order);
      } else if (
        order.assignedTo === deliveryId &&
        order.status !== 'Delivered' &&
        order.status !== 'Cancelled'
      ) {
        active.push(order);
      } else {
        available.push(order);
      }
    });

    return {
      Available: available,
      Active: active,
      Completed: completed,
    };
  }, [orders, deliveryId]);

  const displayedOrders = categorized[activeTab] || [];

  const getStatusStyle = (status) => {
    switch (status) {
      case 'Out for Delivery':
      case 'Arriving Soon':
        return {
          bg: '#FFF4EB',
          text: '#C2410C',
          border: '#FDBA74',
          icon: 'delivery-dining',
        };
      case 'Delivered':
        return {
          bg: '#ECFBF4',
          text: '#096718',
          border: '#86EFAC',
          icon: 'done-all',
        };
      case 'Cancelled':
        return {
          bg: '#FEF2F2',
          text: '#DC2626',
          border: '#FECACA',
          icon: 'cancel',
        };
      case 'Ready for Delivery':
        return {
          bg: '#EFF6FF',
          text: '#1D4ED8',
          border: '#BFDBFE',
          icon: 'inventory',
        };
      default:
        return {
          bg: '#EFF6FF',
          text: '#2563EB',
          border: '#BFDBFE',
          icon: 'receipt-long',
        };
    }
  };

  const isCodPayment = (order) => {
    const method = String(order.paymentMethod || order.payment?.method || '').toLowerCase();
    return method.includes('cod') || method.includes('cash');
  };

  if (loading && !deliveryId) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.riderPrimary} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!deliveryId) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.loadingContainer}>
          <MaterialIcons name="person-off" size={52} color="#6B7280" />
          <Text style={styles.loadingText}>Delivery person not authenticated</Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderOrder = ({ item }) => {
    const statusStyle = getStatusStyle(item.status);
    const estPayout = Math.round(item.deliveryFee || (item.totalAmount || 0) * 0.1);
    const pickupAddr =
      item.restaurantId?.address?.fullAddress ||
      [
        item.restaurantId?.address?.street,
        item.restaurantId?.address?.city,
        item.restaurantId?.address?.pincode,
      ]
        .filter(Boolean)
        .join(', ');
    const dropFormatted =
      item.customerInfo?.address || formatDeliveryAddress(item.customerInfo?.deliveryDetails);
    const locationSummary = getLocationSummary(item.customerInfo?.deliveryDetails);
    const extraInstructions =
      item.customerInfo?.deliveryDetails?.additionalInstructions ||
      (item.customerInfo?.deliveryDetails ? '' : getDeliveryInstructions(item.customerInfo?.deliveryDetails));
    const isCod = isCodPayment(item);

    return (
      <View style={styles.orderCard}>
        {/* Top Row: Order ID, Payout Pill & Status Badge */}
        <View style={styles.orderHeader}>
          <View style={styles.orderInfo}>
            <Text style={styles.orderId}>#{item.orderId || item._id || 'N/A'}</Text>
            <Text style={styles.orderTime}>
              {item.createdAt ? new Date(item.createdAt).toLocaleString() : 'N/A'}
            </Text>
          </View>
          <View style={styles.payoutPill}>
            <Text style={styles.payoutPillLabel}>PAYOUT</Text>
            <Text style={styles.payoutPillValue}>₹{estPayout}</Text>
          </View>
        </View>

        {/* Status + Assignment + Payment Badges */}
        <View style={styles.badgesRow}>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusStyle.bg, borderColor: statusStyle.border },
            ]}
          >
            <MaterialIcons name={statusStyle.icon} size={14} color={statusStyle.text} />
            <Text style={[styles.statusText, { color: statusStyle.text }]}>{item.status}</Text>
          </View>

          {item.paymentMethod ? (
            <View
              style={[
                styles.paymentBadge,
                isCod ? styles.paymentBadgeCod : styles.paymentBadgePaid,
              ]}
            >
              <Text
                style={[
                  styles.paymentBadgeText,
                  { color: isCod ? '#92400E' : theme.colors.riderPrimaryDark },
                ]}
              >
                {isCod ? `COD ₹${item.totalAmount || 0}` : 'PAID'}
              </Text>
            </View>
          ) : null}

          {item.assignedTo ? (
            <View style={styles.assignmentPill}>
              <MaterialIcons name="person" size={12} color="#2563EB" />
              <Text style={styles.assignmentText}>
                {item.assignedTo === deliveryId ? 'Assigned to you' : 'Assigned'}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Pickup -> Drop Vertical Timeline */}
        <View style={styles.timelineBox}>
          <View style={styles.timelineTrackCol}>
            <View style={[styles.timelineDot, { backgroundColor: '#FC8019' }]} />
            <View style={styles.timelineLine} />
            <View style={[styles.timelineDot, { backgroundColor: theme.colors.riderPrimary }]} />
          </View>

          <View style={styles.timelineContentCol}>
            {/* Pickup Stop */}
            <View style={styles.stopBlock}>
              <Text style={styles.stopLabel}>PICKUP</Text>
              <Text style={styles.stopTitle}>
                {item.restaurantId?.name || 'Restaurant'}
              </Text>
              {pickupAddr ? (
                <Text style={styles.stopAddress} numberOfLines={2}>
                  {pickupAddr}
                </Text>
              ) : null}
            </View>

            {/* Drop Stop */}
            <View style={[styles.stopBlock, { marginTop: 14, marginBottom: 0 }]}>
              <Text style={[styles.stopLabel, { color: theme.colors.riderPrimaryDark }]}>
                DROP • {item.customerInfo?.name || 'Customer'}
              </Text>
              <Text style={styles.stopAddress}>
                {dropFormatted || locationSummary || 'N/A'}
              </Text>
              {item.customerInfo?.phone ? (
                <Text style={styles.customerPhone}>Ph: {item.customerInfo.phone}</Text>
              ) : null}

              {item.customerInfo?.deliveryDetails ? (
                <View style={styles.detailsWrap}>
                  {item.customerInfo.deliveryDetails.houseNumber ? (
                    <Text style={styles.addressChip}>
                      House {item.customerInfo.deliveryDetails.houseNumber}
                    </Text>
                  ) : null}
                  {item.customerInfo.deliveryDetails.apartment ? (
                    <Text style={styles.addressChip}>
                      {item.customerInfo.deliveryDetails.apartment}
                    </Text>
                  ) : null}
                  {item.customerInfo.deliveryDetails.floor ? (
                    <Text style={styles.addressChip}>
                      Floor {item.customerInfo.deliveryDetails.floor}
                    </Text>
                  ) : null}
                  {item.customerInfo.deliveryDetails.landmark ? (
                    <Text style={styles.addressChip}>
                      Near {item.customerInfo.deliveryDetails.landmark}
                    </Text>
                  ) : null}
                  {item.customerInfo.deliveryDetails.area ? (
                    <Text style={styles.addressChip}>
                      {item.customerInfo.deliveryDetails.area}
                    </Text>
                  ) : null}
                  {item.customerInfo.deliveryDetails.city &&
                  item.customerInfo.deliveryDetails.pincode ? (
                    <Text style={styles.addressChip}>
                      {item.customerInfo.deliveryDetails.city} -{' '}
                      {item.customerInfo.deliveryDetails.pincode}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {extraInstructions ? (
                <View style={styles.instructionsContainer}>
                  <MaterialIcons name="sticky-note-2" size={14} color="#C2410C" />
                  <Text style={styles.instructionsText}>{extraInstructions}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {/* Order Bag Summary */}
        <View style={styles.itemsBar}>
          <MaterialIcons name="shopping-bag" size={16} color="#4B5563" />
          <Text style={styles.itemsSummary} numberOfLines={2}>
            {Array.isArray(item.items) && item.items.length > 0
              ? item.items.map((o) => `${o.name} ×${o.quantity}`).join('  •  ')
              : 'No items'}
          </Text>
          <Text style={styles.orderTotalText}>₹{item.totalAmount || 0}</Text>
        </View>

        {/* Large Thumb-Friendly Actions */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('OrderDetail', { orderId: item._id })}
          >
            <MaterialIcons name="visibility" size={18} color="#0F172A" />
            <Text style={styles.secondaryBtnText}>Details</Text>
          </TouchableOpacity>

          {item.customerInfo?.phone ? (
            <TouchableOpacity
              style={styles.callBtn}
              activeOpacity={0.85}
              onPress={() => handleCall(item.customerInfo.phone)}
            >
              <MaterialIcons name="call" size={18} color="#2563EB" />
              <Text style={styles.callBtnText}>Call</Text>
            </TouchableOpacity>
          ) : null}

          {/* Accept Order Button - Only show for unassigned orders */}
          {!item.assignedTo && item.status === 'Order Placed' && (
            <TouchableOpacity
              style={styles.acceptBtn}
              activeOpacity={0.85}
              onPress={() => handleAcceptOrder(item._id)}
            >
              <MaterialIcons name="check-circle" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Accept</Text>
            </TouchableOpacity>
          )}

          {/* Complete Order Button - Only show for orders assigned to current delivery person */}
          {item.assignedTo === deliveryId &&
            (item.status === 'Out for Delivery' || item.status === 'Arriving Soon') && (
              <TouchableOpacity
                style={styles.otpBtn}
                activeOpacity={0.85}
                onPress={() => handleCompleteOrder(item._id)}
              >
                <MaterialIcons name="verified-user" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Verify OTP</Text>
              </TouchableOpacity>
            )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Crisp Light Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Dispatch Queue</Text>
          <Text style={styles.headerSubtitle}>
            {orders.length} {orders.length === 1 ? 'order' : 'orders'} synced
          </Text>
        </View>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={onRefresh}
          disabled={refreshing}
          activeOpacity={0.8}
        >
          <MaterialIcons name="refresh" size={22} color={theme.colors.riderPrimary} />
        </TouchableOpacity>
      </View>

      {/* Segmented Tab Pills */}
      <View style={styles.tabsWrapper}>
        <View style={styles.tabsContainer}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            const count = categorized[tab.key]?.length || 0;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabPill, isActive && styles.tabPillActive]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.85}
              >
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {tab.label}
                </Text>
                <View style={[styles.tabCount, isActive && styles.tabCountActive]}>
                  <Text style={[styles.tabCountText, isActive && styles.tabCountTextActive]}>
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading && orders.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.riderPrimary} />
          <Text style={styles.loadingText}>Loading orders...</Text>
        </View>
      ) : (
        <FlatList
          data={displayedOrders}
          renderItem={renderOrder}
          keyExtractor={(item) => item.orderId || item._id || item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.colors.riderPrimary]}
              tintColor={theme.colors.riderPrimary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons name="local-shipping" size={40} color={theme.colors.riderPrimary} />
              </View>
              <Text style={styles.emptyText}>No {activeTab.toLowerCase()} orders</Text>
              <Text style={styles.emptySubtext}>
                {activeTab === 'Available'
                  ? 'New delivery requests will appear here automatically'
                  : activeTab === 'Active'
                  ? 'Accepted deliveries in progress will appear here'
                  : 'Your completed deliveries will appear here'}
              </Text>
            </View>
          }
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.riderCanvas,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E6EAEF',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 2,
  },
  refreshBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C9F0DA',
  },
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E6EAEF',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F3F6',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    gap: 6,
  },
  tabPillActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  tabTextActive: {
    color: theme.colors.riderPrimaryDark,
    fontWeight: '900',
  },
  tabCount: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
  },
  tabCountActive: {
    backgroundColor: theme.colors.riderPrimaryLight,
  },
  tabCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4B5563',
  },
  tabCountTextActive: {
    color: theme.colors.riderPrimaryDark,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4B5563',
    marginTop: 12,
  },
  listContainer: {
    padding: 16,
    paddingBottom: 28,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 10,
  },
  orderInfo: {
    flex: 1,
  },
  orderId: {
    fontWeight: '900',
    color: '#0F172A',
    fontSize: 17,
    letterSpacing: -0.2,
  },
  orderTime: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 2,
  },
  payoutPill: {
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignItems: 'center',
  },
  payoutPillLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: theme.colors.riderPrimaryDark,
    letterSpacing: 0.6,
  },
  payoutPillValue: {
    fontSize: 15,
    fontWeight: '900',
    color: theme.colors.riderPrimaryDark,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    gap: 4,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  paymentBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  paymentBadgeCod: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  paymentBadgePaid: {
    backgroundColor: '#ECFBF4',
    borderColor: '#86EFAC',
  },
  paymentBadgeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  assignmentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 4,
  },
  assignmentText: {
    color: '#1D4ED8',
    fontSize: 11,
    fontWeight: '800',
  },
  timelineBox: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    marginBottom: 12,
  },
  timelineTrackCol: {
    width: 18,
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 8,
    marginRight: 10,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#CBD5E1',
    marginVertical: 4,
    minHeight: 28,
  },
  timelineContentCol: {
    flex: 1,
  },
  stopBlock: {
    marginBottom: 2,
  },
  stopLabel: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#C2410C',
    letterSpacing: 0.7,
    marginBottom: 2,
  },
  stopTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  stopAddress: {
    fontSize: 13,
    fontWeight: '500',
    color: '#4B5563',
    lineHeight: 18,
    marginTop: 2,
  },
  customerPhone: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2563EB',
    marginTop: 3,
  },
  detailsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  addressChip: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#374151',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  instructionsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 8,
    padding: 8,
    backgroundColor: '#FFF4EB',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  instructionsText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#9A3412',
    lineHeight: 17,
  },
  itemsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#EEF2F6',
    marginBottom: 12,
    gap: 8,
  },
  itemsSummary: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },
  orderTotalText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#F1F3F6',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  secondaryBtnText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 13,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    gap: 6,
  },
  callBtnText: {
    color: '#2563EB',
    fontWeight: '800',
    fontSize: 13,
  },
  acceptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: theme.colors.riderPrimary,
    gap: 6,
  },
  otpBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FC8019',
    gap: 6,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13.5,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 56,
    paddingHorizontal: 28,
  },
  emptyIconCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '900',
  },
  emptySubtext: {
    color: '#6B7280',
    fontSize: 13.5,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
});

export default DeliveryOrdersScreen;
