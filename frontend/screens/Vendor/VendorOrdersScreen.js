import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import apiService from '../../services/apiService';
import { useVendor } from '../../hooks/useVendor';
import { connectSocket, joinVendorRoom } from '../../services/socketService';
import { showToast } from '../../components/ToastProvider';
import { theme } from '../../utils/theme';

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'New' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready/Out' },
  { key: 'completed', label: 'Completed' },
];

const VendorOrdersScreen = () => {
  const [orders, setOrders] = useState([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelOrderId, setCancelOrderId] = useState(null);
  const { vendorId, loading: vendorLoading } = useVendor();

  useEffect(() => {
    if (!vendorId || vendorLoading) return;
    loadOrders();

    let mounted = true;
    let activeSocket = null;

    const handleNewOrder = (payload) => {
      if (!mounted) return;
      showToast(
        `New order received!${payload?.orderId ? ` #${payload.orderId}` : ''}`,
        'success'
      );
      loadOrders(false);
    };

    const handleOrderStatusUpdated = () => {
      if (!mounted) return;
      loadOrders(false);
    };

    (async () => {
      const s = await connectSocket();
      if (!mounted || !s) return;
      activeSocket = s;
      s.on('newOrder', handleNewOrder);
      s.on('orderStatusUpdated', handleOrderStatusUpdated);
      joinVendorRoom(vendorId);
    })();

    return () => {
      mounted = false;
      if (activeSocket) {
        activeSocket.off('newOrder', handleNewOrder);
        activeSocket.off('orderStatusUpdated', handleOrderStatusUpdated);
      }
    };
  }, [vendorId, vendorLoading]);

  const loadOrders = async (showSpinner = true) => {
    if (!vendorId) return;

    if (showSpinner) setLoading(true);
    try {
      const response = await apiService.getVendorOrders(vendorId);
      if (response.data && response.data.success) {
        setOrders(response.data.data || []);
      } else {
        setOrders([]);
      }
    } catch (error) {
      console.error('Error loading vendor orders:', error);
      setOrders([]);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOrders(false);
    setRefreshing(false);
  };

  const handleStatusChange = async (orderId, newStatus) => {
    Alert.alert(
      'Update Order Status',
      `Change order status to "${newStatus}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Update',
          onPress: async () => {
            try {
              const response = await apiService.updateOrderStatus(orderId, newStatus);
              if (response.data && response.data.success) {
                Alert.alert('Success', `Order status updated to ${newStatus}`);
                loadOrders();
              } else {
                Alert.alert('Error', 'Failed to update order status');
              }
            } catch (error) {
              console.error('Error updating order status:', error);
              const errorMessage =
                error.response?.data?.message ||
                error.response?.data?.errors?.[0]?.msg ||
                'Failed to update order status';
              Alert.alert('Error', errorMessage);
            }
          },
        },
      ]
    );
  };

  const handleCancelOrder = (orderId) => {
    setCancelOrderId(orderId);
    setCancelReason('');
    setCancelModalVisible(true);
  };

  const confirmCancelOrder = async () => {
    if (!cancelReason.trim()) {
      Alert.alert('Reason required', 'Please enter a reason for cancellation.');
      return;
    }
    try {
      setLoading(true);
      await apiService.cancelOrder(cancelOrderId, cancelReason);
      setCancelModalVisible(false);
      setCancelOrderId(null);
      setCancelReason('');
      loadOrders();
      Alert.alert('Order Cancelled', 'Order has been cancelled.');
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to cancel order.');
    } finally {
      setLoading(false);
    }
  };

  const getStatusTheme = (status) => {
    switch (status) {
      case 'Order Placed':
        return {
          color: theme.colors.partnerPending,
          bg: theme.colors.partnerPendingLight,
          icon: 'notifications-active',
        };
      case 'Accepted':
        return {
          color: theme.colors.partnerReady,
          bg: theme.colors.partnerReadyLight,
          icon: 'check-circle',
        };
      case 'Preparing':
        return {
          color: theme.colors.partnerPrimaryDark,
          bg: theme.colors.partnerPrimaryLight,
          icon: 'restaurant',
        };
      case 'Out for Delivery':
        return {
          color: theme.colors.partnerInfo,
          bg: theme.colors.partnerInfoLight,
          icon: 'delivery-dining',
        };
      case 'Delivered':
        return {
          color: theme.colors.partnerReady,
          bg: theme.colors.partnerReadyLight,
          icon: 'done-all',
        };
      case 'Cancelled':
        return {
          color: theme.colors.partnerDanger,
          bg: theme.colors.partnerDangerLight,
          icon: 'cancel',
        };
      default:
        return {
          color: theme.colors.textSecondary,
          bg: '#F1F3F6',
          icon: 'receipt',
        };
    }
  };

  const canUpdateStatus = (currentStatus, newStatus) => {
    const statusFlow = {
      'Order Placed': ['Accepted', 'Cancelled'],
      Accepted: ['Preparing', 'Cancelled'],
      Preparing: ['Out for Delivery', 'Cancelled'],
      'Out for Delivery': [],
      Delivered: [],
      Cancelled: [],
    };
    return statusFlow[currentStatus]?.includes(newStatus) || false;
  };

  const counts = useMemo(() => {
    return {
      all: orders.length,
      new: orders.filter((o) => o.status === 'Order Placed').length,
      preparing: orders.filter((o) => o.status === 'Accepted' || o.status === 'Preparing').length,
      ready: orders.filter((o) => o.status === 'Out for Delivery').length,
      completed: orders.filter((o) => o.status === 'Delivered' || o.status === 'Cancelled').length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    switch (activeFilter) {
      case 'new':
        return orders.filter((o) => o.status === 'Order Placed');
      case 'preparing':
        return orders.filter((o) => o.status === 'Accepted' || o.status === 'Preparing');
      case 'ready':
        return orders.filter((o) => o.status === 'Out for Delivery');
      case 'completed':
        return orders.filter((o) => o.status === 'Delivered' || o.status === 'Cancelled');
      default:
        return orders;
    }
  }, [orders, activeFilter]);

  if (vendorLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.colors.partnerPrimary} />
          <Text style={styles.loadingText}>Loading kitchen feed...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!vendorId) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.centerBox}>
          <Text style={styles.loadingText}>Vendor authentication failed</Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderOrder = ({ item }) => {
    const st = getStatusTheme(item.status);
    const isCancelable = ['Order Placed', 'Accepted', 'Preparing'].includes(item.status);

    return (
      <View style={styles.orderCard}>
        <View style={[styles.statusStrip, { backgroundColor: st.color }]} />

        <View style={styles.orderInner}>
          {/* Order ID & Status Pill */}
          <View style={styles.orderHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderId}>#{item.orderId?.toUpperCase() || 'ORDER'}</Text>
              <Text style={styles.orderTime}>
                {item.createdAt ? new Date(item.createdAt).toLocaleString() : 'N/A'}
              </Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
              <MaterialIcons name={st.icon} size={14} color={st.color} />
              <Text style={[styles.statusText, { color: st.color }]}>
                {item.status?.toUpperCase()}
              </Text>
            </View>
          </View>

          {/* Customer Block */}
          <View style={styles.customerCard}>
            <View style={styles.customerRow}>
              <View style={styles.customerAvatar}>
                <Text style={styles.customerInitials}>
                  {item.customerInfo?.name ? item.customerInfo.name.charAt(0).toUpperCase() : 'C'}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.customerName} numberOfLines={1}>
                  {item.customerInfo?.name || 'Customer'}
                </Text>
                <View style={styles.phoneRow}>
                  <MaterialIcons name="phone" size={13} color={theme.colors.textSecondary} />
                  <Text style={styles.customerPhone}>{item.customerInfo?.phone || 'N/A'}</Text>
                </View>
              </View>
            </View>
            <View style={styles.addressRow}>
              <MaterialIcons
                name="location-on"
                size={15}
                color={theme.colors.textTertiary}
                style={{ marginTop: 1 }}
              />
              <Text style={styles.customerAddress} numberOfLines={2}>
                {item.customerInfo?.address || 'Address not provided'}
              </Text>
            </View>
          </View>

          {/* Itemized Dish List */}
          <View style={styles.itemsContainer}>
            <Text style={styles.itemsHeading}>
              ORDER ITEMS ({item.items?.length || 0})
            </Text>
            {item.items &&
              item.items.map((orderItem, idx) => (
                <View key={idx} style={styles.orderItemRow}>
                  <View style={styles.qtyBadge}>
                    <Text style={styles.orderItemQuantity}>{orderItem.quantity}×</Text>
                  </View>
                  <Text style={styles.orderItemName} numberOfLines={2}>
                    {orderItem.name}
                  </Text>
                  <Text style={styles.orderItemPrice}>
                    ₹{orderItem.price * orderItem.quantity}
                  </Text>
                </View>
              ))}
          </View>

          {/* Total Row */}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Order Total</Text>
            <Text style={styles.totalAmount}>₹{item.totalAmount || 0}</Text>
          </View>

          {/* Thumb-Zone Actions */}
          {(canUpdateStatus(item.status, 'Accepted') ||
            canUpdateStatus(item.status, 'Preparing') ||
            canUpdateStatus(item.status, 'Out for Delivery') ||
            isCancelable) && (
            <View style={styles.actionsRow}>
              {isCancelable && (
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => handleCancelOrder(item._id || item.id)}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="close" size={18} color={theme.colors.partnerDanger} />
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              )}

              {canUpdateStatus(item.status, 'Accepted') && (
                <TouchableOpacity
                  style={[styles.primaryActionBtn, { backgroundColor: theme.colors.partnerReady }]}
                  onPress={() => handleStatusChange(item._id, 'Accepted')}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="check-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryActionText}>Accept Order</Text>
                </TouchableOpacity>
              )}

              {canUpdateStatus(item.status, 'Preparing') && (
                <TouchableOpacity
                  style={[styles.primaryActionBtn, { backgroundColor: theme.colors.partnerPrimary }]}
                  onPress={() => handleStatusChange(item._id, 'Preparing')}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="restaurant" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryActionText}>Start Preparing</Text>
                </TouchableOpacity>
              )}

              {canUpdateStatus(item.status, 'Out for Delivery') && (
                <TouchableOpacity
                  style={[styles.primaryActionBtn, { backgroundColor: theme.colors.partnerInfo }]}
                  onPress={() => handleStatusChange(item._id, 'Out for Delivery')}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="delivery-dining" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryActionText}>Ready for Delivery</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {item.status === 'Cancelled' && item.cancellationReason && (
            <View style={styles.cancelReasonBox}>
              <MaterialIcons name="info-outline" size={16} color={theme.colors.partnerDanger} />
              <Text style={styles.cancelReasonText}>
                Reason: {item.cancellationReason}
              </Text>
            </View>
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
        <View style={{ flex: 1 }}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.headerTitle}>Live Orders</Text>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          </View>
          <Text style={styles.headerSub}>
            {counts.new > 0
              ? `${counts.new} new order${counts.new === 1 ? '' : 's'} waiting to accept`
              : `${orders.length} total order${orders.length === 1 ? '' : 's'}`}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={onRefresh}
          disabled={refreshing}
          activeOpacity={0.75}
        >
          <MaterialIcons name="refresh" size={22} color={theme.colors.partnerPrimaryDark} />
        </TouchableOpacity>
      </View>

      {/* Horizontal Status Filter Tabs */}
      <View style={styles.tabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScroll}
        >
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.key;
            const count = counts[tab.key] || 0;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterTab, active && styles.filterTabActive]}
                onPress={() => setActiveFilter(tab.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterTabText, active && styles.filterTabTextActive]}>
                  {tab.label}
                </Text>
                <View style={[styles.countPill, active && styles.countPillActive]}>
                  <Text style={[styles.countText, active && styles.countTextActive]}>
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.colors.partnerPrimary} />
          <Text style={styles.loadingText}>Fetching kitchen orders...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          renderItem={renderOrder}
          keyExtractor={(item, index) =>
            item.orderId ? item.orderId : `${item._id || item.id}_${index}`
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.partnerPrimary}
              colors={[theme.colors.partnerPrimary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconWrap}>
                <MaterialIcons name="receipt-long" size={38} color={theme.colors.partnerPrimaryDark} />
              </View>
              <Text style={styles.emptyText}>
                {activeFilter === 'all' ? 'No orders yet' : 'No orders in this tab'}
              </Text>
              <Text style={styles.emptySubtext}>
                {activeFilter === 'all'
                  ? 'New incoming orders will ring and appear here automatically.'
                  : 'Switch filter tabs or pull down to refresh.'}
              </Text>
            </View>
          }
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Crisp Light Cancel Order Modal */}
      <Modal
        visible={cancelModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIcon}>
                <MaterialIcons name="cancel" size={22} color={theme.colors.partnerDanger} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Cancel Order</Text>
                <Text style={styles.modalSubtitle}>Tell the customer why it's cancelled</Text>
              </View>
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder="e.g., Item out of stock or kitchen closed"
              placeholderTextColor={theme.colors.textTertiary}
              value={cancelReason}
              onChangeText={setCancelReason}
              multiline
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setCancelModalVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Keep Order</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmBtn}
                onPress={confirmCancelOrder}
                activeOpacity={0.85}
              >
                <Text style={styles.modalConfirmText}>Confirm Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.partnerCanvas,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.partnerBorder,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.4,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.partnerReadyLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.partnerReady,
  },
  liveText: {
    fontSize: 10,
    fontWeight: '900',
    color: theme.colors.partnerReady,
    letterSpacing: 0.4,
  },
  headerSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
    fontWeight: '600',
  },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.partnerBorder,
  },
  tabsScroll: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  filterTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  filterTabActive: {
    backgroundColor: theme.colors.partnerPrimaryLight,
    borderColor: theme.colors.partnerPrimary,
  },
  filterTabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  filterTabTextActive: {
    color: theme.colors.partnerPrimaryDark,
    fontWeight: '800',
  },
  countPill: {
    minWidth: 20,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: '#E5E9EF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  countPillActive: {
    backgroundColor: theme.colors.partnerPrimary,
  },
  countText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: theme.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  countTextActive: {
    color: '#FFFFFF',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 14.5,
    color: theme.colors.textSecondary,
    marginTop: 12,
    fontWeight: '600',
  },
  listContainer: {
    padding: 16,
    paddingBottom: 36,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    marginBottom: 14,
    overflow: 'hidden',
    ...theme.shadow.sm,
  },
  statusStrip: {
    height: 4,
    width: '100%',
  },
  orderInner: {
    padding: 16,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F6',
    marginBottom: 12,
    gap: 8,
  },
  orderId: {
    fontSize: 18,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  orderTime: {
    fontSize: 12,
    color: theme.colors.textTertiary,
    marginTop: 2,
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  customerCard: {
    backgroundColor: theme.colors.partnerCanvas,
    borderRadius: 12,
    padding: 11,
    marginBottom: 14,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  customerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  customerInitials: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  customerName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.text,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  customerPhone: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
  },
  customerAddress: {
    flex: 1,
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    lineHeight: 17,
  },
  itemsContainer: {
    marginBottom: 12,
  },
  itemsHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.textTertiary,
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  orderItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 9,
    gap: 10,
  },
  qtyBadge: {
    minWidth: 34,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: theme.colors.partnerPrimaryLight,
    borderWidth: 1,
    borderColor: '#FFD9B8',
    alignItems: 'center',
  },
  orderItemQuantity: {
    fontSize: 14,
    fontWeight: '900',
    color: theme.colors.partnerPrimaryDark,
    fontVariant: ['tabular-nums'],
  },
  orderItemName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.text,
  },
  orderItemPrice: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F3F6',
    marginBottom: 14,
  },
  totalLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  totalAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerDangerLight,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: theme.colors.partnerDanger,
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 48,
    borderRadius: 12,
  },
  primaryActionText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cancelReasonBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 10,
    padding: 11,
    backgroundColor: theme.colors.partnerDangerLight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  cancelReasonText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#991B1B',
    lineHeight: 17,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 72,
    paddingHorizontal: 28,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyText: {
    fontSize: 19,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 6,
  },
  emptySubtext: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 20,
    ...theme.shadow.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  modalIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerDangerLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.text,
  },
  modalSubtitle: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  modalInput: {
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    borderRadius: 14,
    padding: 14,
    minHeight: 104,
    fontSize: 14.5,
    color: theme.colors.text,
    textAlignVertical: 'top',
    marginBottom: 18,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  modalConfirmBtn: {
    flex: 1.2,
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerDanger,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalConfirmText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default VendorOrdersScreen;
