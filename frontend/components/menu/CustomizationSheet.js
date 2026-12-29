import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  Platform,
  Dimensions,
} from 'react-native';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import VegMarker from './VegMarker';
import { theme } from '../../utils/theme';

const { height } = Dimensions.get('window');

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  hairline: '#F1F3F6',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
};

const FALLBACK_THUMB = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=120';

const CustomizationSheet = ({
  visible = false,
  bottomInset = 0,
  item,
  isFav = false,
  customiseQty = 1,
  addonsSectionTitle = 'Frequently Ordered Together',
  addonsSectionSub = 'Select up to 3 options',
  addonList = [],
  selectedAddonIds,
  showMoreAddons = false,
  remainingAddonCount = 0,
  addonsTotalPrice = 0,
  onClose,
  onToggleFav,
  onShare,
  onToggleAddon,
  onShowMoreAddons,
  onDecrementQty,
  onIncrementQty,
  onConfirm,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalBackdrop}>
        <TouchableOpacity
          style={styles.modalTopCloseBtn}
          onPress={onClose}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <MaterialIcons name="close" size={20} color={C.text} />
        </TouchableOpacity>

        <View
          style={[
            styles.customiseSheetContainer,
            { paddingBottom: Math.max(bottomInset, 10) },
          ]}
        >
          {/* Header */}
          <View style={styles.sheetDishHeader}>
            <Image
              source={{ uri: item?.image || FALLBACK_THUMB }}
              style={styles.sheetDishThumb}
              contentFit="cover"
              transition={180}
              cachePolicy="memory-disk"
            />
            <View style={styles.sheetDishInfoCol}>
              <VegMarker isVeg={item?.isVeg} size={13.5} />
              <Text style={styles.sheetDishName} numberOfLines={2}>
                {item?.name}
              </Text>
              <Text style={styles.sheetDishPrice}>₹{item?.price || 0}</Text>
            </View>
            <View style={styles.sheetHeaderActions}>
              <TouchableOpacity
                style={styles.sheetIconBtn}
                onPress={() => item && onToggleFav(item.id)}
              >
                <MaterialIcons
                  name={isFav ? 'bookmark' : 'bookmark-border'}
                  size={19}
                  color={isFav ? C.primary : C.textSec}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.sheetIconBtn}
                onPress={() => item && onShare(item)}
              >
                <Ionicons name="share-outline" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.sheetDivider} />

          {/* Add-ons List */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}
          >
            {addonList.length > 0 ? (
              <View style={styles.addonsCardBox}>
                <Text style={styles.addonsSectionTitle}>{addonsSectionTitle}</Text>
                <Text style={styles.addonsSectionSub}>{addonsSectionSub}</Text>

                {addonList.map((addon, idx) => {
                  const addonKey = addon.id || addon._id || addon.name;
                  const isSelected = selectedAddonIds?.has(addonKey);
                  const isOutOfStock = addon.isOutOfStock;
                  const isLast = idx === addonList.length - 1;

                  return (
                    <TouchableOpacity
                      key={addonKey}
                      activeOpacity={isOutOfStock ? 1 : 0.8}
                      disabled={isOutOfStock}
                      onPress={() => onToggleAddon(addonKey)}
                      style={[styles.addonRowItem, isLast && { borderBottomWidth: 0 }]}
                    >
                      <View style={styles.addonThumbWrap}>
                        <Image
                          source={{ uri: addon.image }}
                          style={styles.addonThumbImg}
                          contentFit="cover"
                          transition={180}
                          cachePolicy="memory-disk"
                        />
                        <View style={styles.addonVegDotWrap}>
                          <VegMarker isVeg={addon.isVeg} size={11} />
                        </View>
                      </View>

                      <View style={styles.addonTextCol}>
                        <Text style={styles.addonNameText} numberOfLines={2}>
                          {addon.name}
                        </Text>
                        <Text style={styles.addonPriceText}>
                          +₹{addon.price}
                          {isOutOfStock ? '  •  Out of stock' : ''}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.addonCheckbox,
                          isSelected && styles.addonCheckboxSelected,
                          isOutOfStock && styles.addonCheckboxDisabled,
                        ]}
                      >
                        {isSelected && <MaterialIcons name="check" size={14} color="#FFFFFF" />}
                      </View>
                    </TouchableOpacity>
                  );
                })}

                {!showMoreAddons && remainingAddonCount > 0 && (
                  <TouchableOpacity style={styles.moreAddonsBtn} onPress={onShowMoreAddons}>
                    <Text style={styles.moreAddonsBtnText}>+{remainingAddonCount} more options</Text>
                    <MaterialIcons name="keyboard-arrow-down" size={16} color={C.primaryDeep} />
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View style={styles.noAddonsWrap}>
                <Text style={styles.noAddonsText}>
                  Select your quantity below to add this item to your cart.
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Sticky Bottom Bar */}
          <View style={styles.sheetBottomBar}>
            <View style={styles.sheetStepper}>
              <TouchableOpacity
                style={styles.sheetStepBtn}
                onPress={onDecrementQty}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons name="remove" size={17} color={C.primaryDeep} />
              </TouchableOpacity>
              <Text style={styles.sheetStepCount}>{customiseQty}</Text>
              <TouchableOpacity
                style={styles.sheetStepBtn}
                onPress={onIncrementQty}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons name="add" size={17} color={C.primaryDeep} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.sheetAddCtaTouch}
              activeOpacity={0.9}
              onPress={onConfirm}
            >
              <LinearGradient
                colors={['#FF6A1A', C.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.sheetAddCtaBtn}
              >
                <Text style={styles.sheetAddCtaText}>
                  Add Item{' '}
                  {item?.originalPrice && item.originalPrice > item.price && (
                    <Text style={styles.sheetAddCtaStrike}>
                      ₹{item.originalPrice * customiseQty}{' '}
                    </Text>
                  )}
                  ₹{((item?.price || 0) + addonsTotalPrice) * customiseQty}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalTopCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 4,
  },
  customiseSheetContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: height * 0.78,
    paddingTop: 16,
  },
  sheetDishHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  sheetDishThumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: C.canvas,
  },
  sheetDishInfoCol: {
    flex: 1,
    marginLeft: 12,
    gap: 3,
  },
  sheetDishName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: C.text,
  },
  sheetDishPrice: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.textSec,
  },
  sheetHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sheetIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetDivider: {
    height: 1,
    backgroundColor: C.hairline,
    marginBottom: 14,
  },
  addonsCardBox: {
    backgroundColor: C.canvas,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  addonsSectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: C.text,
  },
  addonsSectionSub: {
    fontSize: 12,
    color: C.textSec,
    marginTop: 2,
    marginBottom: 12,
  },
  addonRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E8EBEF',
    gap: 11,
  },
  addonThumbWrap: {
    width: 46,
    height: 46,
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#FFFFFF',
  },
  addonThumbImg: {
    width: '100%',
    height: '100%',
  },
  addonVegDotWrap: {
    position: 'absolute',
    top: 3,
    left: 3,
  },
  addonTextCol: {
    flex: 1,
  },
  addonNameText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.text,
  },
  addonPriceText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.textSec,
    marginTop: 2,
  },
  addonCheckbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.6,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addonCheckboxSelected: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  addonCheckboxDisabled: {
    backgroundColor: '#ECEEF2',
    borderColor: '#DDE2EA',
  },
  moreAddonsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingTop: 12,
    paddingBottom: 2,
  },
  moreAddonsBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: C.primaryDeep,
  },
  noAddonsWrap: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  noAddonsText: {
    fontSize: 13.5,
    color: C.textSec,
    fontWeight: '600',
    textAlign: 'center',
  },
  sheetBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 14 : 12,
    borderTopWidth: 1,
    borderTopColor: C.hairline,
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  sheetStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: C.primary,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 10,
    width: 104,
    backgroundColor: C.primarySoft,
  },
  sheetStepBtn: {
    padding: 2,
  },
  sheetStepCount: {
    fontSize: 15.5,
    fontWeight: '900',
    color: C.primaryDeep,
  },
  sheetAddCtaTouch: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  sheetAddCtaBtn: {
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetAddCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  sheetAddCtaStrike: {
    color: 'rgba(255,255,255,0.75)',
    textDecorationLine: 'line-through',
    fontSize: 13.5,
    fontWeight: '600',
  },
});

export default CustomizationSheet;
