import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import { theme } from '../../utils/theme';

const C = {
  emerald: theme?.colors?.martPrimary || '#0C831F',
  emeraldBorder: '#C6F0D6',
};

const CartSavingsBanner = ({
  totalSavings = 0,
  savingsTargetLabel = '',
  savingsBreakdownParts = [],
}) => {
  const title =
    totalSavings > 0
      ? `Yay! You're saving ₹${totalSavings} on this order`
      : savingsTargetLabel
        ? savingsTargetLabel
        : 'Zero hidden charges • Live GPS tracking';

  const subtitle =
    totalSavings > 0
      ? savingsBreakdownParts.join(' + ')
      : 'Apply a coupon or redeem Zaika Coins below to save more';

  return (
    <MotiView
      from={{ opacity: 0, translateY: -6 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: 'timing', duration: 240 }}
      style={styles.savingsBannerWrap}
    >
      <LinearGradient
        colors={['#ECFBF4', '#E2F8EC']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.savingsBanner}
      >
        <View style={styles.savingsIconCircle}>
          <MaterialIcons
            name={totalSavings > 0 ? 'verified' : 'auto-awesome'}
            size={16}
            color={C.emerald}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.savingsBannerTitle}>{title}</Text>
          <Text style={styles.savingsBannerSub}>{subtitle}</Text>
        </View>
      </LinearGradient>
    </MotiView>
  );
};

const styles = StyleSheet.create({
  savingsBannerWrap: {
    marginHorizontal: 14,
    marginTop: 12,
  },
  savingsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.emeraldBorder,
    gap: 10,
  },
  savingsIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.emeraldBorder,
  },
  savingsBannerTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#065F16',
  },
  savingsBannerSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#15803D',
    marginTop: 1,
  },
});

export default CartSavingsBanner;
