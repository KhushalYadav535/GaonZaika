import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');
const VEG_GREEN = '#0F8A3C';
const CARD_WIDTH = width - 28;

const getRatingBgColor = (rating) => {
  const r = Number(rating || 0);
  if (r >= 4.0) return '#15803D';
  if (r >= 3.5) return '#D97706';
  return '#64748B';
};

const VegMarker = ({ isVeg }) => (
  <View style={[st.vegMarker, { borderColor: isVeg ? VEG_GREEN : '#E43B4F' }]}>
    <View style={[st.vegDot, { backgroundColor: isVeg ? VEG_GREEN : '#E43B4F' }]} />
  </View>
);

const RestaurantFoodCard = React.memo(({
  restaurant,
  featuredData,
  isFav,
  onToggleFav,
  onPress,
  cartItems,
  cartTotal,
  onGoToCart,
  dynamicOffer,
  quickQty,
  onQuickAdd,
  onQuickRemove,
}) => {
  const [activeSlide, setActiveSlide] = useState(0);

  const menuItems = useMemo(
    () => (featuredData?.allItems || []).filter((item) => item.isAvailable !== false),
    [featuredData]
  );

  const slides = useMemo(() => {
    if (menuItems.length > 0) {
      return menuItems.slice(0, 6).map((it) => ({
        id: it.id,
        name: it.name,
        price: it.price,
        image: it.image || restaurant.image,
        isVeg: it.isVeg !== undefined ? it.isVeg : restaurant.isPureVeg,
      }));
    }
    return [{
      id: 'default',
      name: restaurant.cuisine || restaurant.name,
      price: restaurant.minOrder || 100,
      image: restaurant.image,
      isVeg: restaurant.isPureVeg,
    }];
  }, [menuItems, restaurant]);

  const currentDish = slides[activeSlide] || slides[0];
  const featuredItem = featuredData?.item;
  const distText =
    restaurant.distanceKm !== undefined && restaurant.distanceKm !== null
      ? `${Number(restaurant.distanceKm).toFixed(1)} km`
      : restaurant.distance || '1.0 km';
  const feeText =
    restaurant.deliveryFee === 0 || (restaurant.deliveryFee !== undefined && restaurant.deliveryFee <= 10)
      ? 'Free delivery'
      : `₹${restaurant.deliveryFee || 20} delivery`;
  const isFreeFee =
    restaurant.deliveryFee === 0 || (restaurant.deliveryFee !== undefined && restaurant.deliveryFee <= 10);

  return (
    <View style={st.card}>
      {/* Swipeable Food-First Image Carousel */}
      <View style={st.cardImageWrap}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / CARD_WIDTH);
            if (idx >= 0 && idx < slides.length) setActiveSlide(idx);
          }}
          scrollEventThrottle={16}
        >
          {slides.map((slide, idx) => (
            <TouchableOpacity
              key={slide.id || idx}
              activeOpacity={restaurant.isOpen ? 0.94 : 1}
              onPress={onPress}
              style={{ width: CARD_WIDTH, height: 212 }}
            >
              <Image
                source={{ uri: slide.image }}
                style={st.cardCoverImage}
                contentFit="cover"
                transition={180}
                cachePolicy="memory-disk"
              />
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Top & bottom gradient scrims for crisp legibility over any dish photo */}
        <LinearGradient
          colors={['rgba(15,23,42,0.5)', 'transparent']}
          style={st.cardTopScrim}
          pointerEvents="none"
        />
        <LinearGradient
          colors={['transparent', 'rgba(15,23,42,0.82)']}
          style={st.cardBottomScrim}
          pointerEvents="none"
        />

        {/* Top-left dish pill */}
        <View style={st.dishPill}>
          <VegMarker isVeg={currentDish.isVeg} />
          <Text style={st.dishPillText} numberOfLines={1}>
            {currentDish.name}
          </Text>
          {menuItems.length > 0 && (
            <Text style={st.dishPillPrice}>₹{currentDish.price}</Text>
          )}
        </View>

        {/* Top-right favourite button */}
        <TouchableOpacity
          style={st.favCircle}
          onPress={() => onToggleFav(restaurant.id)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.8}
        >
          <MaterialIcons
            name={isFav ? 'favorite' : 'favorite-border'}
            size={20}
            color={isFav ? '#FF4757' : '#FFFFFF'}
          />
        </TouchableOpacity>

        {/* Bottom-left genuine offer badge */}
        <View style={st.bottomLeftOverlay} pointerEvents="none">
          {dynamicOffer ? (
            <View>
              <View style={st.offerPill}>
                <MaterialIcons name="local-offer" size={11} color="#FFFFFF" />
                <Text style={st.offerPillText}>{dynamicOffer.main}</Text>
              </View>
              {dynamicOffer.sub ? (
                <Text style={st.offerSubOverlay} numberOfLines={1}>
                  {dynamicOffer.sub}
                </Text>
              ) : null}
            </View>
          ) : restaurant.isPureVeg ? (
            <View style={[st.offerPill, { backgroundColor: 'rgba(15,138,60,0.92)' }]}>
              <MaterialIcons name="eco" size={11} color="#FFFFFF" />
              <Text style={st.offerPillText}>PURE VEG</Text>
            </View>
          ) : null}
        </View>

        {/* Bottom-right ETA pill + slide dots */}
        <View style={st.bottomRightOverlay} pointerEvents="none">
          {slides.length > 1 && (
            <View style={st.dotsRow}>
              {slides.map((_, i) => (
                <View key={i} style={[st.dot, activeSlide === i && st.dotActive]} />
              ))}
            </View>
          )}
          <View style={st.etaFloatPill}>
            <MaterialIcons name="bolt" size={13} color={VEG_GREEN} />
            <Text style={st.etaFloatText}>
              {restaurant.estimatedDeliveryTime || restaurant.deliveryTime || '25–30 mins'}
            </Text>
          </View>
        </View>

        {/* Closed overlay */}
        {!restaurant.isOpen && (
          <View style={st.closedOverlay}>
            <View style={st.closedBox}>
              <MaterialIcons name="schedule" size={22} color="#FFFFFF" />
              <Text style={st.closedText}>CURRENTLY CLOSED</Text>
              <Text style={st.closedSubText}>Opens soon for orders</Text>
            </View>
          </View>
        )}
      </View>

      {/* Details */}
      <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={st.cardBody}>
        <View style={st.cardTitleRow}>
          <Text style={st.cardRestName} numberOfLines={1}>
            {restaurant.name}
          </Text>
          <View style={[st.ratingPill, { backgroundColor: getRatingBgColor(restaurant.rating) }]}>
            <Text style={st.ratingText}>
              {restaurant.rating ? Number(restaurant.rating).toFixed(1) : 'NEW'}
            </Text>
            {restaurant.rating ? (
              <MaterialIcons name="star" size={11} color="#FFFFFF" />
            ) : null}
          </View>
        </View>

        <View style={st.cardCuisineRow}>
          <Text style={st.cardCuisineText} numberOfLines={1}>
            {restaurant.cuisine || 'Local Kitchen'}
            {restaurant.totalRatings > 0 ? ` • ${restaurant.totalRatings}+ ratings` : ''}
          </Text>
          {restaurant.isPureVeg && (
            <View style={st.pureVegChip}>
              <Text style={st.pureVegChipText}>VEG</Text>
            </View>
          )}
        </View>

        <View style={st.cardMetaRow}>
          <View style={st.metaItem}>
            <MaterialIcons name="location-on" size={13} color="#64748B" />
            <Text style={st.metaText}>{distText}</Text>
          </View>
          <Text style={st.metaDot}>•</Text>
          <View style={st.metaItem}>
            <MaterialIcons
              name="two-wheeler"
              size={14}
              color={isFreeFee ? VEG_GREEN : '#64748B'}
            />
            <Text style={[st.metaText, isFreeFee && { color: VEG_GREEN, fontWeight: '800' }]}>
              {feeText}
            </Text>
          </View>
          <Text style={st.metaDot}>•</Text>
          <Text style={st.metaText}>Min ₹{restaurant.minOrder || 100}</Text>
        </View>
      </TouchableOpacity>

      {/* Inline Quick-Add Must-Try Dish Row */}
      {restaurant.isOpen && featuredItem && (
        <View style={st.quickDishRow}>
          <View style={st.quickDishLeft}>
            <VegMarker isVeg={featuredItem.isVeg !== undefined ? featuredItem.isVeg : restaurant.isPureVeg} />
            <View style={{ flex: 1 }}>
              <Text style={st.quickDishName} numberOfLines={1}>
                {featuredItem.name}
              </Text>
              <Text style={st.quickDishPrice}>₹{featuredItem.price} • Bestseller</Text>
            </View>
          </View>

          {quickQty > 0 ? (
            <View style={st.inlineStepper}>
              <TouchableOpacity
                style={st.inlineStepBtn}
                onPress={() => onQuickRemove(restaurant.id, featuredItem.id)}
              >
                <MaterialIcons name="remove" size={15} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={st.inlineStepQty}>{quickQty}</Text>
              <TouchableOpacity
                style={st.inlineStepBtn}
                onPress={() => onQuickAdd(restaurant, featuredItem)}
              >
                <MaterialIcons name="add" size={15} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={st.inlineAddBtn}
              activeOpacity={0.82}
              onPress={() => onQuickAdd(restaurant, featuredItem)}
            >
              <Text style={st.inlineAddText}>ADD</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Per-restaurant Quick Cart Bar */}
      {cartItems.length > 0 && (
        <TouchableOpacity style={st.restCartBar} onPress={onGoToCart} activeOpacity={0.9}>
          <View style={st.restCartLeft}>
            <View style={st.restCartBubble}>
              <Text style={st.restCartBubbleText}>
                {cartItems.reduce((t, i) => t + i.quantity, 0)}
              </Text>
            </View>
            <Text style={st.restCartLabel}>
              {cartItems.length} {cartItems.length > 1 ? 'items' : 'item'} added • ₹{cartTotal}
            </Text>
          </View>
          <View style={st.restCartCta}>
            <Text style={st.restCartCtaText}>Checkout</Text>
            <MaterialIcons name="arrow-forward" size={13} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
});

const st = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginBottom: 18,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#EAEDF1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  cardImageWrap: {
    position: 'relative',
    width: '100%',
    height: 212,
    backgroundColor: '#F1F5F9',
  },
  cardCoverImage: { width: '100%', height: '100%' },
  cardTopScrim: { position: 'absolute', top: 0, left: 0, right: 0, height: 64 },
  cardBottomScrim: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 92 },
  dishPill: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    maxWidth: '75%',
  },
  dishPillText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700', flexShrink: 1 },
  dishPillPrice: { color: '#FDE68A', fontSize: 11.5, fontWeight: '900' },
  favCircle: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomLeftOverlay: { position: 'absolute', bottom: 12, left: 12, maxWidth: '58%' },
  offerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#2563EB',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 7,
  },
  offerPillText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900', letterSpacing: 0.3 },
  offerSubOverlay: {
    color: 'rgba(255,255,255,0.95)',
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 3,
  },
  bottomRightOverlay: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    alignItems: 'flex-end',
    gap: 6,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15,23,42,0.38)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999,
  },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotActive: { width: 12, backgroundColor: '#FFFFFF' },
  etaFloatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3,
  },
  etaFloatText: { fontSize: 11, fontWeight: '900', color: '#0F172A' },
  closedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15,23,42,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closedBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(15,23,42,0.85)',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  closedText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13.5,
    letterSpacing: 1.2,
    marginTop: 4,
  },
  closedSubText: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '600', marginTop: 2 },
  cardBody: { paddingHorizontal: 14, paddingTop: 13, paddingBottom: 12, gap: 5 },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  cardRestName: {
    fontSize: 18.5,
    fontWeight: '900',
    color: '#0F172A',
    flex: 1,
    letterSpacing: -0.3,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7.5,
    paddingVertical: 3.5,
    borderRadius: 8,
  },
  ratingText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  cardCuisineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardCuisineText: { fontSize: 12.5, color: '#5B6270', fontWeight: '600', flex: 1 },
  pureVegChip: {
    backgroundColor: '#E8F7ED',
    borderWidth: 1,
    borderColor: '#B8E8C7',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  pureVegChipText: { fontSize: 9, fontWeight: '900', color: VEG_GREEN, letterSpacing: 0.4 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaText: { fontSize: 12, color: '#475569', fontWeight: '600' },
  metaDot: { fontSize: 12, color: '#CBD5E1' },
  quickDishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 14,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#EDF0F4',
    gap: 10,
  },
  quickDishLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  quickDishName: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  quickDishPrice: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 1 },
  inlineAddBtn: {
    backgroundColor: '#ECFDF3',
    borderWidth: 1.3,
    borderColor: VEG_GREEN,
    paddingHorizontal: 16,
    height: 32,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inlineAddText: { color: VEG_GREEN, fontSize: 12, fontWeight: '900', letterSpacing: 0.4 },
  inlineStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VEG_GREEN,
    borderRadius: 9,
    height: 32,
  },
  inlineStepBtn: { paddingHorizontal: 8, height: '100%', justifyContent: 'center' },
  inlineStepQty: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    minWidth: 18,
    textAlign: 'center',
  },
  restCartBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F8A3C',
    marginHorizontal: 14,
    marginBottom: 12,
    borderRadius: 13,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  restCartLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  restCartBubble: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  restCartBubbleText: { color: VEG_GREEN, fontSize: 11.5, fontWeight: '900' },
  restCartLabel: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  restCartCta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  restCartCtaText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  vegMarker: {
    width: 13,
    height: 13,
    borderWidth: 1.5,
    borderRadius: 3,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  vegDot: { width: 5.5, height: 5.5, borderRadius: 3 },
});

export default RestaurantFoodCard;
