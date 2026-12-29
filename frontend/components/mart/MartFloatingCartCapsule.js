import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import { theme } from '../../utils/theme';

const MART_PRIMARY = theme.colors.martPrimary || '#0C831F';
const MART_DARK = theme.colors.martPrimaryDark || '#096718';

const MartFloatingCartCapsule = ({ cartSummary, onPress }) => (
  <MotiView
    from={{ translateY: 70, opacity: 0 }}
    animate={{ translateY: 0, opacity: 1 }}
    transition={{ type: 'spring', damping: 18 }}
    style={styles.floatingCartWrap}
  >
    <TouchableOpacity activeOpacity={0.92} onPress={onPress}>
      <LinearGradient
        colors={theme.gradients.martCart || ['#0A721B', '#0C831F']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.floatingCart}
      >
        {/* Free delivery progress strip */}
        <View style={styles.goalStrip}>
          <View style={styles.goalTextRow}>
            <MaterialIcons
              name={cartSummary.amountNeeded > 0 ? 'local-shipping' : 'celebration'}
              size={13}
              color={cartSummary.amountNeeded > 0 ? '#D1F5E0' : '#FDE047'}
            />
            <Text style={styles.goalText}>
              {cartSummary.amountNeeded > 0
                ? `Add ₹${cartSummary.amountNeeded} more for FREE delivery`
                : 'Yay! FREE delivery unlocked'}
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(cartSummary.progress * 100)}%`,
                  backgroundColor:
                    cartSummary.amountNeeded > 0 ? '#86EFAC' : '#FDE047',
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.cartBtnContent}>
          <View style={styles.cartLeft}>
            <View style={styles.cartCountBadge}>
              <Text style={styles.cartCountText}>{cartSummary.totalItems}</Text>
            </View>
            <View>
              <Text style={styles.cartTotalText}>₹{cartSummary.totalPrice}</Text>
              <Text style={styles.cartMetaText}>
                {cartSummary.savings > 0
                  ? `Saving ₹${cartSummary.savings} on this order`
                  : `${cartSummary.totalItems} item${cartSummary.totalItems > 1 ? 's' : ''} in bag`}
              </Text>
            </View>
          </View>
          <View style={styles.cartCtaPill}>
            <Text style={styles.cartCtaText}>View Cart</Text>
            <MaterialIcons name="arrow-forward" size={16} color={MART_PRIMARY} />
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  </MotiView>
);

const styles = StyleSheet.create({
  floatingCartWrap: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    right: 14,
    zIndex: 100,
  },
  floatingCart: {
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: MART_DARK,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 14,
  },
  goalStrip: {
    backgroundColor: 'rgba(0,0,0,0.16)',
    paddingHorizontal: 14,
    paddingTop: 7,
    paddingBottom: 6,
    gap: 5,
  },
  goalTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  goalText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  progressTrack: {
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  cartBtnContent: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cartCountBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartCountText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13.5,
  },
  cartTotalText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16.5,
    letterSpacing: -0.2,
  },
  cartMetaText: {
    color: 'rgba(255,255,255,0.88)',
    fontWeight: '600',
    fontSize: 10.5,
  },
  cartCtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  cartCtaText: {
    color: MART_PRIMARY,
    fontWeight: '900',
    fontSize: 13,
  },
});

export default MartFloatingCartCapsule;
