import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { theme } from '../../utils/theme';

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  card: '#FFFFFF',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
  veg: theme?.colors?.veg || '#0F8A3C',
  nonVeg: theme?.colors?.nonVeg || '#E43B4F',
};

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=200';

const CartSuggestionsShelf = ({
  suggestions = [],
  loading = false,
  savingsTargetLabel = '',
  orderType = 'food',
  restaurantName = '',
  onAddSuggestion,
}) => {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <View style={styles.card}>
      <View style={styles.suggestionsHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardSectionTitle}>
            {savingsTargetLabel ? 'Quick add to unlock savings' : 'Complete your meal'}
          </Text>
          <Text style={styles.cardSubNoticeNoMargin}>
            {savingsTargetLabel ||
              `Popular pairings from ${orderType === 'grocery' ? 'Gaon Mart' : (restaurantName || 'this menu')}`}
          </Text>
        </View>
        <View style={styles.suggSparkBadge}>
          <MaterialIcons name="local-fire-department" size={14} color={C.primary} />
        </View>
      </View>

      {loading ? (
        <View style={styles.suggestionLoading}>
          <ActivityIndicator size="small" color={C.primary} />
          <Text style={styles.suggestionLoadingText}>Loading suggestions...</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.suggestionsScroll}
        >
          {suggestions.map((sugItem) => (
            <View key={sugItem.id} style={styles.suggestionItem}>
              <View style={styles.suggestionImgWrap}>
                <Image
                  source={{ uri: sugItem.image || FALLBACK_IMAGE }}
                  style={styles.suggestionItemImg}
                  contentFit="cover"
                  transition={180}
                  cachePolicy="memory-disk"
                />
                <View
                  style={[
                    styles.suggVegBadge,
                    { borderColor: sugItem.isVeg !== false ? C.veg : C.nonVeg },
                  ]}
                >
                  <View
                    style={[
                      styles.suggVegDot,
                      { backgroundColor: sugItem.isVeg !== false ? C.veg : C.nonVeg },
                    ]}
                  />
                </View>
              </View>
              <View style={styles.suggestionItemInfo}>
                <Text style={styles.suggestionItemName} numberOfLines={1}>
                  {sugItem.name}
                </Text>
                <View style={styles.suggPriceRow}>
                  <Text style={styles.suggestionItemPrice}>₹{sugItem.price}</Text>
                  <TouchableOpacity
                    style={styles.suggAddBtn}
                    activeOpacity={0.85}
                    onPress={() => onAddSuggestion(sugItem)}
                  >
                    <MaterialIcons name="add" size={12} color={C.primaryDeep} />
                    <Text style={styles.suggAddText}>ADD</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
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
  suggestionsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  suggSparkBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  suggestionLoadingText: {
    color: C.textSec,
    fontSize: 12,
  },
  suggestionsScroll: {
    gap: 10,
    paddingRight: 4,
  },
  suggestionItem: {
    width: 132,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.cardBorder,
    overflow: 'hidden',
  },
  suggestionImgWrap: {
    width: '100%',
    height: 82,
    position: 'relative',
    backgroundColor: C.canvas,
  },
  suggestionItemImg: {
    width: '100%',
    height: '100%',
  },
  suggVegBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 13,
    height: 13,
    borderWidth: 1.2,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggVegDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  suggestionItemInfo: {
    padding: 8,
  },
  suggestionItemName: {
    fontSize: 12,
    fontWeight: '700',
    color: C.text,
  },
  suggPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 7,
  },
  suggestionItemPrice: {
    fontSize: 12.5,
    fontWeight: '800',
    color: C.text,
  },
  suggAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    backgroundColor: C.primarySoft,
    borderWidth: 1,
    borderColor: C.primary,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  suggAddText: {
    color: C.primaryDeep,
    fontSize: 10.5,
    fontWeight: '900',
  },
});

export default CartSuggestionsShelf;
