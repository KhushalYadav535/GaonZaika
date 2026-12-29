import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useVendor } from '../../hooks/useVendor';
import apiService from '../../services/apiService';
import { theme } from '../../utils/theme';
import RestaurantLocationModal from './RestaurantLocationModal';

const getOrderStatusStyle = (status) => {
  switch (status) {
    case 'Order Placed':
      return { bg: theme.colors.partnerPendingLight, color: theme.colors.partnerPending, label: 'New' };
    case 'Accepted':
      return { bg: theme.colors.partnerReadyLight, color: theme.colors.partnerReady, label: 'Accepted' };
    case 'Preparing':
      return { bg: theme.colors.partnerPendingLight, color: theme.colors.partnerPending, label: 'Preparing' };
    case 'Out for Delivery':
      return { bg: theme.colors.partnerInfoLight, color: theme.colors.partnerInfo, label: 'On the Way' };
    case 'Delivered':
      return { bg: theme.colors.partnerReadyLight, color: theme.colors.partnerReady, label: 'Delivered' };
    case 'Cancelled':
      return { bg: theme.colors.partnerDangerLight, color: theme.colors.partnerDanger, label: 'Cancelled' };
    default:
      return { bg: '#F1F3F6', color: theme.colors.textSecondary, label: status || 'Pending' };
  }
};

const VendorHomeScreen = ({ navigation }) => {
  const { vendorId, vendorName, vendorType, restaurant, loading: vendorLoading } = useVendor();
  const [dashboardData, setDashboardData] = useState({
    totalOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    totalRevenue: 0,
    todayRevenue: 0,
    thisWeekRevenue: 0,
    thisMonthRevenue: 0,
    averageRating: 0,
    totalRatings: 0,
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [liveLoading, setLiveLoading] = useState(false);
  const [busyLoading, setBusyLoading] = useState(false);
  const [locationModalVisible, setLocationModalVisible] = useState(false);

  const loadDashboardData = useCallback(async () => {
    if (!vendorId) return;
    setLoading(true);
    try {
      const response = await apiService.getVendorDashboard(vendorId);
      if (response.data.success) {
        setDashboardData(response.data.data);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, [vendorId]);

  const loadLiveStatus = useCallback(async () => {
    if (!vendorId) return;
    try {
      const response = await apiService.getVendorLiveStatus(vendorId);
      if (response.data.success) {
        setIsLive(response.data.data.isLive);
        setIsBusy(response.data.data.restaurant?.isBusy || false);
      }
    } catch (error) {
      console.error('Error loading live status:', error);
    }
  }, [vendorId]);

  const loadRecentOrders = useCallback(async () => {
    if (!vendorId) return;
    try {
      const response = await apiService.getVendorOrders(vendorId);
      if (response.data && response.data.success) {
        setRecentOrders((response.data.data || []).slice(0, 3));
      }
    } catch (error) {
      console.error('Error loading recent orders:', error);
    }
  }, [vendorId]);

  useEffect(() => {
    if (vendorId && !vendorLoading) {
      loadDashboardData();
      loadLiveStatus();
      loadRecentOrders();
    }
  }, [vendorId, vendorLoading, loadDashboardData, loadLiveStatus, loadRecentOrders]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadDashboardData(), loadLiveStatus(), loadRecentOrders()]);
    setRefreshing(false);
  };

  const toggleLiveStatus = async () => {
    if (!vendorId) return;
    setLiveLoading(true);
    try {
      const response = await apiService.toggleVendorLive(vendorId);
      if (response.data.success) {
        setIsLive(response.data.data.isLive);
        Alert.alert('Success', response.data.message, [{ text: 'OK' }]);
      }
    } catch (error) {
      console.error('Error toggling live status:', error);
      Alert.alert('Error', 'Failed to update live status. Please try again.', [{ text: 'OK' }]);
    } finally {
      setLiveLoading(false);
    }
  };

  const toggleBusyStatus = async () => {
    if (!vendorId) return;
    setBusyLoading(true);
    try {
      const response = await apiService.toggleVendorBusy(vendorId);
      if (response.data.success) {
        setIsBusy(response.data.data.isBusy);
        Alert.alert('Status Updated', response.data.message, [{ text: 'OK' }]);
      }
    } catch (error) {
      console.error('Error toggling busy status:', error);
      Alert.alert('Error', 'Failed to update busy status. Please try again.', [{ text: 'OK' }]);
    } finally {
      setBusyLoading(false);
    }
  };

  const handleSaveLocation = async (locationData) => {
    if (!vendorId) return;
    try {
      const response = await apiService.updateVendorRestaurantLocation(vendorId, locationData);
      if (response.data.success) {
        Alert.alert('Success', 'Restaurant location updated successfully!');
      } else {
        Alert.alert('Error', response.data.message || 'Failed to update location');
      }
    } catch (error) {
      console.error('Error saving location:', error);
      Alert.alert('Error', 'Failed to save location. Please try again.');
    }
  };

  if (vendorLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.colors.partnerPrimary} />
          <Text style={styles.loadingText}>Loading partner dashboard...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!vendorId) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />
        <View style={styles.centerBox}>
          <Text style={styles.loadingText}>Vendor not authenticated</Text>
        </View>
      </SafeAreaView>
    );
  }

  const quickActions = [
    {
      key: 'orders',
      label: 'Orders',
      sub: 'Live kitchen feed',
      icon: 'receipt-long',
      bg: theme.colors.partnerPrimaryLight,
      color: theme.colors.partnerPrimaryDark,
      onPress: () => navigation.navigate('Orders'),
    },
    ...(vendorType !== 'gaon_mart'
      ? [
          {
            key: 'menu',
            label: 'Menu',
            sub: 'Stock & dishes',
            icon: 'restaurant-menu',
            bg: theme.colors.partnerReadyLight,
            color: theme.colors.partnerReady,
            onPress: () => navigation.navigate('ManageMenu'),
          },
        ]
      : []),
    {
      key: 'offers',
      label: 'Offers',
      sub: 'Coupons & promos',
      icon: 'local-offer',
      bg: theme.colors.partnerPendingLight,
      color: theme.colors.partnerPending,
      onPress: () => navigation.navigate('VendorOffers'),
    },
    {
      key: 'analytics',
      label: 'Analytics',
      sub: 'Sales trends',
      icon: 'insights',
      bg: theme.colors.partnerInfoLight,
      color: theme.colors.partnerInfo,
      onPress: () => navigation.navigate('SalesAnalytics'),
    },
    {
      key: 'reviews',
      label: 'Reviews',
      sub: `${dashboardData.averageRating || 0}★ rating`,
      icon: 'star',
      bg: '#FFF8E6',
      color: theme.colors.gold,
      onPress: () => navigation.navigate('ReviewsRatings'),
    },
    {
      key: 'location',
      label: 'Location',
      sub: 'Pin & address',
      icon: 'location-on',
      bg: theme.colors.partnerDangerLight,
      color: theme.colors.partnerDanger,
      onPress: () => setLocationModalVisible(true),
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.partnerPrimary}
            colors={[theme.colors.partnerPrimary]}
          />
        }
      >
        {/* Soft Warm Partner Header */}
        <LinearGradient colors={theme.gradients.partnerHeader} style={styles.header}>
          <View style={styles.headerRow}>
            <View style={styles.storeIconWrap}>
              <MaterialIcons name="storefront" size={24} color={theme.colors.partnerPrimaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.greetingText}>
                {vendorName ? `Hi, ${vendorName.split(' ')[0]}` : 'Partner Dashboard'}
              </Text>
              <Text style={styles.restaurantName} numberOfLines={1}>
                {restaurant?.name || 'My Restaurant'}
              </Text>
            </View>

            {/* Prominent Open / Closed Status Pill */}
            <TouchableOpacity
              onPress={toggleLiveStatus}
              disabled={liveLoading}
              activeOpacity={0.8}
              style={[
                styles.statusPill,
                isLive ? styles.statusPillOpen : styles.statusPillClosed,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isLive ? theme.colors.partnerReady : theme.colors.partnerDanger },
                ]}
              />
              <Text
                style={[
                  styles.statusPillText,
                  { color: isLive ? theme.colors.partnerReady : theme.colors.partnerDanger },
                ]}
              >
                {liveLoading ? '...' : isLive ? 'OPEN' : 'CLOSED'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Store Availability Control Card */}
          <View style={styles.controlCard}>
            <View style={styles.controlInfo}>
              <Text style={styles.controlTitle}>
                {isLive
                  ? isBusy
                    ? 'Kitchen Marked Busy'
                    : 'Accepting Live Orders'
                  : 'Store is Currently Closed'}
              </Text>
              <Text style={styles.controlSub}>
                {isLive
                  ? isBusy
                    ? 'Prep time notice is shown to customers.'
                    : 'Customers can browse and order right now.'
                  : 'Toggle Open so customers can place orders.'}
              </Text>
            </View>

            <View style={styles.controlActions}>
              <TouchableOpacity
                style={[
                  styles.ctrlBtn,
                  isLive ? styles.ctrlBtnClose : styles.ctrlBtnOpen,
                ]}
                onPress={toggleLiveStatus}
                disabled={liveLoading}
                activeOpacity={0.85}
              >
                <MaterialIcons
                  name={isLive ? 'pause-circle-outline' : 'play-circle-outline'}
                  size={18}
                  color="#FFFFFF"
                />
                <Text style={styles.ctrlBtnText}>
                  {liveLoading ? '...' : isLive ? 'Close Store' : 'Open Store'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.ctrlBtnSecondary,
                  !isLive
                    ? styles.ctrlBtnDisabled
                    : isBusy
                    ? styles.ctrlBtnBusyActive
                    : styles.ctrlBtnNormal,
                ]}
                onPress={toggleBusyStatus}
                disabled={busyLoading || !isLive}
                activeOpacity={0.85}
              >
                <MaterialIcons
                  name={isBusy ? 'hourglass-full' : 'timer'}
                  size={17}
                  color={
                    !isLive
                      ? theme.colors.textTertiary
                      : isBusy
                      ? theme.colors.partnerPending
                      : theme.colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.ctrlBtnSecondaryText,
                    !isLive
                      ? { color: theme.colors.textTertiary }
                      : isBusy
                      ? { color: theme.colors.partnerPending }
                      : { color: theme.colors.textSecondary },
                  ]}
                >
                  {busyLoading ? '...' : isBusy ? 'Busy On' : 'Mark Busy'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>

        {/* Offline Banner */}
        {!isLive && (
          <View style={styles.offlineBanner}>
            <MaterialIcons name="info-outline" size={20} color={theme.colors.partnerDanger} />
            <View style={{ flex: 1 }}>
              <Text style={styles.offlineTitle}>Your kitchen is hidden from customers</Text>
              <Text style={styles.offlineDesc}>Tap "Open Store" whenever you're ready to receive orders.</Text>
            </View>
          </View>
        )}

        {/* 2x2 KPI Bento Grid */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Today's Snapshot</Text>
          {loading && <ActivityIndicator size="small" color={theme.colors.partnerPrimary} />}
        </View>

        <View style={styles.bentoGrid}>
          <View style={styles.bentoCard}>
            <View style={styles.bentoTop}>
              <View style={[styles.bentoIcon, { backgroundColor: theme.colors.partnerPrimaryLight }]}>
                <MaterialIcons name="receipt-long" size={20} color={theme.colors.partnerPrimaryDark} />
              </View>
              <Text style={styles.bentoTag}>ORDERS</Text>
            </View>
            <Text style={styles.bentoValue}>{dashboardData.totalOrders || 0}</Text>
            <Text style={styles.bentoSub}>Total orders</Text>
          </View>

          <View style={styles.bentoCard}>
            <View style={styles.bentoTop}>
              <View style={[styles.bentoIcon, { backgroundColor: theme.colors.partnerReadyLight }]}>
                <MaterialIcons name="currency-rupee" size={20} color={theme.colors.partnerReady} />
              </View>
              <Text style={styles.bentoTag}>REVENUE</Text>
            </View>
            <Text style={styles.bentoValue}>₹{dashboardData.todayRevenue || 0}</Text>
            <Text style={styles.bentoSub}>
              Week ₹{dashboardData.thisWeekRevenue || 0}
            </Text>
          </View>

          <View style={styles.bentoCard}>
            <View style={styles.bentoTop}>
              <View style={[styles.bentoIcon, { backgroundColor: theme.colors.partnerPendingLight }]}>
                <MaterialIcons name="pending-actions" size={20} color={theme.colors.partnerPending} />
              </View>
              <Text style={styles.bentoTag}>PENDING</Text>
            </View>
            <Text style={[styles.bentoValue, dashboardData.pendingOrders > 0 && { color: theme.colors.partnerPending }]}>
              {dashboardData.pendingOrders || 0}
            </Text>
            <Text style={styles.bentoSub}>Needs action</Text>
          </View>

          <View style={styles.bentoCard}>
            <View style={styles.bentoTop}>
              <View style={[styles.bentoIcon, { backgroundColor: theme.colors.partnerInfoLight }]}>
                <MaterialIcons name="check-circle-outline" size={20} color={theme.colors.partnerInfo} />
              </View>
              <Text style={styles.bentoTag}>DONE</Text>
            </View>
            <Text style={styles.bentoValue}>{dashboardData.completedOrders || 0}</Text>
            <Text style={styles.bentoSub}>
              Month ₹{dashboardData.thisMonthRevenue || 0}
            </Text>
          </View>
        </View>

        {/* Quick Actions Grid */}
        <Text style={[styles.sectionTitle, { marginHorizontal: 16, marginBottom: 12 }]}>
          Quick Actions
        </Text>
        <View style={styles.quickGrid}>
          {quickActions.map((action) => (
            <TouchableOpacity
              key={action.key}
              style={styles.quickTile}
              onPress={action.onPress}
              activeOpacity={0.82}
            >
              <View style={[styles.quickIconCircle, { backgroundColor: action.bg }]}>
                <MaterialIcons name={action.icon} size={22} color={action.color} />
              </View>
              <Text style={styles.quickLabel} numberOfLines={1}>
                {action.label}
              </Text>
              <Text style={styles.quickSub} numberOfLines={1}>
                {action.sub}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Orders Preview */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Recent Orders</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Orders')} activeOpacity={0.7}>
            <Text style={styles.viewAllLink}>View All</Text>
          </TouchableOpacity>
        </View>

        {recentOrders.length === 0 ? (
          <View style={styles.emptyOrdersCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons name="inbox" size={28} color={theme.colors.partnerPrimaryDark} />
            </View>
            <Text style={styles.emptyTitle}>No recent orders yet</Text>
            <Text style={styles.emptySub}>
              Incoming kitchen orders will appear here in real time.
            </Text>
          </View>
        ) : (
          recentOrders.map((order, idx) => {
            const st = getOrderStatusStyle(order.status);
            const itemCount = Array.isArray(order.items)
              ? order.items.reduce((sum, i) => sum + (i.quantity || 1), 0)
              : 0;
            return (
              <TouchableOpacity
                key={order._id || order.orderId || idx}
                style={styles.recentOrderCard}
                onPress={() => navigation.navigate('Orders')}
                activeOpacity={0.82}
              >
                <View style={styles.recentTop}>
                  <Text style={styles.recentId}>
                    #{(order.orderId || String(order._id || '')).slice(-8).toUpperCase()}
                  </Text>
                  <View style={[styles.recentBadge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.recentBadgeText, { color: st.color }]}>
                      {st.label}
                    </Text>
                  </View>
                </View>
                <View style={styles.recentBottom}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.recentCustomer} numberOfLines={1}>
                      {order.customerInfo?.name || 'Customer'}
                    </Text>
                    <Text style={styles.recentMeta}>
                      {itemCount} {itemCount === 1 ? 'item' : 'items'}
                      {order.createdAt
                        ? ` • ${new Date(order.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : ''}
                    </Text>
                  </View>
                  <Text style={styles.recentPrice}>₹{order.totalAmount || 0}</Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      <RestaurantLocationModal
        visible={locationModalVisible}
        onClose={() => setLocationModalVisible(false)}
        onSave={handleSaveLocation}
        vendorId={vendorId}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.partnerCanvas,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 15,
    color: theme.colors.textSecondary,
    marginTop: 12,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 28,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  storeIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FFD9B8',
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadow.sm,
  },
  greetingText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  restaurantName: {
    fontSize: 21,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.4,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusPillOpen: {
    backgroundColor: theme.colors.partnerReadyLight,
    borderColor: '#BBEAD0',
  },
  statusPillClosed: {
    backgroundColor: theme.colors.partnerDangerLight,
    borderColor: '#FECACA',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  controlCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 16,
    ...theme.shadow.sm,
  },
  controlInfo: {
    marginBottom: 14,
  },
  controlTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 3,
  },
  controlSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    lineHeight: 17,
  },
  controlActions: {
    flexDirection: 'row',
    gap: 10,
  },
  ctrlBtn: {
    flex: 1.25,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  ctrlBtnOpen: {
    backgroundColor: theme.colors.partnerReady,
  },
  ctrlBtnClose: {
    backgroundColor: theme.colors.partnerDanger,
  },
  ctrlBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13.5,
  },
  ctrlBtnSecondary: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
  },
  ctrlBtnNormal: {
    backgroundColor: theme.colors.partnerCanvas,
    borderColor: theme.colors.partnerBorder,
  },
  ctrlBtnBusyActive: {
    backgroundColor: theme.colors.partnerPendingLight,
    borderColor: '#FDE68A',
  },
  ctrlBtnDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  ctrlBtnSecondaryText: {
    fontWeight: '800',
    fontSize: 13,
  },
  offlineBanner: {
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 10,
    backgroundColor: theme.colors.partnerDangerLight,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  offlineTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: theme.colors.partnerDanger,
    marginBottom: 2,
  },
  offlineDesc: {
    fontSize: 12,
    color: '#B91C1C',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 18,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: -0.2,
  },
  viewAllLink: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  bentoCard: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 14,
    marginBottom: 12,
    ...theme.shadow.sm,
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  bentoIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bentoTag: {
    fontSize: 10,
    fontWeight: '800',
    color: theme.colors.textTertiary,
    letterSpacing: 0.5,
  },
  bentoValue: {
    fontSize: 26,
    fontWeight: '900',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  bentoSub: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },
  quickTile: {
    width: '31.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    marginBottom: 10,
    ...theme.shadow.sm,
  },
  quickIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  quickLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 2,
  },
  quickSub: {
    fontSize: 10.5,
    fontWeight: '600',
    color: theme.colors.textTertiary,
  },
  emptyOrdersCard: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 24,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  recentOrderCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 14,
    ...theme.shadow.sm,
  },
  recentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  recentId: {
    fontSize: 14,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: 0.2,
  },
  recentBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  recentBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  recentBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recentCustomer: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.text,
  },
  recentMeta: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  recentPrice: {
    fontSize: 17,
    fontWeight: '900',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
});

export default VendorHomeScreen;
