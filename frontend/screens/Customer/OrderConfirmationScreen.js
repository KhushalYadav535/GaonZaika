import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { MotiView } from 'moti';
import { theme } from '../../utils/theme';

const OrderConfirmationScreen = ({ route, navigation }) => {
  const { order = {}, cart = [] } = route.params || {};
  const items = order.items || cart || [];
  const paymentMethod = order.paymentMethod || 'Cash on Delivery';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#E6F7ED" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Celebratory light-emerald top hero */}
        <LinearGradient
          colors={['#E6F7ED', '#F2FBF5', theme.colors.canvas]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.heroGradient}
        >
          {/* Decorative soft floating dots */}
          <MotiView
            from={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 250, type: 'spring' }}
            style={[styles.confettiDot, { top: 28, left: '18%', backgroundColor: '#FC8019', width: 10, height: 10 }]}
          />
          <MotiView
            from={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 320, type: 'spring' }}
            style={[styles.confettiDot, { top: 44, right: '16%', backgroundColor: '#0C831F', width: 8, height: 8 }]}
          />
          <MotiView
            from={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 380, type: 'spring' }}
            style={[styles.confettiDot, { top: 96, left: '12%', backgroundColor: '#F59E0B', width: 7, height: 7 }]}
          />
          <MotiView
            from={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 420, type: 'spring' }}
            style={[styles.confettiDot, { top: 102, right: '22%', backgroundColor: '#3B82F6', width: 9, height: 9 }]}
          />

          <MotiView
            from={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 14, delay: 80 }}
            style={styles.successHalo}
          >
            <MotiView
              from={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 12, delay: 140 }}
              style={styles.successIcon}
            >
              <MaterialIcons name="check" size={48} color="#FFFFFF" />
            </MotiView>
          </MotiView>

          <MotiView
            from={{ opacity: 0, translateY: 12 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ delay: 260 }}
            style={styles.heroTextWrap}
          >
            <Text style={styles.successTitle}>Order Placed!</Text>
            <Text style={styles.successSubtitle}>
              We've sent your order to the kitchen. Sit back & relax!
            </Text>

            <View style={styles.orderIdPill}>
              <MaterialIcons name="receipt-long" size={14} color={theme.colors.textSecondary} />
              <Text style={styles.orderIdPillText}>Order #{order.orderId}</Text>
              {order.status ? (
                <>
                  <View style={styles.pillDivider} />
                  <View style={styles.liveDot} />
                  <Text style={styles.orderIdStatusText}>{order.status}</Text>
                </>
              ) : null}
            </View>
          </MotiView>
        </LinearGradient>

        <View style={styles.bodyPad}>
          {/* Estimated delivery strip */}
          <MotiView
            from={{ opacity: 0, translateY: 14 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ delay: 340 }}
            style={styles.etaBanner}
          >
            <View style={styles.etaIconWrap}>
              <MaterialIcons name="delivery-dining" size={24} color={theme.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.etaLabel}>Estimated Arrival</Text>
              <Text style={styles.etaValue}>30 – 45 mins</Text>
            </View>
            <View style={styles.etaChip}>
              <MaterialIcons name="schedule" size={13} color={theme.colors.martPrimary} />
              <Text style={styles.etaChipText}>On time</Text>
            </View>
          </MotiView>

          {/* Order summary card */}
          <MotiView
            from={{ opacity: 0, translateY: 16 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ delay: 420 }}
            style={styles.card}
          >
            <View style={styles.restaurantRow}>
              <View style={styles.storeIconWrap}>
                <MaterialIcons name="storefront" size={20} color={theme.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.storeLabel}>Ordered from</Text>
                <Text style={styles.restaurantName} numberOfLines={1}>
                  {order.restaurantName || 'Restaurant'}
                </Text>
              </View>
              <View style={styles.statusBadge}>
                <Text style={styles.statusText}>{order.status || 'Confirmed'}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <Text style={styles.sectionTitle}>Order Summary</Text>
            {items.length > 0 ? (
              items.map((item, index) => (
                <View key={index} style={styles.orderItem}>
                  <View style={styles.qtyPill}>
                    <Text style={styles.itemQty}>{item.quantity}×</Text>
                  </View>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemPrice}>
                    ₹{Number(item.price || 0) * Number(item.quantity || 1)}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={styles.muted}>No items found for this order.</Text>
            )}

            <View style={styles.divider} />

            <Text style={styles.sectionTitle}>Delivery Details</Text>
            {order.customerInfo ? (
              <View style={styles.infoList}>
                <View style={styles.infoRow}>
                  <View style={styles.infoIconTile}>
                    <MaterialIcons name="person-outline" size={16} color={theme.colors.textSecondary} />
                  </View>
                  <Text style={styles.infoText}>{order.customerInfo.name || 'N/A'}</Text>
                </View>
                <View style={styles.infoRow}>
                  <View style={styles.infoIconTile}>
                    <MaterialIcons name="phone" size={16} color={theme.colors.textSecondary} />
                  </View>
                  <Text style={styles.infoText}>{order.customerInfo.phone || 'N/A'}</Text>
                </View>
                <View style={styles.infoRow}>
                  <View style={styles.infoIconTile}>
                    <MaterialIcons name="location-on" size={16} color={theme.colors.primary} />
                  </View>
                  <Text style={styles.infoText}>{order.customerInfo.address || 'N/A'}</Text>
                </View>
              </View>
            ) : (
              <Text style={styles.muted}>Delivery information not available</Text>
            )}

            <View style={styles.divider} />

            {/* Price Breakdown */}
            <Text style={styles.sectionTitle}>Bill Details</Text>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Item Subtotal</Text>
              <Text style={styles.paymentValue}>₹{order.subtotal || order.totalAmount}</Text>
            </View>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Delivery Fee</Text>
              <Text style={styles.paymentValue}>
                {order.deliveryFee === 0 ? (
                  <Text style={styles.freeText}>FREE</Text>
                ) : (
                  `₹${order.deliveryFee ?? 20}`
                )}
              </Text>
            </View>
            {order.couponDiscount > 0 && (
              <View style={styles.paymentRow}>
                <View style={styles.couponLabelRow}>
                  <MaterialIcons name="local-offer" size={15} color={theme.colors.martPrimary} />
                  <Text style={[styles.paymentLabel, { color: theme.colors.martPrimary, fontWeight: '700' }]}>
                    Coupon Discount{order.couponCode ? ` (${order.couponCode})` : ''}
                  </Text>
                </View>
                <Text style={[styles.paymentValue, { color: theme.colors.martPrimary }]}>
                  -₹{order.couponDiscount}
                </Text>
              </View>
            )}

            {order.couponDiscount > 0 && (
              <View style={styles.savingsBanner}>
                <MaterialIcons name="verified" size={16} color={theme.colors.martPrimary} />
                <Text style={styles.savingsText}>
                  You saved ₹{order.couponDiscount} on this order!
                </Text>
              </View>
            )}

            <View style={styles.dashedDivider} />

            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Payment Method</Text>
              <View style={styles.methodPill}>
                <MaterialIcons name="payments" size={13} color={theme.colors.textSecondary} />
                <Text style={styles.methodPillText}>{paymentMethod}</Text>
              </View>
            </View>
            <View style={[styles.paymentRow, { marginBottom: 0, marginTop: 4 }]}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalValue}>₹{order.totalAmount}</Text>
            </View>
          </MotiView>
        </View>
      </ScrollView>

      {/* Bottom Sticky Actions */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.trackBtn}
          onPress={() => navigation.navigate('CustomerTabs', { screen: 'Orders' })}
          activeOpacity={0.9}
        >
          <MaterialIcons name="near-me" size={20} color="#FFFFFF" />
          <Text style={styles.trackText}>Track Order Live</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.continueBtn}
          onPress={() => navigation.navigate('CustomerTabs', { screen: 'Home' })}
          activeOpacity={0.85}
        >
          <Text style={styles.continueText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  scrollContent: {
    paddingBottom: 24,
  },

  heroGradient: {
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 26,
    paddingHorizontal: 24,
    position: 'relative',
  },
  confettiDot: {
    position: 'absolute',
    borderRadius: 99,
    opacity: 0.7,
  },
  successHalo: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(12, 131, 31, 0.14)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  successIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: theme.colors.martPrimary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0C831F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 6,
  },
  heroTextWrap: {
    alignItems: 'center',
  },
  successTitle: {
    fontSize: 27,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    maxWidth: 280,
  },
  orderIdPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    borderRadius: theme.borderRadius.round,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 16,
    ...theme.shadow.sm,
  },
  orderIdPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.text,
  },
  pillDivider: {
    width: 1,
    height: 12,
    backgroundColor: theme.colors.border,
    marginHorizontal: 2,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.martPrimary,
  },
  orderIdStatusText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.martPrimary,
  },

  bodyPad: {
    paddingHorizontal: 16,
  },

  etaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FCE3CC',
    padding: 14,
    marginBottom: 14,
    ...theme.shadow.sm,
  },
  etaIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  etaLabel: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  etaValue: {
    fontSize: 17,
    color: theme.colors.text,
    fontWeight: '900',
    marginTop: 1,
    letterSpacing: -0.2,
  },
  etaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.martPrimaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.borderRadius.round,
  },
  etaChipText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: theme.colors.martPrimary,
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 16,
    ...theme.shadow.sm,
  },
  restaurantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  storeIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storeLabel: {
    fontSize: 11.5,
    color: theme.colors.textTertiary,
    fontWeight: '600',
  },
  restaurantName: {
    fontSize: 16,
    color: theme.colors.text,
    fontWeight: '800',
    marginTop: 1,
  },
  statusBadge: {
    backgroundColor: theme.colors.martPrimaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.borderRadius.round,
  },
  statusText: {
    color: theme.colors.martPrimary,
    fontSize: 11.5,
    fontWeight: '800',
  },

  divider: {
    height: 1,
    backgroundColor: '#EEF0F4',
    marginVertical: 15,
  },
  dashedDivider: {
    height: 1,
    backgroundColor: '#EEF0F4',
    marginVertical: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 12,
  },

  orderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 10,
  },
  qtyPill: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    minWidth: 32,
    alignItems: 'center',
  },
  itemQty: {
    fontSize: 12.5,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.text,
  },

  infoList: {
    gap: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoIconTile: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: theme.colors.canvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    color: theme.colors.textSecondary,
    lineHeight: 19,
  },
  muted: {
    color: theme.colors.textTertiary,
    fontStyle: 'italic',
    fontSize: 13,
  },

  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  couponLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  paymentLabel: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  paymentValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.text,
  },
  freeText: {
    color: theme.colors.martPrimary,
    fontWeight: '800',
  },
  savingsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.martPrimaryLight,
    borderWidth: 1,
    borderColor: '#C8F0D8',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 2,
    marginBottom: 4,
  },
  savingsText: {
    fontSize: 12.5,
    color: theme.colors.martPrimary,
    fontWeight: '800',
    flex: 1,
  },
  methodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.canvas,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  methodPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.text,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '900',
    color: theme.colors.martPrimary,
    letterSpacing: -0.3,
  },

  actions: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEF0F4',
  },
  trackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.primary,
    paddingVertical: 15,
    borderRadius: 14,
    shadowColor: '#FC8019',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  trackText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  continueBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
  },
  continueText: {
    color: theme.colors.text,
    fontSize: 14.5,
    fontWeight: '700',
  },
});

export default OrderConfirmationScreen;
