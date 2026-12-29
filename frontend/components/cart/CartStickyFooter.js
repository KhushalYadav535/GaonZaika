import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../utils/theme';

const C = {
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  emeraldSoft: theme?.colors?.martPrimaryLight || '#ECFBF4',
  emeraldBorder: '#C6F0D6',
};

const CartStickyFooter = ({
  bottomInset = 0,
  grandTotal = 0,
  totalSavings = 0,
  loading = false,
  isMinimumOrderMet = true,
  shortfallAmount = 0,
  onViewBill,
  onCheckout,
}) => {
  return (
    <View
      style={[
        styles.bottomBar,
        { paddingBottom: Math.max(bottomInset, Platform.OS === 'ios' ? 20 : 12) },
      ]}
    >
      <TouchableOpacity style={styles.bottomLeft} activeOpacity={0.75} onPress={onViewBill}>
        <View style={styles.bottomTotalRow}>
          <Text style={styles.bottomTotalValue}>₹{grandTotal}</Text>
          {totalSavings > 0 && (
            <View style={styles.bottomSavingsBadge}>
              <Text style={styles.bottomSavingsBadgeText}>SAVE ₹{totalSavings}</Text>
            </View>
          )}
        </View>
        <View style={styles.viewBillRow}>
          <Text style={styles.viewBillText}>View Bill</Text>
          <MaterialIcons name="keyboard-arrow-down" size={14} color={C.primaryDeep} />
          <Text style={styles.bottomPayDot}>•</Text>
          <Text style={styles.bottomPayMethod}>COD</Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.placeOrderBtn, (loading || !isMinimumOrderMet) && styles.disabledBtn]}
        onPress={onCheckout}
        disabled={loading || !isMinimumOrderMet}
        activeOpacity={0.9}
      >
        <LinearGradient
          colors={!isMinimumOrderMet ? ['#CBD5E1', '#94A3B8'] : ['#FF6A1A', C.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.placeOrderGradient}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <View style={styles.btnInnerRow}>
              <Text style={styles.placeOrderText}>
                {!isMinimumOrderMet ? `Add ₹${shortfallAmount} more` : 'Proceed to Checkout'}
              </Text>
              {isMinimumOrderMet && (
                <MaterialIcons name="arrow-forward" size={17} color="#FFFFFF" />
              )}
            </View>
          )}
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF0F4',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 14,
    gap: 12,
  },
  bottomLeft: {
    flexShrink: 1,
  },
  bottomTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bottomTotalValue: {
    fontSize: 20,
    fontWeight: '900',
    color: C.text,
    letterSpacing: -0.3,
  },
  bottomSavingsBadge: {
    backgroundColor: C.emeraldSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.emeraldBorder,
  },
  bottomSavingsBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: C.emerald,
  },
  viewBillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  viewBillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: C.primaryDeep,
  },
  bottomPayDot: {
    fontSize: 11,
    color: C.textMuted,
    marginHorizontal: 2,
  },
  bottomPayMethod: {
    fontSize: 11,
    fontWeight: '600',
    color: C.textSec,
  },
  placeOrderBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    flex: 1,
    maxWidth: 220,
  },
  placeOrderGradient: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.85,
  },
  btnInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  placeOrderText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
});

export default CartStickyFooter;
