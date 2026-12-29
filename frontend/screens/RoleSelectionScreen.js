import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../utils/theme';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const RoleSelectionScreen = ({ navigation }) => {
  const roles = [
    {
      id: 'customer',
      title: 'Customer',
      tagline: 'Food & Essentials',
      badge: 'MOST POPULAR',
      badgeBg: '#FFF1E8',
      badgeText: '#FC8019',
      description: 'Order authentic village recipes, delicious local cuisines & fresh daily groceries.',
      perks: ['⚡ 25-35 min delivery', '🍲 Authentic handpicked taste'],
      icon: 'restaurant-menu',
      gradient: ['#FF7A00', '#FC8019'],
      shadowColor: '#FC8019',
      actionBg: '#FFF2E6',
      actionColor: '#FC8019',
      accentBorder: 'rgba(252, 128, 25, 0.22)',
    },
    {
      id: 'vendor',
      title: 'Restaurant Partner',
      tagline: 'Vendor & Kitchen',
      badge: 'BUSINESS',
      badgeBg: '#E8F8F0',
      badgeText: '#0F8A3C',
      description: 'Manage live orders, customize your menu & scale your culinary venture in real-time.',
      perks: ['📊 Live order dashboard', '📈 Rapid daily settlements'],
      icon: 'storefront',
      gradient: ['#10B981', '#059669'],
      shadowColor: '#059669',
      actionBg: '#E6F8EF',
      actionColor: '#059669',
      accentBorder: 'rgba(16, 185, 129, 0.22)',
    },
    {
      id: 'delivery',
      title: 'Delivery Hero',
      tagline: 'Fleet & Logistics',
      badge: 'EARN ON GO',
      badgeBg: '#EFF6FF',
      badgeText: '#2563EB',
      description: 'Deliver joy across town with flexible hours, smart routes & attractive incentives.',
      perks: ['💰 Instant payout tracking', '⏱️ Flexible work schedule'],
      icon: 'delivery-dining',
      gradient: ['#3B82F6', '#1D4ED8'],
      shadowColor: '#2563EB',
      actionBg: '#EEF4FF',
      actionColor: '#2563EB',
      accentBorder: 'rgba(37, 99, 235, 0.22)',
    },
  ];

  const handleRoleSelect = async (roleId) => {
    // Clear all previous user data when switching roles
    try {
      await AsyncStorage.multiRemove([
        'customerData',
        'customerToken',
        'vendorData',
        'vendorToken',
        'deliveryData',
        'deliveryToken',
      ]);
      console.log('Cleared previous user data for role switch');
    } catch (error) {
      console.error('Error clearing user data:', error);
    }

    navigation.navigate(roleId.charAt(0).toUpperCase() + roleId.slice(1));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF9F5" translucent={Platform.OS === 'android'} />

      {/* Decorative Ambient Background Glows */}
      <View style={styles.ambientContainer} pointerEvents="none">
        <LinearGradient
          colors={['rgba(252, 128, 25, 0.12)', 'rgba(255, 255, 255, 0)']}
          style={styles.ambientTopRight}
        />
        <LinearGradient
          colors={['rgba(16, 185, 129, 0.08)', 'rgba(255, 255, 255, 0)']}
          style={styles.ambientBottomLeft}
        />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={true}
      >
        {/* Header Branding Section */}
        <MotiView
          from={{ opacity: 0, translateY: -28 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 700 }}
          style={styles.headerSection}
        >
          {/* Crest / Logo Emblem */}
          <View style={styles.emblemWrapper}>
            <LinearGradient
              colors={['#FF8A00', '#FC8019', '#E26D07']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.emblemContainer}
            >
              <MaterialIcons name="restaurant" size={30} color="#FFFFFF" />
            </LinearGradient>
            <View style={styles.emblemPulseRing} />
          </View>

          {/* EST Badge */}
          <View style={styles.pillBadgeWrapper}>
            <LinearGradient
              colors={['#FFF1E5', '#FFE7D1']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.pillBadge}
            >
              <MaterialIcons name="auto-awesome" size={13} color="#E26D07" style={{ marginRight: 5 }} />
              <Text style={styles.pillBadgeText}>EST. 2026 • ROYAL CULINARY</Text>
            </LinearGradient>
          </View>

          {/* Main Title */}
          <Text style={styles.brandTitle}>Gaon Zaika</Text>

          {/* Subtitle with accent lines */}
          <View style={styles.subtitleRow}>
            <View style={styles.subLine} />
            <Text style={styles.brandSubtitle}>PREMIUM VILLAGE DINING</Text>
            <View style={styles.subLine} />
          </View>

          <Text style={styles.selectPrompt}>
            Select your role to explore tailored features
          </Text>
        </MotiView>

        {/* Role Cards List */}
        <View style={styles.rolesContainer}>
          {roles.map((role, index) => (
            <MotiView
              key={role.id}
              from={{ opacity: 0, translateY: 35, scale: 0.95 }}
              animate={{ opacity: 1, translateY: 0, scale: 1 }}
              transition={{ type: 'spring', damping: 16, delay: 150 + index * 120 }}
            >
              <TouchableOpacity
                style={[
                  styles.roleCard,
                  { borderColor: role.accentBorder },
                ]}
                onPress={() => handleRoleSelect(role.id)}
                activeOpacity={0.88}
              >
                {/* Subtle Card Header Highlight */}
                <LinearGradient
                  colors={['rgba(255, 255, 255, 0.9)', 'rgba(250, 250, 252, 0.4)']}
                  style={StyleSheet.absoluteFillObject}
                  borderRadius={22}
                />

                {/* Card Top Row: Icon + Title/Tagline + Badge */}
                <View style={styles.cardHeaderRow}>
                  {/* Glowing Icon Squircle */}
                  <LinearGradient
                    colors={role.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.roleIconBox}
                  >
                    <MaterialIcons name={role.icon} size={28} color="#FFFFFF" />
                  </LinearGradient>

                  {/* Title & Tagline */}
                  <View style={styles.cardTitleBox}>
                    <Text style={styles.roleTitleText}>{role.title}</Text>
                    <Text style={[styles.roleTaglineText, { color: role.actionColor }]}>
                      {role.tagline}
                    </Text>
                  </View>

                  {/* Top-Right Badge */}
                  <View style={[styles.categoryBadge, { backgroundColor: role.badgeBg }]}>
                    <Text style={[styles.categoryBadgeText, { color: role.badgeText }]}>
                      {role.badge}
                    </Text>
                  </View>
                </View>

                {/* Card Description */}
                <Text style={styles.roleDescText}>{role.description}</Text>

                {/* Divider */}
                <View style={styles.cardDivider} />

                {/* Card Bottom: Perks + Circular Arrow Button */}
                <View style={styles.cardFooterRow}>
                  <View style={styles.perksList}>
                    {role.perks.map((perk, i) => (
                      <View key={i} style={styles.perkChip}>
                        <Text style={styles.perkChipText}>{perk}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Interactive Action Button */}
                  <View style={[styles.actionArrowCircle, { backgroundColor: role.actionBg }]}>
                    <MaterialIcons name="arrow-forward" size={18} color={role.actionColor} />
                  </View>
                </View>
              </TouchableOpacity>
            </MotiView>
          ))}
        </View>

        {/* Footer Section */}
        <MotiView
          from={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 600, duration: 800 }}
          style={styles.footerSection}
        >
          {/* Trust Highlights */}
          <View style={styles.trustBadgesRow}>
            <View style={styles.trustItem}>
              <MaterialIcons name="verified-user" size={14} color="#0F8A3C" />
              <Text style={styles.trustText}>100% Authentic</Text>
            </View>
            <View style={styles.trustDot} />
            <View style={styles.trustItem}>
              <MaterialIcons name="bolt" size={15} color="#FC8019" />
              <Text style={styles.trustText}>Express Delivery</Text>
            </View>
            <View style={styles.trustDot} />
            <View style={styles.trustItem}>
              <MaterialIcons name="favorite" size={13} color="#E43B4F" />
              <Text style={styles.trustText}>Desi Zaika</Text>
            </View>
          </View>

          <Text style={styles.footerCopyright}>
            EXCLUSIVE CULINARY EXPERIENCE • GAON ZAIKA
          </Text>
        </MotiView>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 44 : 16,
    paddingBottom: 32,
    justifyContent: 'space-between',
  },

  // Ambient Light Effects
  ambientContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  ambientTopRight: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  ambientBottomLeft: {
    position: 'absolute',
    bottom: -40,
    left: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
  },

  // Header Styling
  headerSection: {
    alignItems: 'center',
    marginBottom: 24,
    paddingTop: 8,
  },
  emblemWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emblemContainer: {
    width: 66,
    height: 66,
    borderRadius: 33,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FC8019',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
  emblemPulseRing: {
    position: 'absolute',
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 1.5,
    borderColor: 'rgba(252, 128, 25, 0.25)',
  },
  pillBadgeWrapper: {
    marginBottom: 12,
  },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(252, 128, 25, 0.25)',
  },
  pillBadgeText: {
    color: '#B45309',
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 1.2,
  },
  brandTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  subLine: {
    width: 24,
    height: 1,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 10,
  },
  brandSubtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  selectPrompt: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '500',
    marginTop: 2,
  },

  // Roles Container & Cards
  rolesContainer: {
    gap: 16,
    marginBottom: 20,
  },
  roleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1.2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    overflow: 'hidden',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  roleIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
    marginRight: 14,
  },
  cardTitleBox: {
    flex: 1,
  },
  roleTitleText: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  roleTaglineText: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: 0.2,
  },
  categoryBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  roleDescText: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 19.5,
    fontWeight: '400',
    marginBottom: 14,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginBottom: 12,
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  perksList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    flex: 1,
    marginRight: 10,
  },
  perkChip: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  perkChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  actionArrowCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Footer Section
  footerSection: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 8,
  },
  trustBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trustText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  trustDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 8,
  },
  footerCopyright: {
    fontSize: 10.5,
    color: '#94A3B8',
    fontWeight: '700',
    letterSpacing: 1.2,
    textAlign: 'center',
  },
});

export default RoleSelectionScreen;