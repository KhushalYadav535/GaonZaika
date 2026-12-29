import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../utils/theme';

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  card: '#FFFFFF',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
  primaryBorder: '#FFD7B5',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  emeraldSoft: theme?.colors?.martPrimaryLight || '#ECFBF4',
  emeraldBorder: '#C6F0D6',
  gold: theme?.colors?.gold || '#D97706',
};

const CartBillSummary = ({
  onLayout,
  subtotal = 0,
  deliveryFee = 0,
  customerDeliveryFee = 0,
  freeDeliverySaving = 0,
  isRainModeActive = false,
  surgeFee = 0,
  appliedCoupon,
  couponDiscount = 0,
  useZaikaCoins = false,
  zaikaCoins = 0,
  selectedTip = 0,
  grandTotal = 0,
  totalSavings = 0,
  restaurantMinOrder = 0,
  isMinimumOrderMet = true,
  shortfallAmount = 0,
}) => {
  return (
    <View style={styles.card} onLayout={onLayout}>
      <View style={styles.billHeaderRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={[styles.sectionIconTile, { backgroundColor: '#F1F3F6' }]}>
            <MaterialIcons name="receipt-long" size={16} color={C.text} />
          </View>
          <Text style={styles.cardSectionTitle}>Bill Summary</Text>
        </View>
        <View style={styles.codTag}>
          <Text style={styles.codTagText}>Pay on Delivery</Text>
        </View>
      </View>

      <View style={styles.billRow}>
        <Text style={styles.billLabel}>Item Total</Text>
        <Text style={styles.billValue}>₹{subtotal}</Text>
      </View>

      <View style={styles.billRow}>
        <Text style={styles.billLabel}>Delivery Partner Fee</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {freeDeliverySaving > 0 && (
            <Text style={styles.billStrike}>₹{customerDeliveryFee}</Text>
          )}
          <Text style={[styles.billValue, deliveryFee === 0 && styles.billValueGreen]}>
            {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
          </Text>
        </View>
      </View>

      <View style={styles.billRow}>
        <Text style={styles.billLabel}>
          {isRainModeActive ? 'Rain / Surge Fee' : 'Platform & Surge Fee'}
        </Text>
        <Text style={[styles.billValue, surgeFee === 0 && styles.billValueGreen]}>
          {surgeFee === 0 ? '₹0' : `₹${surgeFee}`}
        </Text>
      </View>

      {appliedCoupon && appliedCoupon.type !== 'free_delivery' && couponDiscount > 0 && (
        <View style={styles.billRow}>
          <Text style={[styles.billLabel, { color: C.emerald, fontWeight: '700' }]}>
            Coupon Discount ({appliedCoupon.code})
          </Text>
          <Text style={[styles.billValue, styles.billValueGreen]}>-₹{couponDiscount}</Text>
        </View>
      )}

      {useZaikaCoins && zaikaCoins >= 10 && (
        <View style={styles.billRow}>
          <Text style={[styles.billLabel, { color: C.gold, fontWeight: '700' }]}>
            Zaika Coins Applied (10 pts)
          </Text>
          <Text style={[styles.billValue, { color: C.emerald, fontWeight: '800' }]}>
            FREE Delivery
          </Text>
        </View>
      )}

      {selectedTip > 0 && (
        <View style={styles.billRow}>
          <Text style={styles.billLabel}>Delivery Partner Tip (paid directly)</Text>
          <Text style={styles.billValue}>₹{selectedTip}</Text>
        </View>
      )}

      <View style={styles.billDashedDivider} />

      <View style={styles.billTotalRow}>
        <View>
          <Text style={styles.billTotalLabel}>Grand Total</Text>
          <Text style={styles.billTotalSub}>Inclusive of all applicable charges</Text>
        </View>
        <Text style={styles.billTotalValue}>₹{grandTotal}</Text>
      </View>

      {totalSavings > 0 && (
        <View style={styles.savingsCallout}>
          <MaterialIcons name="check-circle" size={16} color={C.emerald} />
          <Text style={styles.savingsCalloutText}>
            Total savings on this order: ₹{totalSavings}
          </Text>
        </View>
      )}

      {Boolean(restaurantMinOrder) && !isMinimumOrderMet && (
        <View style={styles.warningBox}>
          <MaterialIcons name="info-outline" size={16} color={C.primaryDeep} />
          <Text style={styles.warningText}>
            Minimum order is ₹{restaurantMinOrder}. Add ₹{shortfallAmount} more to checkout.
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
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
  sectionIconTile: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  billHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  codTag: {
    backgroundColor: C.canvas,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  codTagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: C.textSec,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  billLabel: {
    fontSize: 13,
    color: C.textSec,
    fontWeight: '500',
  },
  billValue: {
    fontSize: 13,
    color: C.text,
    fontWeight: '700',
  },
  billStrike: {
    fontSize: 12,
    color: C.textMuted,
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  billValueGreen: {
    color: C.emerald,
    fontWeight: '800',
  },
  billDashedDivider: {
    borderTopWidth: 1,
    borderTopColor: '#DDE2EA',
    borderStyle: 'dashed',
    marginVertical: 10,
  },
  billTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  billTotalLabel: {
    fontSize: 15.5,
    fontWeight: '900',
    color: C.text,
  },
  billTotalSub: {
    fontSize: 10.5,
    color: C.textMuted,
    marginTop: 1,
  },
  billTotalValue: {
    fontSize: 20,
    fontWeight: '900',
    color: C.text,
    letterSpacing: -0.3,
  },
  savingsCallout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: C.emeraldSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: C.emeraldBorder,
  },
  savingsCalloutText: {
    fontSize: 12.5,
    color: C.emerald,
    fontWeight: '800',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: C.primarySoft,
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: C.primaryBorder,
  },
  warningText: {
    fontSize: 12,
    color: C.primaryDeep,
    fontWeight: '700',
    flex: 1,
  },
});

export default CartBillSummary;
