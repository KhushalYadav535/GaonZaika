import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { theme } from '../../utils/theme';
import {
  getEffectivePrice,
  getDiscountPct,
  formatDealCountdown,
} from './MartProductCard';

const MART_PRIMARY = theme.colors.martPrimary || '#0C831F';

const MartQuickViewSheet = ({
  item,
  quantity,
  nowMs,
  onClose,
  onAdd,
  onRemove,
}) => (
  <Modal
    visible={Boolean(item)}
    transparent
    animationType="slide"
    onRequestClose={onClose}
  >
    <View style={styles.modalBackdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      {item && (() => {
        const effPrice = getEffectivePrice(item);
        const discPct = getDiscountPct(item);
        const dealText = formatDealCountdown(item.dealEndTime, nowMs);
        const outOfStock = item.stock <= 0;
        const saveAmt = discPct > 0 ? item.price - effPrice : 0;

        return (
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <TouchableOpacity style={styles.sheetCloseBtn} onPress={onClose}>
              <MaterialIcons name="close" size={20} color="#0F172A" />
            </TouchableOpacity>

            <View style={styles.sheetImageWell}>
              {item.image ? (
                <Image
                  source={{ uri: item.image }}
                  style={styles.sheetImage}
                  contentFit="cover"
                  transition={180}
                  cachePolicy="memory-disk"
                />
              ) : (
                <MaterialIcons name="shopping-basket" size={64} color="#CBD5CE" />
              )}
              {discPct > 0 && (
                <View style={styles.sheetDiscBadge}>
                  <Text style={styles.sheetDiscText}>{discPct}% OFF</Text>
                </View>
              )}
            </View>

            <View style={styles.sheetBody}>
              <View style={styles.sheetBadgesRow}>
                <View style={styles.sheetUnitPill}>
                  <Text style={styles.sheetUnitText}>{item.unit || '1 pc'}</Text>
                </View>
                {item.isBestSeller && (
                  <View style={styles.sheetBestPill}>
                    <MaterialIcons name="local-fire-department" size={12} color="#EA580C" />
                    <Text style={styles.sheetBestText}>Best Seller</Text>
                  </View>
                )}
                {dealText && (
                  <View style={styles.sheetDealPill}>
                    <MaterialIcons name="schedule" size={12} color="#FFFFFF" />
                    <Text style={styles.sheetDealText}>{dealText}</Text>
                  </View>
                )}
              </View>

              <Text style={styles.sheetTitle}>{item.name}</Text>
              {item.description ? (
                <Text style={styles.sheetDesc}>{item.description}</Text>
              ) : null}

              <View style={styles.sheetMetaRow}>
                <MaterialIcons
                  name={outOfStock ? 'error-outline' : 'verified'}
                  size={15}
                  color={outOfStock ? '#E43B4F' : MART_PRIMARY}
                />
                <Text
                  style={[
                    styles.sheetStockText,
                    { color: outOfStock ? '#E43B4F' : MART_PRIMARY },
                  ]}
                >
                  {outOfStock
                    ? 'Currently out of stock'
                    : item.stock <= 5
                    ? `Hurry! Only ${item.stock} left in stock`
                    : 'In stock • Express delivery'}
                </Text>
              </View>
              {item.maxQuantityPerUser > 0 && (
                <Text style={styles.sheetMaxNote}>
                  Max {item.maxQuantityPerUser} unit(s) per order
                </Text>
              )}

              <View style={styles.sheetFooter}>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                    <Text style={styles.sheetPrice}>₹{effPrice}</Text>
                    {discPct > 0 && (
                      <Text style={styles.sheetMrp}>₹{item.price}</Text>
                    )}
                  </View>
                  {saveAmt > 0 ? (
                    <Text style={styles.sheetSaveText}>You save ₹{saveAmt}</Text>
                  ) : (
                    <Text style={styles.sheetTaxNote}>Inclusive of all taxes</Text>
                  )}
                </View>

                {outOfStock ? (
                  <View style={[styles.sheetCtaBtn, { backgroundColor: '#CBD5CE' }]}>
                    <Text style={styles.sheetCtaText}>Out of Stock</Text>
                  </View>
                ) : quantity > 0 ? (
                  <View style={styles.sheetStepper}>
                    <TouchableOpacity
                      style={styles.sheetStepBtn}
                      onPress={() => onRemove(item)}
                    >
                      <MaterialIcons name="remove" size={20} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text style={styles.sheetStepQty}>{quantity}</Text>
                    <TouchableOpacity
                      style={styles.sheetStepBtn}
                      onPress={() => onAdd(item)}
                    >
                      <MaterialIcons name="add" size={20} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.sheetCtaBtn}
                    activeOpacity={0.88}
                    onPress={() => onAdd(item)}
                  >
                    <Text style={styles.sheetCtaText}>Add to Cart</Text>
                    <MaterialIcons name="add-shopping-cart" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        );
      })()}
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    maxHeight: '85%',
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  sheetCloseBtn: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  sheetImageWell: {
    width: '100%',
    height: 230,
    backgroundColor: '#F5FAF6',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  sheetImage: {
    width: '100%',
    height: '100%',
  },
  sheetDiscBadge: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    backgroundColor: '#2563EB',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sheetDiscText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '900',
  },
  sheetBody: {
    padding: 20,
    paddingBottom: 28,
  },
  sheetBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  sheetUnitPill: {
    backgroundColor: '#F1F5F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sheetUnitText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
  },
  sheetBestPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
  },
  sheetBestText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EA580C',
  },
  sheetDealPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#DC2626',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
  },
  sheetDealText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sheetTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  sheetDesc: {
    fontSize: 13.5,
    color: '#5B6270',
    lineHeight: 20,
    marginTop: 6,
  },
  sheetMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  sheetStockText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  sheetMaxNote: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 4,
    fontWeight: '600',
  },
  sheetFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
  },
  sheetPrice: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
  },
  sheetMrp: {
    fontSize: 14,
    color: '#94A3B8',
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  sheetSaveText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: MART_PRIMARY,
    marginTop: 2,
  },
  sheetTaxNote: {
    fontSize: 11,
    color: '#8E96A4',
    marginTop: 2,
  },
  sheetCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: MART_PRIMARY,
    paddingHorizontal: 22,
    height: 46,
    borderRadius: 14,
    shadowColor: MART_PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  sheetCtaText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14.5,
  },
  sheetStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MART_PRIMARY,
    borderRadius: 14,
    height: 46,
    paddingHorizontal: 6,
  },
  sheetStepBtn: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetStepQty: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    minWidth: 28,
    textAlign: 'center',
  },
});

export default MartQuickViewSheet;
