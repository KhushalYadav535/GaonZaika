import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { theme } from '../../utils/theme';

const { width } = Dimensions.get('window');
const MART_PRIMARY = theme.colors.martPrimary || '#0C831F';
const MART_LIGHT = theme.colors.martPrimaryLight || '#ECFBF4';

export const getEffectivePrice = (item) =>
  item?.discountPrice && item.discountPrice < item.price ? item.discountPrice : item?.price || 0;

export const getDiscountPct = (item) => {
  if (!item?.discountPrice || item.discountPrice >= item.price || !item.price) return 0;
  return Math.round(((item.price - item.discountPrice) / item.price) * 100);
};

export const formatDealCountdown = (dealEndTime, nowMs) => {
  if (!dealEndTime) return null;
  const end = new Date(dealEndTime).getTime();
  if (Number.isNaN(end) || end <= nowMs) return null;
  const diff = end - nowMs;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
};

const MartProductCard = React.memo(({
  item,
  quantity,
  nowMs,
  isHorizontal = false,
  onPress,
  onAdd,
  onRemove,
}) => {
  const currentPrice = getEffectivePrice(item);
  const discountPct = getDiscountPct(item);
  const oldPrice = discountPct > 0 ? item.price : null;
  const savings = oldPrice ? oldPrice - currentPrice : 0;
  const dealText = formatDealCountdown(item.dealEndTime, nowMs);
  const outOfStock = item.stock <= 0;

  return (
    <View
      style={[
        styles.itemCard,
        isHorizontal && styles.itemCardHorizontal,
        outOfStock && { opacity: 0.72 },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => onPress(item)}
        style={styles.itemImageWell}
      >
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={styles.itemImage}
            contentFit="cover"
            transition={180}
            cachePolicy="memory-disk"
          />
        ) : (
          <MaterialIcons name="shopping-basket" size={38} color="#CBD5CE" />
        )}

        {discountPct > 0 && (
          <View style={styles.discountRibbon}>
            <Text style={styles.discountRibbonText}>{discountPct}% OFF</Text>
          </View>
        )}

        {item.isBestSeller && !outOfStock && (
          <View style={styles.bestSellerCorner}>
            <MaterialIcons name="local-fire-department" size={11} color="#EA580C" />
          </View>
        )}

        {!outOfStock && dealText ? (
          <View style={styles.dealTimerPill}>
            <MaterialIcons name="schedule" size={10} color="#FFFFFF" />
            <Text style={styles.dealTimerText}>{dealText}</Text>
          </View>
        ) : !outOfStock && item.stock <= 5 ? (
          <View style={styles.scarcityTag}>
            <Text style={styles.scarcityText}>Only {item.stock} left</Text>
          </View>
        ) : null}

        {outOfStock && (
          <View style={styles.soldOutOverlay}>
            <Text style={styles.soldOutText}>Out of Stock</Text>
          </View>
        )}
      </TouchableOpacity>

      <View style={styles.itemDetails}>
        <TouchableOpacity activeOpacity={0.8} onPress={() => onPress(item)}>
          <View style={styles.unitRow}>
            <View style={styles.unitPill}>
              <Text style={styles.unitText} numberOfLines={1}>
                {item.unit || '1 pc'}
              </Text>
            </View>
            {savings > 0 && (
              <Text style={styles.saveTiny}>Save ₹{savings}</Text>
            )}
          </View>
          <Text style={styles.itemName} numberOfLines={2}>
            {item.name}
          </Text>
        </TouchableOpacity>

        <View style={styles.priceRow}>
          <View style={styles.priceBlock}>
            <Text style={styles.itemPrice}>₹{currentPrice}</Text>
            {oldPrice && <Text style={styles.oldPrice}>₹{oldPrice}</Text>}
          </View>

          {outOfStock ? (
            <View style={styles.disabledAddBtn}>
              <Text style={styles.disabledAddText}>SOLD</Text>
            </View>
          ) : quantity > 0 ? (
            <View style={styles.qtyContainer}>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => onRemove(item)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
              >
                <MaterialIcons name="remove" size={15} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.qtyText}>{quantity}</Text>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => onAdd(item)}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
              >
                <MaterialIcons name="add" size={15} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => onAdd(item)}
              activeOpacity={0.82}
            >
              <Text style={styles.addButtonText}>ADD</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  itemCard: {
    width: (width - 44) / 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8EFEA',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  itemCardHorizontal: {
    width: 152,
  },
  itemImageWell: {
    height: 122,
    backgroundColor: '#F6F9F6',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  discountRibbon: {
    position: 'absolute',
    top: 8,
    left: 0,
    backgroundColor: '#2563EB',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },
  discountRibbonText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  bestSellerCorner: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dealTimerPill: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(220, 38, 38, 0.92)',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  dealTimerText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  scarcityTag: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(234, 88, 12, 0.93)',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  scarcityText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  soldOutOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.78)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  soldOutText: {
    color: '#DC2626',
    fontWeight: '900',
    fontSize: 11.5,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  itemDetails: {
    padding: 10,
  },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 4,
  },
  unitPill: {
    backgroundColor: '#F1F5F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    maxWidth: '62%',
  },
  unitText: {
    fontSize: 10,
    color: '#4B5E51',
    fontWeight: '700',
  },
  saveTiny: {
    fontSize: 9.5,
    fontWeight: '800',
    color: MART_PRIMARY,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    height: 36,
    lineHeight: 17.5,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    minHeight: 32,
  },
  priceBlock: {
    flex: 1,
  },
  itemPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  oldPrice: {
    fontSize: 10.5,
    color: '#94A3B8',
    textDecorationLine: 'line-through',
    fontWeight: '600',
    marginTop: -1,
  },
  addButton: {
    backgroundColor: MART_LIGHT,
    borderColor: MART_PRIMARY,
    borderWidth: 1.4,
    paddingHorizontal: 14,
    height: 31,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 9,
  },
  addButtonText: {
    color: MART_PRIMARY,
    fontWeight: '900',
    fontSize: 12,
    letterSpacing: 0.4,
  },
  disabledAddBtn: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 31,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 9,
  },
  disabledAddText: {
    color: '#94A3B8',
    fontWeight: '800',
    fontSize: 10.5,
  },
  qtyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MART_PRIMARY,
    borderRadius: 9,
    height: 31,
    shadowColor: MART_PRIMARY,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  qtyBtn: {
    paddingHorizontal: 7,
    height: '100%',
    justifyContent: 'center',
  },
  qtyText: {
    fontWeight: '900',
    color: '#FFFFFF',
    minWidth: 18,
    textAlign: 'center',
    fontSize: 12.5,
  },
});

export default MartProductCard;
