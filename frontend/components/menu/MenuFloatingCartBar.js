import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import { theme } from '../../utils/theme';

const C = {
  text: theme?.colors?.text || '#0F172A',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primaryBorder: '#FFD7B5',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  emeraldSoft: theme?.colors?.martPrimaryLight || '#ECFBF4',
  emeraldBorder: '#C6F0D6',
};

const MenuFloatingCartBar = ({
  bottomInset = 0,
  totalItems = 0,
  totalAmount = 0,
  freeDeliveryThreshold = 49,
  onOpenMenu,
  onViewCart,
}) => {
  return (
    <>
      {/* Floating "Menu" Pill */}
      <TouchableOpacity
        style={[
          styles.floatingMenuBtn,
          { bottom: Math.max(bottomInset, 8) + (totalItems > 0 ? 104 : 46) },
        ]}
        activeOpacity={0.9}
        onPress={onOpenMenu}
      >
        <MaterialIcons name="restaurant-menu" size={16} color={C.primaryDeep} />
        <Text style={styles.floatingMenuText}>Menu</Text>
      </TouchableOpacity>

      {/* Floating Bottom View Cart Capsule */}
      {totalItems > 0 && (
        <MotiView
          from={{ translateY: 70, opacity: 0 }}
          animate={{ translateY: 0, opacity: 1 }}
          transition={{ type: 'spring', damping: 18 }}
          style={[
            styles.cartBarContainer,
            { bottom: Math.max(bottomInset, 8) + 38 },
          ]}
        >
          <TouchableOpacity activeOpacity={0.92} onPress={onViewCart}>
            <LinearGradient
              colors={['#FF6A1A', C.primary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.cartBar}
            >
              <View style={styles.cartBarLeft}>
                <View style={styles.cartBubble}>
                  <Text style={styles.cartBubbleText}>{totalItems}</Text>
                </View>
                <View>
                  <Text style={styles.cartBarLabel}>
                    {totalItems} item{totalItems > 1 ? 's' : ''} added
                  </Text>
                  <Text style={styles.cartBarTotal}>₹{totalAmount}</Text>
                </View>
              </View>
              <View style={styles.cartBarCtaWrap}>
                <Text style={styles.cartBarCta}>View Cart</Text>
                <MaterialIcons name="arrow-forward" size={16} color="#FFFFFF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </MotiView>
      )}

      {/* Subtle Light Free Delivery Strip */}
      <View
        style={[
          styles.freeDelBar,
          { paddingBottom: Math.max(bottomInset, 6) },
        ]}
      >
        <MaterialIcons name="electric-moped" size={15} color={C.emerald} />
        <Text style={styles.freeDelText}>
          Free delivery available above{' '}
          <Text style={styles.freeDelBold}>₹{freeDeliveryThreshold || 49}</Text>
        </Text>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  floatingMenuBtn: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: C.primaryBorder,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
    zIndex: 100,
  },
  floatingMenuText: {
    color: C.text,
    fontSize: 13,
    fontWeight: '800',
  },
  cartBarContainer: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 150,
  },
  cartBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 18,
    paddingVertical: 11,
    paddingHorizontal: 16,
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  cartBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cartBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBubbleText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  cartBarLabel: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 11,
    fontWeight: '700',
  },
  cartBarTotal: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '900',
  },
  cartBarCtaWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  cartBarCta: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  freeDelBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: C.emeraldSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: C.emeraldBorder,
    zIndex: 90,
  },
  freeDelText: {
    fontSize: 11.5,
    color: '#15803D',
    fontWeight: '600',
  },
  freeDelBold: {
    color: C.emerald,
    fontWeight: '900',
  },
});

export default MenuFloatingCartBar;
