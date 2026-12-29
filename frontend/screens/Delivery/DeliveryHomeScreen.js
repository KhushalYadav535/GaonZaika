import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import apiService from '../../services/apiService';
import pushNotificationService from '../../services/pushNotificationService';
import { connectSocket, joinDeliveryRoom } from '../../services/socketService';
import { showToast } from '../../components/ToastProvider';
import { theme } from '../../utils/theme';

const DeliveryHomeScreen = ({ navigation }) => {
  const [status, setStatus] = useState('Offline');
  const [deliveryPerson, setDeliveryPerson] = useState(null);
  const [stats, setStats] = useState({
    todayDeliveries: 0,
    pendingDeliveries: 0,
    completedDeliveries: 0,
    earningsToday: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusLoading, setStatusLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasNewOrders, setHasNewOrders] = useState(false);

  useEffect(() => {
    loadDeliveryPersonData();
    initializePushNotifications();

    // Cleanup function
    return () => {
      pushNotificationService.cleanup();
    };
  }, []);

  useEffect(() => {
    if (!deliveryPerson?.id) return;
    loadStats();

    let mounted = true;
    let activeSocket = null;

    const handleNewDeliveryOrder = (payload) => {
      if (!mounted) return;
      setHasNewOrders(true);
      showToast(
        `New delivery order available!${payload?.orderId ? ` #${payload.orderId}` : ''}`,
        'info'
      );
      loadStats();
    };

    const handleOrderStatusUpdated = () => {
      if (!mounted) return;
      loadStats();
    };

    (async () => {
      const s = await connectSocket();
      if (!mounted || !s) return;
      activeSocket = s;
      s.on('newDeliveryOrder', handleNewDeliveryOrder);
      s.on('orderStatusUpdated', handleOrderStatusUpdated);
      joinDeliveryRoom();
    })();

    return () => {
      mounted = false;
      if (activeSocket) {
        activeSocket.off('newDeliveryOrder', handleNewDeliveryOrder);
        activeSocket.off('orderStatusUpdated', handleOrderStatusUpdated);
      }
    };
  }, [deliveryPerson?.id]);

  const loadDeliveryPersonData = async () => {
    try {
      const deliveryData = await AsyncStorage.getItem('deliveryData');
      if (deliveryData) {
        const parsedData = JSON.parse(deliveryData);
        setDeliveryPerson(parsedData);
        console.log('Delivery person data loaded:', parsedData);
      }
    } catch (error) {
      console.error('Error loading delivery person data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    if (!deliveryPerson?.id) return;
    try {
      const statsRes = await apiService.getDeliveryStats(deliveryPerson.id);
      if (statsRes.data?.success && statsRes.data?.data) {
        const d = statsRes.data.data;
        setStats({
          todayDeliveries: d.todayDeliveries || 0,
          pendingDeliveries: d.pendingDeliveries || 0,
          completedDeliveries: d.completedDeliveries || 0,
          earningsToday: Math.round(d.earningsToday || 0),
        });
        return;
      }
    } catch (statsError) {
      // Fallback to client-side calculation if stats endpoint is temporarily unavailable
      console.log('Stats endpoint unavailable, falling back to orders:', statsError?.message);
    }

    try {
      const response = await apiService.getDeliveryOrders(deliveryPerson.id);
      const orders = response.data?.data || [];

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const todayOrders = orders.filter((order) => new Date(order.createdAt) >= today);

      const pendingOrders = orders.filter((order) => order.status === 'Out for Delivery');

      const completedOrders = orders.filter((order) => order.status === 'Delivered');

      const todayCompleted = todayOrders.filter((order) => order.status === 'Delivered');

      const earningsToday = todayCompleted.reduce(
        (sum, order) => sum + order.totalAmount * 0.1,
        0
      );

      setStats({
        todayDeliveries: todayOrders.length,
        pendingDeliveries: pendingOrders.length,
        completedDeliveries: completedOrders.length,
        earningsToday: Math.round(earningsToday),
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  };

  const toggleStatus = async () => {
    setStatusLoading(true);
    try {
      let response;
      if (status === 'Online') {
        response = await apiService.goOffline();
      } else {
        response = await apiService.goOnline();
      }

      if (response.data?.success) {
        setStatus(status === 'Online' ? 'Offline' : 'Online');
        console.log('Status updated successfully:', response.data.message);
      } else {
        console.error('Failed to update status:', response.data?.message || response.data?.error);
      }
    } catch (error) {
      console.error('Error updating status:', error);
    } finally {
      setStatusLoading(false);
    }
  };

  const initializePushNotifications = async () => {
    try {
      await pushNotificationService.initialize();

      // Set up custom notification handler for new orders
      pushNotificationService.setupNotificationListeners();

      // Override the notification tap handler for delivery-specific logic
      pushNotificationService.handleNotificationTap = (response) => {
        const data = response.notification.request.content.data;

        if (data.type === 'new_order') {
          // Set new order indicator
          setHasNewOrders(true);

          // Show alert for new order and navigate to orders screen
          Alert.alert(
            'New Order Available!',
            'A new delivery order is available. Would you like to view it?',
            [
              { text: 'Later', style: 'cancel' },
              {
                text: 'View Orders',
                onPress: () => {
                  setHasNewOrders(false);
                  navigation.navigate('Orders');
                },
              },
            ]
          );
        }
      };
    } catch (error) {
      console.error('Error initializing push notifications:', error);
    }
  };

  const navigateToStackScreen = (screenName) => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate(screenName);
    } else {
      navigation.navigate(screenName);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.colors.riderCanvas} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.riderPrimary} />
          <Text style={styles.loadingText}>Loading Rider Hub...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!deliveryPerson) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.colors.riderCanvas} />
        <View style={styles.loadingContainer}>
          <MaterialIcons name="person-off" size={52} color="#6B7280" />
          <Text style={styles.loadingText}>Delivery person not authenticated</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isOnline = status === 'Online';
  const avgPerTrip =
    stats.todayDeliveries > 0 ? Math.round(stats.earningsToday / stats.todayDeliveries) : 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#E6F7ED" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.colors.riderPrimary]}
            tintColor={theme.colors.riderPrimary}
          />
        }
      >
        {/* Soft Emerald Outdoor Header */}
        <LinearGradient colors={theme.gradients.riderHeader} style={styles.headerGradient}>
          <MotiView
            from={{ opacity: 0, translateY: -12 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 350 }}
            style={styles.headerRow}
          >
            <View style={styles.avatarRing}>
              <MaterialIcons name="two-wheeler" size={28} color={theme.colors.riderPrimary} />
            </View>
            <View style={styles.headerTextWrap}>
              <Text style={styles.greetingText}>Ready to roll</Text>
              <Text style={styles.partnerName} numberOfLines={1}>
                {deliveryPerson.name}
              </Text>
              <View style={styles.vehicleRow}>
                <MaterialIcons name="confirmation-number" size={12} color="#4B5563" />
                <Text style={styles.partnerVehicle}>
                  {deliveryPerson.vehicleDetails?.number || 'Vehicle N/A'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.statusBadge,
                isOnline ? styles.statusBadgeOnline : styles.statusBadgeOffline,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isOnline ? theme.colors.riderPrimary : '#DC2626' },
                ]}
              />
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: isOnline ? theme.colors.riderPrimaryDark : '#DC2626' },
                ]}
              >
                {isOnline ? 'ONLINE' : 'OFFLINE'}
              </Text>
            </View>
          </MotiView>

          {/* Prominent Online / Offline Toggle Card */}
          <MotiView
            from={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'timing', duration: 350, delay: 60 }}
          >
            <TouchableOpacity
              onPress={toggleStatus}
              disabled={statusLoading}
              activeOpacity={0.88}
              style={styles.toggleShadowWrap}
            >
              {isOnline ? (
                <LinearGradient
                  colors={theme.gradients.riderOnline}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.toggleCardOnline}
                >
                  <View style={styles.toggleLeft}>
                    <View style={styles.toggleIconCircleOnline}>
                      <MaterialIcons name="wifi-tethering" size={24} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.toggleTitleOnline}>You are Online</Text>
                      <Text style={styles.toggleSubtitleOnline}>
                        Receiving live orders around you
                      </Text>
                    </View>
                  </View>

                  <View style={styles.toggleActionPillOnline}>
                    {statusLoading ? (
                      <ActivityIndicator size="small" color={theme.colors.riderPrimaryDark} />
                    ) : (
                      <>
                        <MaterialIcons
                          name="power-settings-new"
                          size={16}
                          color={theme.colors.riderPrimaryDark}
                        />
                        <Text style={styles.toggleActionTextOnline}>OFFLINE</Text>
                      </>
                    )}
                  </View>
                </LinearGradient>
              ) : (
                <View style={styles.toggleCardOffline}>
                  <View style={styles.toggleLeft}>
                    <View style={styles.toggleIconCircleOffline}>
                      <View style={styles.offlineRedDot} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.toggleTitleOffline}>You are Offline</Text>
                      <Text style={styles.toggleSubtitleOffline}>
                        Tap to go online and receive trips
                      </Text>
                    </View>
                  </View>

                  <View style={styles.toggleActionPillOffline}>
                    {statusLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <MaterialIcons name="power-settings-new" size={16} color="#FFFFFF" />
                        <Text style={styles.toggleActionTextOffline}>GO ONLINE</Text>
                      </>
                    )}
                  </View>
                </View>
              )}
            </TouchableOpacity>
          </MotiView>
        </LinearGradient>

        <View style={styles.bodyPadding}>
          {/* New Order Alert Banner */}
          {hasNewOrders && (
            <MotiView
              from={{ opacity: 0, translateY: -8 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 280 }}
            >
              <TouchableOpacity
                style={styles.newOrderBanner}
                activeOpacity={0.85}
                onPress={() => {
                  setHasNewOrders(false);
                  navigation.navigate('Orders');
                }}
              >
                <View style={styles.newOrderIconWrap}>
                  <MaterialIcons name="notifications-active" size={22} color="#FC8019" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.newOrderTitle}>New Order Waiting!</Text>
                  <Text style={styles.newOrderSubtitle}>
                    Tap to review pickup and payout details
                  </Text>
                </View>
                <View style={styles.newOrderBtn}>
                  <Text style={styles.newOrderBtnText}>VIEW</Text>
                  <MaterialIcons name="arrow-forward" size={14} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
            </MotiView>
          )}

          {/* Today's Earnings Hero Card */}
          <MotiView
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 350, delay: 100 }}
          >
            <TouchableOpacity
              style={styles.earningsHeroCard}
              activeOpacity={0.88}
              onPress={() => navigateToStackScreen('EarningsHistory')}
            >
              <View style={styles.earningsAccentStripe} />
              <View style={styles.earningsContent}>
                <View style={styles.earningsTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.earningsEyebrow}>TODAY'S EARNINGS</Text>
                    <Text style={styles.earningsValue}>₹{stats.earningsToday}</Text>
                  </View>
                  <View style={styles.earningsIconBadge}>
                    <MaterialIcons
                      name="account-balance-wallet"
                      size={28}
                      color={theme.colors.riderPrimary}
                    />
                  </View>
                </View>

                <View style={styles.earningsSubRow}>
                  <View style={styles.earningsSubItem}>
                    <Text style={styles.earningsSubLabel}>Today's Trips</Text>
                    <Text style={styles.earningsSubValue}>{stats.todayDeliveries}</Text>
                  </View>
                  <View style={styles.earningsDivider} />
                  <View style={styles.earningsSubItem}>
                    <Text style={styles.earningsSubLabel}>Completed</Text>
                    <Text style={[styles.earningsSubValue, { color: theme.colors.riderPrimary }]}>
                      {stats.completedDeliveries}
                    </Text>
                  </View>
                  <View style={styles.earningsDivider} />
                  <View style={styles.earningsSubItem}>
                    <Text style={styles.earningsSubLabel}>Avg / Trip</Text>
                    <Text style={styles.earningsSubValue}>₹{avgPerTrip}</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          </MotiView>

          {/* 2x2 Stats Bento */}
          <Text style={styles.sectionTitle}>Today at a Glance</Text>
          <View style={styles.bentoGrid}>
            <View style={styles.bentoRow}>
              <MotiView
                from={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ delay: 140 }}
                style={styles.bentoCard}
              >
                <View style={[styles.bentoIconWrap, { backgroundColor: '#FFF4EB' }]}>
                  <MaterialIcons name="local-shipping" size={22} color="#FC8019" />
                </View>
                <Text style={styles.bentoValue}>{stats.todayDeliveries}</Text>
                <Text style={styles.bentoLabel}>Today</Text>
              </MotiView>

              <MotiView
                from={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ delay: 180 }}
                style={styles.bentoCard}
              >
                <View style={[styles.bentoIconWrap, { backgroundColor: '#EFF6FF' }]}>
                  <MaterialIcons name="delivery-dining" size={22} color="#2563EB" />
                </View>
                <Text style={styles.bentoValue}>{stats.pendingDeliveries}</Text>
                <Text style={styles.bentoLabel}>Active</Text>
              </MotiView>
            </View>

            <View style={styles.bentoRow}>
              <MotiView
                from={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ delay: 220 }}
                style={styles.bentoCard}
              >
                <View style={[styles.bentoIconWrap, { backgroundColor: '#ECFBF4' }]}>
                  <MaterialIcons name="check-circle" size={22} color={theme.colors.riderPrimary} />
                </View>
                <Text style={styles.bentoValue}>{stats.completedDeliveries}</Text>
                <Text style={styles.bentoLabel}>Completed</Text>
              </MotiView>

              <MotiView
                from={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ delay: 260 }}
                style={styles.bentoCard}
              >
                <View style={[styles.bentoIconWrap, { backgroundColor: '#ECFBF4' }]}>
                  <MaterialIcons
                    name="currency-rupee"
                    size={22}
                    color={theme.colors.riderPrimary}
                  />
                </View>
                <Text style={[styles.bentoValue, { color: theme.colors.riderPrimaryDark }]}>
                  ₹{stats.earningsToday}
                </Text>
                <Text style={styles.bentoLabel}>Earnings Today</Text>
              </MotiView>
            </View>
          </View>

          {/* Quick-Access Grid */}
          <Text style={styles.sectionTitle}>Quick Access</Text>
          <View style={styles.quickGrid}>
            <View style={styles.quickRow}>
              <TouchableOpacity
                style={styles.quickCard}
                activeOpacity={0.85}
                onPress={() => {
                  setHasNewOrders(false);
                  navigation.navigate('Orders');
                }}
              >
                <View style={[styles.quickIconWrap, { backgroundColor: '#FFF4EB' }]}>
                  <MaterialIcons name="list-alt" size={22} color="#FC8019" />
                  {hasNewOrders && (
                    <View style={styles.notificationBadge}>
                      <Text style={styles.notificationText}>!</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.quickCardTitle}>Orders</Text>
                <Text style={styles.quickCardSubtitle}>Dispatch queue</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickCard}
                activeOpacity={0.85}
                onPress={() => navigateToStackScreen('EarningsHistory')}
              >
                <View style={[styles.quickIconWrap, { backgroundColor: '#ECFBF4' }]}>
                  <MaterialIcons
                    name="account-balance-wallet"
                    size={22}
                    color={theme.colors.riderPrimary}
                  />
                </View>
                <Text style={styles.quickCardTitle}>Earnings</Text>
                <Text style={styles.quickCardSubtitle}>Daily payouts</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.quickRow}>
              <TouchableOpacity
                style={styles.quickCard}
                activeOpacity={0.85}
                onPress={() => navigateToStackScreen('DeliveryHistory')}
              >
                <View style={[styles.quickIconWrap, { backgroundColor: '#EFF6FF' }]}>
                  <MaterialIcons name="history" size={22} color="#2563EB" />
                </View>
                <Text style={styles.quickCardTitle}>History</Text>
                <Text style={styles.quickCardSubtitle}>Past deliveries</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickCard}
                activeOpacity={0.85}
                onPress={() => navigateToStackScreen('PerformanceReport')}
              >
                <View style={[styles.quickIconWrap, { backgroundColor: '#FFFBEB' }]}>
                  <MaterialIcons name="insights" size={22} color="#D97706" />
                </View>
                <Text style={styles.quickCardTitle}>Performance</Text>
                <Text style={styles.quickCardSubtitle}>Ratings & stats</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.riderCanvas,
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
    textAlign: 'center',
  },
  scrollContent: {
    paddingBottom: 28,
  },
  headerGradient: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#C9F0DA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  headerTextWrap: {
    flex: 1,
    marginRight: 8,
  },
  greetingText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.riderPrimaryDark,
    letterSpacing: 0.3,
  },
  partnerName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  partnerVehicle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  statusBadgeOnline: {
    backgroundColor: '#ECFBF4',
    borderColor: '#86EFAC',
  },
  statusBadgeOffline: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  toggleShadowWrap: {
    borderRadius: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  toggleCardOnline: {
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  toggleCardOffline: {
    borderRadius: 18,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E6EAEF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  toggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  toggleIconCircleOnline: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleIconCircleOffline: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  offlineRedDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#DC2626',
  },
  toggleTitleOnline: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  toggleSubtitleOnline: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
    marginTop: 2,
  },
  toggleTitleOffline: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  toggleSubtitleOffline: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 2,
  },
  toggleActionPillOnline: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 4,
    minWidth: 92,
    justifyContent: 'center',
  },
  toggleActionTextOnline: {
    fontSize: 11.5,
    fontWeight: '900',
    color: theme.colors.riderPrimaryDark,
    letterSpacing: 0.4,
  },
  toggleActionPillOffline: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.riderPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 4,
    minWidth: 98,
    justifyContent: 'center',
  },
  toggleActionTextOffline: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  bodyPadding: {
    paddingHorizontal: 16,
  },
  newOrderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF4EB',
    borderWidth: 1.5,
    borderColor: '#FC8019',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    gap: 12,
  },
  newOrderIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  newOrderTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#9A3412',
  },
  newOrderSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#C2410C',
    marginTop: 1,
  },
  newOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FC8019',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  newOrderBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  earningsHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 22,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  earningsAccentStripe: {
    width: 6,
    backgroundColor: theme.colors.riderPrimary,
  },
  earningsContent: {
    flex: 1,
    padding: 18,
  },
  earningsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  earningsEyebrow: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.8,
  },
  earningsValue: {
    fontSize: 34,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 4,
    letterSpacing: -0.6,
  },
  earningsIconBadge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  earningsSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F6F7F9',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  earningsSubItem: {
    flex: 1,
    alignItems: 'center',
  },
  earningsSubLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    marginBottom: 2,
  },
  earningsSubValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  earningsDivider: {
    width: 1,
    height: 26,
    backgroundColor: '#E6EAEF',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 12,
  },
  bentoGrid: {
    gap: 10,
    marginBottom: 22,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  bentoCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  bentoIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  bentoValue: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  bentoLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#6B7280',
    marginTop: 2,
  },
  quickGrid: {
    gap: 10,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  quickIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    position: 'relative',
  },
  quickCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  quickCardSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 2,
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#DC2626',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  notificationText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
});

export default DeliveryHomeScreen;
