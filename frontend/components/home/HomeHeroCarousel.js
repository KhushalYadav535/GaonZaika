import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../utils/theme';

const { width } = Dimensions.get('window');
const BRAND = theme.colors.primary || '#FC8019';
const VEG_GREEN = '#0F8A3C';
const OFFER_CARD_WIDTH = width - 48;
const OFFER_CARD_GAP = 12;
const OFFER_SNAP_INTERVAL = OFFER_CARD_WIDTH + OFFER_CARD_GAP;

const HomeHeroCarousel = ({ slides, copiedPromo, autoScrollEnabled = true }) => {
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);
  const offersScrollRef = useRef(null);
  const isOffersInteracting = useRef(false);
  const activeBannerIndexRef = useRef(0);

  useEffect(() => {
    if (!autoScrollEnabled || !slides || slides.length <= 1) return;
    const timer = setInterval(() => {
      if (isOffersInteracting.current || !offersScrollRef.current) return;
      const next = (activeBannerIndexRef.current + 1) % slides.length;
      activeBannerIndexRef.current = next;
      setActiveBannerIndex(next);
      offersScrollRef.current.scrollTo({ x: next * OFFER_SNAP_INTERVAL, animated: true });
    }, 4500);
    return () => clearInterval(timer);
  }, [autoScrollEnabled, slides?.length]);

  return (
    <View style={st.heroSection}>
      <ScrollView
        ref={offersScrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={OFFER_SNAP_INTERVAL}
        decelerationRate="fast"
        contentContainerStyle={st.heroScrollContent}
        onScrollBeginDrag={() => {
          isOffersInteracting.current = true;
        }}
        onScrollEndDrag={() => {
          isOffersInteracting.current = false;
        }}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / OFFER_SNAP_INTERVAL);
          if (idx >= 0 && idx < slides.length) {
            activeBannerIndexRef.current = idx;
            setActiveBannerIndex(idx);
          }
        }}
      >
        {slides.map((slide) => (
          <TouchableOpacity
            key={slide.id}
            activeOpacity={0.92}
            style={{ width: OFFER_CARD_WIDTH }}
            onPress={slide.action}
          >
            {slide.kind === 'image' ? (
              <View style={st.heroImageCard}>
                <Image
                  source={{ uri: slide.imageUrl }}
                  style={st.heroImage}
                  contentFit="cover"
                  transition={180}
                  cachePolicy="memory-disk"
                />
              </View>
            ) : (
              <LinearGradient
                colors={slide.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={st.heroPromoCard}
              >
                <View style={st.heroDecoCircle} />
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <View style={st.heroTag}>
                    <Text style={st.heroTagText}>{slide.tag}</Text>
                  </View>
                  <Text style={st.heroPromoTitle} numberOfLines={2}>
                    {slide.title}
                  </Text>
                  <Text style={st.heroPromoSub} numberOfLines={2}>
                    {slide.subtitle}
                  </Text>
                  {slide.code ? (
                    <View
                      style={[
                        st.codePill,
                        copiedPromo === slide.code && st.codePillCopied,
                      ]}
                    >
                      <MaterialIcons
                        name={copiedPromo === slide.code ? 'check' : 'content-copy'}
                        size={11}
                        color={copiedPromo === slide.code ? VEG_GREEN : '#FFFFFF'}
                      />
                      <Text
                        style={[
                          st.codePillText,
                          copiedPromo === slide.code && { color: VEG_GREEN },
                        ]}
                      >
                        {copiedPromo === slide.code ? 'READY TO APPLY' : `CODE: ${slide.code}`}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View style={st.heroEmojiCircle}>
                  <Text style={{ fontSize: 34 }}>{slide.emoji}</Text>
                </View>
              </LinearGradient>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>

      {slides.length > 1 && (
        <View style={st.heroDotsRow}>
          {slides.map((_, i) => (
            <View
              key={i}
              style={[st.heroDot, activeBannerIndex === i && st.heroDotActive]}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const st = StyleSheet.create({
  heroSection: {
    marginTop: 2,
    marginBottom: 14,
  },
  heroScrollContent: {
    paddingHorizontal: 14,
    gap: OFFER_CARD_GAP,
  },
  heroImageCard: {
    height: 146,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroPromoCard: {
    minHeight: 142,
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  heroDecoCircle: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.12)',
    top: -40,
    right: -30,
  },
  heroTag: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 6,
  },
  heroTagText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  heroPromoTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 24,
    letterSpacing: -0.4,
  },
  heroPromoSub: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 4,
    lineHeight: 15,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    marginTop: 9,
    backgroundColor: 'rgba(15,23,42,0.28)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  codePillCopied: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  codePillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heroEmojiCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroDotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    marginTop: 9,
  },
  heroDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#DDE2E8',
  },
  heroDotActive: {
    width: 18,
    backgroundColor: BRAND,
  },
});

export default HomeHeroCarousel;
