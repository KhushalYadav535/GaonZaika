import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { MotiView } from 'moti';
import { theme } from '../../utils/theme';

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  card: '#FFFFFF',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  hairline: '#F1F3F6',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
  primaryBorder: '#FFD7B5',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  error: theme?.colors?.error || '#E43B4F',
  veg: theme?.colors?.veg || '#0F8A3C',
  nonVeg: theme?.colors?.nonVeg || '#E43B4F',
};

const COOKING_REQUEST_CHIPS = [
  'Extra spicy',
  'No onion & garlic',
  'Less oil & masala',
  'Add extra cutlery',
];

const defaultGetEffectivePrice = (item) =>
  item?.discountPrice && item.discountPrice < item.price ? item.discountPrice : item.price;

const CartItemCard = ({
  orderType = 'food',
  restaurant,
  vendor,
  items = [],
  getEffectivePrice = defaultGetEffectivePrice,
  onIncrement,
  onDecrement,
  onAddMore,
  orderNotes = '',
  onChangeOrderNotes,
  onAddCookingChip,
}) => {
  return (
    <MotiView
      from={{ opacity: 0, translateY: 12 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: 'timing', duration: 260 }}
      style={styles.card}
    >
      <View style={styles.orderSummaryHeader}>
        <View style={styles.restMiniIcon}>
          <MaterialIcons
            name={orderType === 'grocery' ? 'storefront' : 'restaurant'}
            size={18}
            color={orderType === 'grocery' ? C.emerald : C.primary}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardSectionTitle} numberOfLines={1}>
            {orderType === 'grocery'
              ? (vendor?.name || 'Gaon Mart Essentials')
              : (restaurant?.name || 'Items in Cart')}
          </Text>
          <Text style={styles.orderSummaryFrom} numberOfLines={1}>
            {restaurant?.address || 'Freshly packed by Gaon Zaika partner'}
          </Text>
        </View>
        <TouchableOpacity onPress={onAddMore} style={styles.addMoreLink} activeOpacity={0.8}>
          <MaterialIcons name="add" size={14} color={C.primaryDeep} />
          <Text style={styles.addMoreLinkText}>Add more</Text>
        </TouchableOpacity>
      </View>

      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        const addons = item.chosenAddons || item.addons || [];
        const itemKey = item.cartItemId || item.id || item._id;
        const unitPrice = getEffectivePrice(item);

        return (
          <View key={String(itemKey)} style={[styles.cartItem, isLast && styles.cartItemLast]}>
            <View
              style={[
                styles.vegMarker,
                { borderColor: item.isVeg !== false ? C.veg : C.nonVeg },
              ]}
            >
              <View
                style={[
                  styles.vegDot,
                  { backgroundColor: item.isVeg !== false ? C.veg : C.nonVeg },
                ]}
              />
            </View>

            <View style={styles.cartItemInfo}>
              <Text style={styles.cartItemName} numberOfLines={2}>
                {item.name}
              </Text>
              <Text style={styles.cartItemUnitPrice}>₹{unitPrice} each</Text>
              {addons.length > 0 && (
                <View style={styles.addonsRow}>
                  {addons.map((addon, addonIdx) => (
                    <View key={addonIdx} style={styles.addonChip}>
                      <Text style={styles.addonTag}>
                        + {addon.name}
                        {addon.price ? ` (₹${addon.price})` : ''}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.stepperContainer}>
              <View style={styles.cartStepper}>
                <TouchableOpacity
                  style={styles.cartStepBtn}
                  onPress={() => onDecrement(itemKey)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons
                    name={item.quantity <= 1 ? 'delete-outline' : 'remove'}
                    size={15}
                    color={item.quantity <= 1 ? C.error : C.primaryDeep}
                  />
                </TouchableOpacity>
                <Text style={styles.cartStepQty}>{item.quantity}</Text>
                <TouchableOpacity
                  style={[styles.cartStepBtn, styles.cartStepBtnPlus]}
                  onPress={() => onIncrement(itemKey)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="add" size={15} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
              <Text style={styles.cartItemTotal}>₹{unitPrice * item.quantity}</Text>
            </View>
          </View>
        );
      })}

      {/* Cooking & Packing Notes */}
      <View style={styles.cookingWrap}>
        <View style={styles.cookingHeader}>
          <MaterialIcons name="edit-note" size={17} color={C.textSec} />
          <Text style={styles.cookingTitle}>Cooking & packing note</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cookingChipsScroll}
        >
          {COOKING_REQUEST_CHIPS.map((chip, idx) => {
            const isAdded = orderNotes.includes(chip);
            return (
              <TouchableOpacity
                key={idx}
                style={[styles.cookingChip, isAdded && styles.cookingChipActive]}
                onPress={() => onAddCookingChip(chip)}
                activeOpacity={0.8}
              >
                <Text style={[styles.cookingChipText, isAdded && styles.cookingChipTextActive]}>
                  + {chip}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <TextInput
          style={styles.cookingInput}
          placeholder="Write a note for the kitchen (e.g. less spicy, no sugar)..."
          placeholderTextColor={C.textMuted}
          value={orderNotes}
          onChangeText={onChangeOrderNotes}
          multiline
          maxLength={150}
        />
      </View>
    </MotiView>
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
  orderSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.hairline,
    marginBottom: 2,
  },
  restMiniIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderSummaryFrom: {
    fontSize: 11.5,
    color: C.textSec,
    marginTop: 1,
  },
  addMoreLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: C.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  addMoreLinkText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: C.primaryDeep,
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: C.hairline,
    gap: 10,
  },
  cartItemLast: {
    borderBottomWidth: 0,
    paddingBottom: 8,
  },
  vegMarker: {
    width: 15,
    height: 15,
    borderWidth: 1.5,
    borderRadius: 3.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 3,
    backgroundColor: '#FFFFFF',
  },
  vegDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  cartItemInfo: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 14,
    fontWeight: '700',
    color: C.text,
    lineHeight: 19,
  },
  cartItemUnitPrice: {
    fontSize: 12,
    color: C.textSec,
    fontWeight: '600',
    marginTop: 3,
  },
  addonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 6,
  },
  addonChip: {
    backgroundColor: C.canvas,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  addonTag: {
    fontSize: 10.5,
    color: C.textSec,
    fontWeight: '600',
  },
  stepperContainer: {
    alignItems: 'flex-end',
    gap: 6,
  },
  cartStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: C.primary,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  cartStepBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: C.primarySoft,
  },
  cartStepBtnPlus: {
    backgroundColor: C.primary,
  },
  cartStepQty: {
    fontSize: 13,
    fontWeight: '900',
    color: C.primaryDeep,
    minWidth: 24,
    textAlign: 'center',
  },
  cartItemTotal: {
    fontSize: 14,
    fontWeight: '800',
    color: C.text,
  },
  cookingWrap: {
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.hairline,
  },
  cookingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  cookingTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.text,
  },
  cookingChipsScroll: {
    gap: 8,
    paddingBottom: 10,
  },
  cookingChip: {
    backgroundColor: C.canvas,
    paddingHorizontal: 11,
    paddingVertical: 6.5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  cookingChipActive: {
    backgroundColor: C.primarySoft,
    borderColor: C.primaryBorder,
  },
  cookingChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.textSec,
  },
  cookingChipTextActive: {
    color: C.primaryDeep,
    fontWeight: '700',
  },
  cookingInput: {
    backgroundColor: C.canvas,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12.5,
    color: C.text,
    borderWidth: 1,
    borderColor: C.cardBorder,
    minHeight: 42,
  },
});

export default CartItemCard;
