import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import apiService from '../../services/apiService';
import { formatDeliveryAddress } from '../../utils/addressUtils';
import { theme } from '../../utils/theme';

const OrderDetailScreen = ({ route, navigation }) => {
  const { orderId } = route.params;
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    loadOrderDetails();
  }, [orderId]);

  // Refresh order details when screen is focused (e.g., after OTP verification)
  useFocusEffect(
    React.useCallback(() => {
      if (orderId) {
        loadOrderDetails();
      }
    }, [orderId])
  );

  const loadOrderDetails = async () => {
    try {
      setLoading(true);
      const response = await apiService.getOrderDetails(orderId);
      if (response.data && response.data.success) {
        setOrder(response.data.data);
      } else {
        Alert.alert('Error', 'Failed to load order details');
      }
    } catch (error) {
      console.error('Error loading order details:', error);
      Alert.alert('Error', 'Failed to load order details');
    } finally {
      setLoading(false);
    }
  };

  const handleCallCustomer = () => {
    if (order?.customerInfo?.phone) {
      Linking.openURL(`tel:${order.customerInfo.phone}`);
    } else {
      Alert.alert('Unavailable', 'Customer phone number is not available.');
    }
  };

  const handleNavigate = (addressString) => {
    const query =
      addressString ||
      order?.customerInfo?.address ||
      formatDeliveryAddress(order?.customerInfo?.deliveryDetails);
    if (!query) {
      Alert.alert('Unavailable', 'Delivery address is not available.');
      return;
    }
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Unable to open maps app.');
    });
  };

  const handleUpdateStatus = async (newStatus) => {
    setUpdating(true);
    try {
      const response = await apiService.updateOrderStatus(orderId, newStatus);
      if (response.data && response.data.success) {
        Alert.alert('Success', `Order status updated to ${newStatus}`);
        loadOrderDetails(); // Refresh order details
      } else {
        Alert.alert('Error', 'Failed to update order status');
      }
    } catch (error) {
      console.error('Error updating order status:', error);
      Alert.alert('Error', 'Failed to update order status');
    } finally {
      setUpdating(false);
    }
  };

  const handleVerifyOTP = () => {
    navigation.navigate('DeliveryOTP', {
      orderId: order?._id || orderId,
      orderDetails: order,
    });
  };

  const getStatusTheme = (status) => {
    switch (status) {
      case 'Out for Delivery':
        return { bg: '#FFF4EB', text: '#C2410C', border: '#FDBA74', icon: 'delivery-dining' };
      case 'Arriving Soon':
        return { bg: '#FFFBEB', text: '#B45309', border: '#FCD34D', icon: 'notifications-active' };
      case 'Delivered':
        return { bg: '#ECFBF4', text: '#096718', border: '#86EFAC', icon: 'check-circle' };
      case 'Ready for Delivery':
        return { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', icon: 'inventory' };
      default:
        return { bg: '#F1F5F9', text: '#475569', border: '#CBD5E1', icon: 'receipt' };
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.riderPrimary} />
          <Text style={styles.loadingText}>Loading order details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#0F172A" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Trip Sheet</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.errorContainer}>
          <MaterialIcons name="error-outline" size={64} color="#DC2626" />
          <Text style={styles.errorText}>Order not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const statusTheme = getStatusTheme(order.status);
  const paymentMethodStr = String(order.paymentMethod || order.payment?.method || '').toLowerCase();
  const isCod = paymentMethodStr.includes('cod') || paymentMethodStr.includes('cash');
  const fullDropAddress =
    order.customerInfo?.address || formatDeliveryAddress(order.customerInfo?.deliveryDetails);
  const restaurantAddress =
    order.restaurantId?.address?.fullAddress || 'Address not available';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Crisp Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.8}
        >
          <MaterialIcons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Order #{order.orderId}</Text>
          <Text style={styles.headerSubtitle}>Trip Sheet</Text>
        </View>
        <TouchableOpacity
          onPress={loadOrderDetails}
          style={styles.headerActionBtn}
          activeOpacity={0.8}
        >
          <MaterialIcons name="refresh" size={20} color={theme.colors.riderPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Status Banner */}
        <View
          style={[
            styles.statusCard,
            { backgroundColor: statusTheme.bg, borderColor: statusTheme.border },
          ]}
        >
          <View style={styles.statusLeft}>
            <View style={[styles.statusIconCircle, { backgroundColor: '#FFFFFF' }]}>
              <MaterialIcons name={statusTheme.icon} size={22} color={statusTheme.text} />
            </View>
            <View>
              <Text style={styles.statusCaption}>CURRENT STATUS</Text>
              <Text style={[styles.statusValue, { color: statusTheme.text }]}>
                {order.status}
              </Text>
            </View>
          </View>
          <View style={styles.amountBadge}>
            <Text style={styles.amountBadgeLabel}>ORDER</Text>
            <Text style={styles.amountBadgeValue}>₹{order.totalAmount}</Text>
          </View>
        </View>

        {/* Payment Collection Highlight */}
        <View style={[styles.paymentBanner, isCod ? styles.codBanner : styles.paidBanner]}>
          <View style={[styles.paymentIconWrap, isCod ? styles.codIconWrap : styles.paidIconWrap]}>
            <MaterialIcons
              name={isCod ? 'payments' : 'verified'}
              size={22}
              color={isCod ? '#B45309' : theme.colors.riderPrimary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.paymentTitle,
                { color: isCod ? '#92400E' : theme.colors.riderPrimaryDark },
              ]}
            >
              {isCod ? 'COLLECT CASH ON DELIVERY' : 'PAID ONLINE'}
            </Text>
            <Text
              style={[
                styles.paymentSub,
                { color: isCod ? '#B45309' : theme.colors.riderPrimary },
              ]}
            >
              {isCod
                ? `Collect ₹${order.totalAmount} from the customer before handover`
                : 'No cash collection required at doorstep'}
            </Text>
          </View>
          {isCod && (
            <Text style={styles.codAmount}>₹{order.totalAmount}</Text>
          )}
        </View>

        {/* Pickup -> Drop Route Card with Vertical Connector */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>ROUTE DETAILS</Text>

          <View style={styles.routeContainer}>
            <View style={styles.routeTrack}>
              <View style={[styles.routeDot, { backgroundColor: '#FC8019' }]} />
              <View style={styles.routeLine} />
              <View style={[styles.routeDot, { backgroundColor: theme.colors.riderPrimary }]} />
            </View>

            <View style={styles.routeStops}>
              {/* Pickup Restaurant */}
              <View style={styles.stopCard}>
                <View style={styles.stopHeaderRow}>
                  <Text style={styles.stopTagPickup}>PICKUP • RESTAURANT</Text>
                  {order.restaurantId?.address?.fullAddress ? (
                    <TouchableOpacity
                      onPress={() => handleNavigate(order.restaurantId.address.fullAddress)}
                      style={styles.miniNavBtn}
                    >
                      <MaterialIcons name="directions" size={14} color="#2563EB" />
                      <Text style={styles.miniNavText}>Map</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                <Text style={styles.stopName}>{order.restaurantId?.name || 'Restaurant'}</Text>
                <Text style={styles.stopAddress}>{restaurantAddress}</Text>
              </View>

              {/* Drop Customer */}
              <View style={[styles.stopCard, { marginTop: 14 }]}>
                <Text style={styles.stopTagDrop}>DROP • CUSTOMER</Text>
                <Text style={styles.stopName}>{order.customerInfo?.name || 'N/A'}</Text>
                <Text style={styles.stopAddress}>{fullDropAddress || 'N/A'}</Text>

                {order.customerInfo?.deliveryDetails ? (
                  <View style={styles.detailedAddress}>
                    {order.customerInfo.deliveryDetails.houseNumber ? (
                      <View style={styles.addressDetailRow}>
                        <MaterialIcons name="home" size={15} color="#6B7280" />
                        <Text style={styles.detailText}>
                          {order.customerInfo.deliveryDetails.houseNumber}
                        </Text>
                      </View>
                    ) : null}
                    {order.customerInfo.deliveryDetails.apartment ? (
                      <View style={styles.addressDetailRow}>
                        <MaterialIcons name="apartment" size={15} color="#6B7280" />
                        <Text style={styles.detailText}>
                          {order.customerInfo.deliveryDetails.apartment}
                        </Text>
                      </View>
                    ) : null}
                    {order.customerInfo.deliveryDetails.floor ? (
                      <View style={styles.addressDetailRow}>
                        <MaterialIcons name="layers" size={15} color="#6B7280" />
                        <Text style={styles.detailText}>
                          Floor: {order.customerInfo.deliveryDetails.floor}
                        </Text>
                      </View>
                    ) : null}
                    {order.customerInfo.deliveryDetails.landmark ? (
                      <View style={styles.addressDetailRow}>
                        <MaterialIcons name="place" size={15} color="#6B7280" />
                        <Text style={styles.detailText}>
                          Near: {order.customerInfo.deliveryDetails.landmark}
                        </Text>
                      </View>
                    ) : null}
                    {order.customerInfo.deliveryDetails.area ? (
                      <View style={styles.addressDetailRow}>
                        <MaterialIcons name="location-city" size={15} color="#6B7280" />
                        <Text style={styles.detailText}>
                          {order.customerInfo.deliveryDetails.area}
                        </Text>
                      </View>
                    ) : null}
                    {order.customerInfo.deliveryDetails.city &&
                    order.customerInfo.deliveryDetails.pincode ? (
                      <View style={styles.addressDetailRow}>
                        <MaterialIcons name="location-on" size={15} color="#6B7280" />
                        <Text style={styles.detailText}>
                          {order.customerInfo.deliveryDetails.city} -{' '}
                          {order.customerInfo.deliveryDetails.pincode}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {order.customerInfo?.deliveryDetails?.additionalInstructions ? (
                  <View style={styles.instructionsContainer}>
                    <MaterialIcons name="info" size={16} color="#C2410C" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.instructionsTitle}>Special Instructions</Text>
                      <Text style={styles.instructionsText}>
                        {order.customerInfo.deliveryDetails.additionalInstructions}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          {/* Big Thumb-Friendly Call & Navigate Pills */}
          <View style={styles.contactButtonsRow}>
            <TouchableOpacity
              style={styles.callPill}
              onPress={handleCallCustomer}
              activeOpacity={0.85}
            >
              <MaterialIcons name="call" size={20} color="#2563EB" />
              <Text style={styles.callPillText}>
                Call Customer
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navPill}
              onPress={() => handleNavigate(fullDropAddress)}
              activeOpacity={0.85}
            >
              <MaterialIcons name="navigation" size={20} color={theme.colors.riderPrimary} />
              <Text style={styles.navPillText}>Navigate</Text>
            </TouchableOpacity>
          </View>
          {order.customerInfo?.phone ? (
            <Text style={styles.phoneCaption}>{order.customerInfo.phone}</Text>
          ) : null}
        </View>

        {/* Itemized Order Bag */}
        <View style={styles.card}>
          <View style={styles.bagHeader}>
            <View style={styles.bagTitleRow}>
              <MaterialIcons name="shopping-bag" size={20} color="#FC8019" />
              <Text style={styles.cardTitle}>Order Bag</Text>
            </View>
            <View style={styles.itemCountPill}>
              <Text style={styles.itemCountText}>
                {Array.isArray(order.items) ? order.items.length : 0} items
              </Text>
            </View>
          </View>

          <View style={styles.itemsContainer}>
            {Array.isArray(order.items) &&
              order.items.map((item, index) => (
                <View key={index} style={styles.orderItem}>
                  <View style={styles.qtyBadge}>
                    <Text style={styles.qtyBadgeText}>{item.quantity}×</Text>
                  </View>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemPrice}>₹{item.price * item.quantity}</Text>
                </View>
              ))}
          </View>

          <View style={styles.totalSection}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>₹{order.subtotal}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Delivery Fee</Text>
              <Text style={styles.totalValue}>₹{order.deliveryFee}</Text>
            </View>
            <View style={[styles.totalRow, styles.grandTotal]}>
              <Text style={styles.grandTotalLabel}>Total Amount</Text>
              <Text style={styles.grandTotalValue}>₹{order.totalAmount}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Action Bar */}
      <View style={styles.stickyFooter}>
        {order.status === 'Ready for Delivery' && (
          <TouchableOpacity
            style={styles.primaryFooterBtn}
            onPress={() => handleUpdateStatus('Out for Delivery')}
            disabled={updating}
            activeOpacity={0.88}
          >
            {updating ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <MaterialIcons name="local-shipping" size={22} color="#FFFFFF" />
                <Text style={styles.primaryFooterText}>Pick Up & Start Delivery</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {['Out for Delivery', 'Arriving Soon'].includes(order.status) && (
          <View style={styles.footerStack}>
            <View style={styles.footerSecondaryRow}>
              {order.status === 'Out for Delivery' && (
                <TouchableOpacity
                  style={styles.alertBtn}
                  onPress={() => handleUpdateStatus('Arriving Soon')}
                  disabled={updating}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="notifications-active" size={18} color="#C2410C" />
                  <Text style={styles.alertBtnText}>Arriving Soon</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.markDeliveredOutlineBtn}
                onPress={() => handleUpdateStatus('Delivered')}
                disabled={updating}
                activeOpacity={0.85}
              >
                {updating ? (
                  <ActivityIndicator size="small" color={theme.colors.riderPrimary} />
                ) : (
                  <>
                    <MaterialIcons name="done-all" size={18} color={theme.colors.riderPrimaryDark} />
                    <Text style={styles.markDeliveredText}>Mark Delivered</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.primaryFooterBtn}
              onPress={handleVerifyOTP}
              disabled={updating}
              activeOpacity={0.88}
            >
              <MaterialIcons name="verified-user" size={22} color="#FFFFFF" />
              <Text style={styles.primaryFooterText}>Verify OTP & Handover</Text>
            </TouchableOpacity>
          </View>
        )}

        {order.status === 'Delivered' && (
          <View style={styles.completedBanner}>
            <MaterialIcons name="check-circle" size={22} color={theme.colors.riderPrimary} />
            <Text style={styles.completedBannerText}>Order Delivered Successfully</Text>
          </View>
        )}
      </View>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E6EAEF',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F3F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  headerActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4B5563',
    marginTop: 12,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#4B5563',
    marginTop: 14,
  },
  statusCard: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  statusIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusCaption: {
    fontSize: 10,
    fontWeight: '800',
    color: '#4B5563',
    letterSpacing: 0.7,
  },
  statusValue: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  amountBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignItems: 'center',
  },
  amountBadgeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.5,
  },
  amountBadgeValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  paymentBanner: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  codBanner: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  paidBanner: {
    backgroundColor: '#ECFBF4',
    borderColor: '#86EFAC',
  },
  paymentIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  codIconWrap: {
    backgroundColor: '#FEF3C7',
  },
  paidIconWrap: {
    backgroundColor: '#DCFCE7',
  },
  paymentTitle: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  paymentSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  codAmount: {
    fontSize: 18,
    fontWeight: '900',
    color: '#92400E',
  },
  card: {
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
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  routeContainer: {
    flexDirection: 'row',
  },
  routeTrack: {
    width: 20,
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 14,
    marginRight: 10,
  },
  routeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  routeLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#CBD5E1',
    marginVertical: 4,
  },
  routeStops: {
    flex: 1,
  },
  stopCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  stopHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  stopTagPickup: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#C2410C',
    letterSpacing: 0.6,
  },
  stopTagDrop: {
    fontSize: 10.5,
    fontWeight: '900',
    color: theme.colors.riderPrimaryDark,
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  miniNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 3,
  },
  miniNavText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2563EB',
  },
  stopName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  stopAddress: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#4B5563',
    lineHeight: 19,
    marginTop: 3,
  },
  detailedAddress: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 6,
  },
  addressDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    flex: 1,
  },
  instructionsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#FED7AA',
    padding: 10,
    borderRadius: 10,
    marginTop: 10,
    gap: 8,
  },
  instructionsTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#9A3412',
    marginBottom: 2,
  },
  instructionsText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#7C2D12',
    lineHeight: 18,
  },
  contactButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  callPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
  },
  callPillText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#2563EB',
  },
  navPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
  },
  navPillText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.riderPrimaryDark,
  },
  phoneCaption: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 8,
  },
  bagHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  bagTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  itemCountPill: {
    backgroundColor: '#F1F3F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  itemCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4B5563',
  },
  itemsContainer: {
    marginBottom: 12,
  },
  orderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F6',
    gap: 10,
  },
  qtyBadge: {
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 8,
    minWidth: 34,
    paddingHorizontal: 6,
    paddingVertical: 3,
    alignItems: 'center',
  },
  qtyBadgeText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#C2410C',
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  itemPrice: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  totalSection: {
    paddingTop: 8,
    gap: 6,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  totalValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  grandTotal: {
    borderTopWidth: 1,
    borderTopColor: '#E6EAEF',
    paddingTop: 10,
    marginTop: 4,
  },
  grandTotalLabel: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  grandTotalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: theme.colors.riderPrimaryDark,
  },
  stickyFooter: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E6EAEF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 10,
  },
  footerStack: {
    gap: 10,
  },
  footerSecondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  alertBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#FDBA74',
    paddingVertical: 11,
    borderRadius: 12,
    gap: 6,
  },
  alertBtnText: {
    color: '#C2410C',
    fontSize: 13,
    fontWeight: '800',
  },
  markDeliveredOutlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingVertical: 11,
    borderRadius: 12,
    gap: 6,
  },
  markDeliveredText: {
    color: theme.colors.riderPrimaryDark,
    fontSize: 13,
    fontWeight: '800',
  },
  primaryFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.riderPrimary,
    paddingVertical: 15,
    borderRadius: 14,
    gap: 8,
  },
  primaryFooterText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  completedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
  },
  completedBannerText: {
    color: theme.colors.riderPrimaryDark,
    fontSize: 15,
    fontWeight: '900',
  },
});

export default OrderDetailScreen;
