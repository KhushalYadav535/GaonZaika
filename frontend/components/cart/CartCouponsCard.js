import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../utils/theme';

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  card: '#FFFFFF',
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
  error: theme?.colors?.error || '#E43B4F',
};

const DEFAULT_VOUCHERS = [
  { code: 'GAON150', description: 'Flat ₹150 OFF on orders above ₹299', minOrder: 299 },
  { code: 'WELCOME50', description: '50% OFF up to ₹100 on your meal', minOrder: 199 },
  { code: 'FREEDEL', description: 'Free delivery on local restaurants', minOrder: 149 },
];

const CartCouponsCard = ({
  appliedCoupon,
  couponCode = '',
  onChangeCouponCode,
  couponLoading = false,
  couponError = '',
  availableCoupons = [],
  onApplyCoupon,
  onSelectCoupon,
  onRemoveCoupon,
}) => {
  const vouchers = availableCoupons.length > 0 ? availableCoupons : DEFAULT_VOUCHERS;

  return (
    <View style={styles.card}>
      <View style={styles.sectionHeaderInline}>
        <View style={[styles.sectionIconTile, { backgroundColor: C.primarySoft }]}>
          <MaterialIcons name="local-offer" size={16} color={C.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardSectionTitle}>Coupons & Offers</Text>
          <Text style={styles.cardSubNoticeNoMargin}>Tap a voucher below for instant savings</Text>
        </View>
      </View>

      {appliedCoupon ? (
        <View style={styles.appliedCouponBanner}>
          <View style={styles.couponTagIcon}>
            <MaterialIcons name="check" size={16} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.appliedCouponCode}>{appliedCoupon.code} APPLIED</Text>
            <Text style={styles.appliedCouponDesc}>
              {appliedCoupon.discountLabel || `You saved ₹${appliedCoupon.discountAmount}`}
            </Text>
          </View>
          <TouchableOpacity onPress={onRemoveCoupon} style={styles.removeCouponBtn}>
            <Text style={styles.removeCouponText}>Remove</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.couponInputRow}>
          <View style={styles.couponInputWrap}>
            <MaterialIcons name="confirmation-number" size={17} color={C.textMuted} />
            <TextInput
              style={[styles.input, { textTransform: 'uppercase', fontWeight: '800' }]}
              placeholder="Enter promo code"
              placeholderTextColor={C.textMuted}
              value={couponCode}
              onChangeText={onChangeCouponCode}
              autoCapitalize="characters"
              returnKeyType="done"
              onSubmitEditing={onApplyCoupon}
            />
          </View>
          <TouchableOpacity
            style={[styles.applyBtn, (!couponCode.trim() || couponLoading) && { opacity: 0.45 }]}
            onPress={onApplyCoupon}
            disabled={!couponCode.trim() || couponLoading}
            activeOpacity={0.85}
          >
            {couponLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.applyBtnText}>APPLY</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {!!couponError && (
        <View style={styles.couponErrorWrap}>
          <MaterialIcons name="error-outline" size={14} color={C.error} />
          <Text style={styles.couponErrorText}>{couponError}</Text>
        </View>
      )}

      {!appliedCoupon && (
        <View style={{ marginTop: 14 }}>
          {vouchers.map((coupon) => (
            <TouchableOpacity
              key={coupon.code}
              style={styles.voucherCard}
              onPress={() => onSelectCoupon(coupon.code)}
              activeOpacity={0.85}
            >
              <View style={styles.voucherLeft}>
                <View style={styles.voucherCodeRow}>
                  <View style={styles.voucherCodePill}>
                    <Text style={styles.voucherCode}>{coupon.code}</Text>
                  </View>
                  <Text style={styles.voucherDealTag}>SAVE</Text>
                </View>
                <Text style={styles.voucherDesc}>
                  {coupon.description || `Flat ${coupon.discount || 20}% OFF on your order`}
                </Text>
                {coupon.minOrder > 0 && (
                  <Text style={styles.voucherMin}>Valid on orders above ₹{coupon.minOrder}</Text>
                )}
              </View>
              <View style={styles.voucherRight}>
                <Text style={styles.voucherApplyText}>APPLY</Text>
              </View>
            </TouchableOpacity>
          ))}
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
  cardSubNoticeNoMargin: {
    fontSize: 11.5,
    color: C.textSec,
    marginTop: 1,
  },
  sectionHeaderInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  sectionIconTile: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  couponInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.canvas,
    borderRadius: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    color: C.text,
    paddingVertical: 11,
    fontWeight: '600',
  },
  applyBtn: {
    backgroundColor: C.primary,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 12,
    letterSpacing: 0.4,
  },
  appliedCouponBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.emeraldSoft,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: C.emeraldBorder,
  },
  couponTagIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.emerald,
    justifyContent: 'center',
    alignItems: 'center',
  },
  appliedCouponCode: {
    fontSize: 12.5,
    fontWeight: '900',
    color: C.emerald,
    letterSpacing: 0.4,
  },
  appliedCouponDesc: {
    fontSize: 11.5,
    color: '#15803D',
    fontWeight: '600',
    marginTop: 1,
  },
  removeCouponBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  removeCouponText: {
    color: C.error,
    fontSize: 11,
    fontWeight: '800',
  },
  couponErrorWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  couponErrorText: {
    fontSize: 11.5,
    color: C.error,
    fontWeight: '600',
  },
  voucherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFBF7',
    borderWidth: 1.2,
    borderColor: C.primaryBorder,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderStyle: 'dashed',
  },
  voucherLeft: {
    flex: 1,
    paddingRight: 10,
  },
  voucherCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  voucherCodePill: {
    backgroundColor: C.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.primaryBorder,
  },
  voucherCode: {
    fontSize: 12,
    fontWeight: '900',
    color: C.primaryDeep,
    letterSpacing: 0.5,
  },
  voucherDealTag: {
    fontSize: 9.5,
    fontWeight: '800',
    color: C.emerald,
    backgroundColor: C.emeraldSoft,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  voucherDesc: {
    fontSize: 12,
    color: C.text,
    marginTop: 5,
    fontWeight: '600',
  },
  voucherMin: {
    fontSize: 10.5,
    color: C.textMuted,
    marginTop: 2,
  },
  voucherRight: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.primary,
  },
  voucherApplyText: {
    fontSize: 11,
    fontWeight: '900',
    color: C.primaryDeep,
  },
});

export default CartCouponsCard;
