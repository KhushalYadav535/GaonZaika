import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../utils/theme';

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  card: '#FFFFFF',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
  primaryBorder: '#FFD7B5',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  emeraldSoft: theme?.colors?.martPrimaryLight || '#ECFBF4',
  emeraldBorder: '#C6F0D6',
};

const RestaurantHeroCard = ({
  name = 'Restaurant',
  heroBannerUrl = null,
  rating = '5.0',
  ratingsCount = 'Verified',
  deliveryTime = '25–35 mins',
  distance = '1.00 km',
  address = 'Local Market',
  isPureVeg = false,
  offers = [],
  freeDeliveryThreshold = 49,
  onPressInfo,
  onPressSchedule,
  onPressOffers,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [heroBannerUrl]);

  const offerHeadline =
    offers.length > 0
      ? offers[0].title || `${offers[0].code}: ${offers[0].description}`
      : freeDeliveryThreshold > 0
        ? `Free delivery on orders above ₹${freeDeliveryThreshold}`
        : 'Fresh & hygienic food prepared to order';

  return (
    <View style={styles.heroOuterWrap}>
      <View style={styles.restCard}>
        {heroBannerUrl && !heroImgFailed ? (
          <View style={styles.heroBannerWrap}>
            <Image
              source={{ uri: heroBannerUrl }}
              style={styles.heroBannerImg}
              contentFit="cover"
              transition={180}
              cachePolicy="memory-disk"
              onError={() => setHeroImgFailed(true)}
            />
          </View>
        ) : (
          <LinearGradient
            colors={['#FFF2E5', '#FFF9F4']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroFallbackStrip}
          >
            <View style={styles.heroFallbackIcon}>
              <MaterialIcons name="restaurant" size={20} color={C.primary} />
            </View>
            <Text style={styles.heroFallbackLabel}>Freshly cooked to order</Text>
          </LinearGradient>
        )}

        <View style={styles.restCardBody}>
          {/* Row 1: Name + Rating Pill */}
          <View style={styles.restTitleRow}>
            <TouchableOpacity
              style={styles.restNameTouch}
              activeOpacity={0.8}
              onPress={onPressInfo}
            >
              <Text style={styles.restNameText} numberOfLines={2}>
                {name}
              </Text>
              <MaterialIcons name="info-outline" size={17} color={C.textMuted} />
            </TouchableOpacity>

            <View style={styles.ratingCol}>
              <View style={styles.solidRatingBadge}>
                <MaterialIcons name="star" size={13} color="#FFFFFF" />
                <Text style={styles.solidRatingText}>{rating}</Text>
              </View>
              <Text style={styles.ratingSubCount}>{ratingsCount}</Text>
            </View>
          </View>

          {/* Row 2: Compact Chips */}
          <View style={styles.metaChipsRow}>
            <View style={styles.metaChipEmerald}>
              <MaterialIcons name="bolt" size={13} color={C.emerald} />
              <Text style={styles.metaChipEmeraldText}>{deliveryTime}</Text>
            </View>

            <View style={styles.metaChipNeutral}>
              <MaterialIcons name="location-on" size={12.5} color={C.textSec} />
              <Text style={styles.metaChipNeutralText}>{distance}</Text>
            </View>

            {isPureVeg && (
              <View style={styles.metaChipEmerald}>
                <MaterialIcons name="eco" size={12.5} color={C.emerald} />
                <Text style={styles.metaChipEmeraldText}>Pure Veg</Text>
              </View>
            )}
          </View>

          {/* Row 3: Address + Schedule for later */}
          <View style={styles.addressRow}>
            <Text style={styles.infoSubText} numberOfLines={1}>
              {address}
            </Text>
            <TouchableOpacity style={styles.scheduleBtn} onPress={onPressSchedule}>
              <Text style={styles.scheduleLaterText}>Schedule</Text>
              <MaterialIcons name="keyboard-arrow-down" size={14} color={C.textSec} />
            </TouchableOpacity>
          </View>

          {/* Row 4: Real Offers Strip */}
          <TouchableOpacity
            style={styles.offersStrip}
            activeOpacity={0.88}
            onPress={onPressOffers}
          >
            <View style={styles.offersStripLeft}>
              <View style={styles.offerIconCircle}>
                <MaterialIcons name="local-offer" size={14} color={C.primary} />
              </View>
              <Text style={styles.offersStripTitle} numberOfLines={1}>
                {offerHeadline}
              </Text>
            </View>
            <View style={styles.offersStripRight}>
              <Text style={styles.offersStripMore}>
                {offers.length > 0 ? `${offers.length} offers` : 'View'}
              </Text>
              <MaterialIcons name="keyboard-arrow-right" size={15} color={C.primaryDeep} />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  heroOuterWrap: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
    backgroundColor: C.canvas,
  },
  restCard: {
    backgroundColor: C.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.cardBorder,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  heroBannerWrap: {
    width: '100%',
    height: 128,
    backgroundColor: C.primarySoft,
  },
  heroBannerImg: {
    width: '100%',
    height: '100%',
  },
  heroFallbackStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: C.primaryBorder,
  },
  heroFallbackIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroFallbackLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: C.primaryDeep,
  },
  restCardBody: {
    padding: 15,
  },
  restTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  restNameTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  restNameText: {
    fontSize: 21,
    fontWeight: '900',
    color: C.text,
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  ratingCol: {
    alignItems: 'flex-end',
  },
  solidRatingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    backgroundColor: C.emerald,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
  },
  solidRatingText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  ratingSubCount: {
    fontSize: 10.5,
    color: C.textMuted,
    marginTop: 2.5,
    fontWeight: '600',
  },
  metaChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 10,
  },
  metaChipEmerald: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: C.emeraldSoft,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.emeraldBorder,
  },
  metaChipEmeraldText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.emerald,
  },
  metaChipNeutral: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.canvas,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  metaChipNeutralText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.textSec,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 9,
    gap: 8,
  },
  infoSubText: {
    fontSize: 12,
    color: C.textSec,
    fontWeight: '500',
    flex: 1,
  },
  scheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.canvas,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  scheduleLaterText: {
    fontSize: 11,
    color: C.textSec,
    fontWeight: '700',
  },
  offersStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.primarySoft,
    borderRadius: 13,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginTop: 12,
    borderWidth: 1,
    borderColor: C.primaryBorder,
  },
  offersStripLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  offerIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offersStripTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: C.primaryDeep,
    flex: 1,
  },
  offersStripRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    marginLeft: 6,
  },
  offersStripMore: {
    fontSize: 11.5,
    color: C.primaryDeep,
    fontWeight: '800',
  },
});

export default RestaurantHeroCard;
