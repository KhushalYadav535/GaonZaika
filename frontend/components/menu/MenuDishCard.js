import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import VegMarker from './VegMarker';
import { theme } from '../../utils/theme';

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  hairline: '#F1F3F6',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  emeraldSoft: theme?.colors?.martPrimaryLight || '#ECFBF4',
  nonVeg: theme?.colors?.nonVeg || '#E43B4F',
  gold: theme?.colors?.gold || '#D97706',
  goldSoft: theme?.colors?.goldLight || '#FFF8E6',
  goldBorder: '#FDE68A',
};

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300';

const MenuDishCard = ({
  dish,
  qty = 0,
  isFav = false,
  isDescExpanded = false,
  isFirst = false,
  onToggleDescription,
  onToggleFav,
  onShare,
  onAdd,
  onDecrement,
}) => {
  return (
    <View style={[styles.dishRow, !isFirst && styles.dishRowHairline]}>
      {/* Left Column */}
      <View style={styles.dishLeftCol}>
        <View style={styles.dishMarkerRow}>
          <VegMarker isVeg={dish.isVeg} size={14} />
          {dish.isBestseller && (
            <View style={styles.bestsellerPill}>
              <MaterialIcons name="star" size={10.5} color={C.gold} />
              <Text style={styles.bestsellerPillText}>Bestseller</Text>
            </View>
          )}
          {dish.isSpicy && (
            <View style={styles.spicyPill}>
              <Text style={styles.spicyPillText}>Spicy</Text>
            </View>
          )}
        </View>

        <Text style={styles.dishNameText} numberOfLines={2}>
          {dish.name}
        </Text>

        <View style={styles.dishPriceRow}>
          <Text style={styles.dishPrice}>₹{dish.price}</Text>
          {dish.originalPrice && dish.originalPrice > dish.price && (
            <>
              <Text style={styles.dishOriginalPrice}>₹{dish.originalPrice}</Text>
              <View style={styles.discountTag}>
                <Text style={styles.dishDiscountText}>
                  {Math.round(((dish.originalPrice - dish.price) / dish.originalPrice) * 100)}% OFF
                </Text>
              </View>
            </>
          )}
        </View>

        {!!dish.description && (
          <TouchableOpacity activeOpacity={0.8} onPress={() => onToggleDescription(dish.id)}>
            <Text style={styles.dishDescText} numberOfLines={isDescExpanded ? 10 : 2}>
              {dish.description}
              {!isDescExpanded && dish.description.length > 60 ? '...more' : ''}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.dishMetaBottomRow}>
          <Text style={styles.customisableTag}>Customisable</Text>
          <View style={styles.dishActionRow}>
            <TouchableOpacity
              style={styles.dishActionBtn}
              onPress={() => onToggleFav(dish.id)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons
                name={isFav ? 'bookmark' : 'bookmark-border'}
                size={16}
                color={isFav ? C.primary : C.textMuted}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dishActionBtn}
              onPress={() => onShare(dish)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="share-outline" size={15} color={C.textMuted} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Right Column: 120x108 expo-image + Overlapping ADD / Stepper */}
      <View style={styles.dishRightCol}>
        <View style={styles.dishImageBox}>
          <Image
            source={{ uri: dish.image || FALLBACK_IMAGE }}
            style={styles.dishImage}
            contentFit="cover"
            transition={180}
            cachePolicy="memory-disk"
          />

          <View style={styles.addBtnAnchor}>
            {qty > 0 ? (
              <View style={styles.dishStepper}>
                <TouchableOpacity
                  onPress={() => onDecrement(dish)}
                  style={styles.dishStepBtn}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <MaterialIcons name="remove" size={15} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.dishStepQty}>{qty}</Text>
                <TouchableOpacity
                  onPress={() => onAdd(dish)}
                  style={styles.dishStepBtn}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <MaterialIcons name="add" size={15} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.dishAddBtn}
                activeOpacity={0.88}
                onPress={() => onAdd(dish)}
              >
                <Text style={styles.dishAddBtnText}>ADD</Text>
                <MaterialIcons name="add" size={13} color={C.primaryDeep} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  dishRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 15,
    backgroundColor: '#FFFFFF',
  },
  dishRowHairline: {
    borderTopWidth: 1,
    borderTopColor: C.hairline,
  },
  dishLeftCol: {
    flex: 1,
    paddingRight: 14,
  },
  dishMarkerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
    flexWrap: 'wrap',
  },
  bestsellerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    backgroundColor: C.goldSoft,
    borderWidth: 1,
    borderColor: C.goldBorder,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  bestsellerPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
  },
  spicyPill: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  spicyPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: C.nonVeg,
  },
  dishNameText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: C.text,
    lineHeight: 20,
  },
  dishPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },
  dishPrice: {
    fontSize: 14.5,
    fontWeight: '900',
    color: C.text,
  },
  dishOriginalPrice: {
    fontSize: 12,
    color: C.textMuted,
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  discountTag: {
    backgroundColor: C.emeraldSoft,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  dishDiscountText: {
    fontSize: 10,
    fontWeight: '800',
    color: C.emerald,
  },
  dishDescText: {
    fontSize: 12,
    color: C.textSec,
    lineHeight: 16.5,
    marginTop: 5,
  },
  dishMetaBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  customisableTag: {
    fontSize: 10.5,
    fontWeight: '600',
    color: C.textMuted,
  },
  dishActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dishActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dishRightCol: {
    width: 120,
    alignItems: 'center',
  },
  dishImageBox: {
    width: 120,
    height: 120,
    position: 'relative',
    alignItems: 'center',
  },
  dishImage: {
    width: 120,
    height: 108,
    borderRadius: 16,
    backgroundColor: C.canvas,
  },
  addBtnAnchor: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    zIndex: 10,
  },
  dishAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: C.primary,
    borderRadius: 10,
    paddingVertical: 6.5,
    paddingHorizontal: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  dishAddBtnText: {
    color: C.primaryDeep,
    fontSize: 12.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  dishStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.primary,
    borderRadius: 10,
    paddingVertical: 5.5,
    paddingHorizontal: 7,
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 4,
  },
  dishStepBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  dishStepQty: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    minWidth: 18,
    textAlign: 'center',
  },
});

export default MenuDishCard;
