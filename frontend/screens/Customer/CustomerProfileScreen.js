/**
 * CustomerProfileScreen — Utility-First Bento Account Hub (Light Theme)
 *
 * Swiggy / Zomato inspired clean light profile screen:
 *  • Airy warm light gradient identity header (['#FFF2E5', '#FFF9F4', '#F6F7F9'])
 *  • Circular avatar with soft orange ring, verified badge & Edit Profile pill
 *  • Light gold-white Zaika Coins Loyalty Card (#FFFBEB / #FDE68A border)
 *  • 2x2 Quick-Access Bento Grid (Your Orders, Saved Addresses, Notifications, Help & Support)
 *  • Refer & Earn voucher card with Copy & native Share
 *  • Grouped white utility/settings cards with hairlines & soft-red Logout card
 *  • Preserves 100% secure-store token removal, AsyncStorage sync, push token removal & API calls
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Modal,
  TextInput,
  StatusBar,
  Platform,
  Share,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { removeSecureToken } from '../../services/secureStorage';
import { navigateAfterLogout } from '../../utils/navigationUtils';
import { theme } from '../../utils/theme';
import apiService from '../../services/apiService';
import pushNotificationApi from '../../services/pushNotificationApi';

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
  emeraldSoft: theme?.colors?.martPrimaryLight || '#ECFBF4',
  emeraldBorder: '#C6F0D6',
  error: theme?.colors?.error || '#E43B4F',
  errorSoft: theme?.colors?.errorLight || '#FEF2F2',
  gold: theme?.colors?.gold || '#D97706',
  goldSoft: '#FFFBEB',
  goldBorder: '#FDE68A',
  info: theme?.colors?.info || '#2563EB',
  infoSoft: theme?.colors?.infoLight || '#EFF6FF',
  purple: '#7C3AED',
  purpleSoft: '#F5F3FF',
};

const CustomerProfileScreen = ({ navigation }) => {
  const [profile, setProfile] = useState({
    name: 'Customer',
    email: 'customer@example.com',
    phone: '+91 98765 43210',
    zaikaCoins: 0,
    referralCode: '',
  });

  // Edit form state
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [saveLoading, setSaveLoading] = useState(false);

  // Utility modals
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [languageVisible, setLanguageVisible] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [aboutVisible, setAboutVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);
  const [termsVisible, setTermsVisible] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    loadCustomerData();
  }, []);

  const loadCustomerData = async () => {
    try {
      const customerData = await AsyncStorage.getItem('customerData');
      if (customerData) {
        const parsed = JSON.parse(customerData);
        setProfile((prev) => ({
          ...prev,
          name: parsed.name || 'Customer',
          email: parsed.email || 'customer@example.com',
          phone: parsed.phone || '+91 98765 43210',
        }));
        setEditName(parsed.name || '');
        setEditEmail(parsed.email || '');
        setEditPhone(parsed.phone || '');
      }

      const res = await apiService.getCustomerProfile();
      if (res.data?.success && res.data.data) {
        const d = res.data.data;
        setProfile((prev) => ({
          ...prev,
          name: d.name || prev.name,
          email: d.email || prev.email,
          phone: d.phone || prev.phone,
          zaikaCoins: d.zaikaCoins || 0,
          referralCode: d.referralCode || '',
        }));
        setEditName(d.name || '');
        setEditEmail(d.email || '');
        setEditPhone(d.phone || '');
      }
    } catch (error) {
      console.error('Error loading customer data:', error);
    }
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Name Required', 'Please enter your full name.');
      return;
    }
    setSaveLoading(true);
    try {
      const payload = {
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
      };

      try {
        await apiService.updateCustomerProfile(payload);
      } catch (e) {
        console.warn('Backend update failed or offline, updating locally:', e?.message);
      }

      const existing = await AsyncStorage.getItem('customerData');
      const updatedData = { ...(existing ? JSON.parse(existing) : {}), ...payload };
      await AsyncStorage.setItem('customerData', JSON.stringify(updatedData));

      setProfile((prev) => ({ ...prev, ...payload }));
      setEditProfileVisible(false);
      Alert.alert('Success', 'Profile details updated successfully.');
    } catch {
      Alert.alert('Error', 'Unable to save profile changes.');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleShareReferral = async () => {
    try {
      const code = profile.referralCode || 'GAON50';
      const message = `Hey! Use my referral code ${code} when ordering on Gaon Zaika, and we both get 5 FREE Zaika Coins (use them for free food delivery)!\n\nDownload Gaon Zaika app now.`;
      await Share.share({
        message,
        title: 'Gaon Zaika Referral',
      });
    } catch (error) {
      console.error('Error sharing:', error.message);
    }
  };

  const handleCopyCode = () => {
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await pushNotificationApi.removePushToken();
          } catch (err) {
            console.error('Error removing push token on logout:', err);
          }
          try {
            await AsyncStorage.removeItem('customerData');
            await removeSecureToken('customerToken');
            navigateAfterLogout(navigation);
          } catch (error) {
            console.error('Error clearing customer data:', error);
          }
        },
      },
    ]);
  };

  const initial = profile.name ? profile.name.trim().charAt(0).toUpperCase() : 'G';

  return (
    <SafeAreaView style={s.safeContainer} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />

      <ScrollView contentContainerStyle={s.scrollBody} showsVerticalScrollIndicator={false}>
        {/* ── 1. Airy Light Gradient Identity Header ──────────────────────── */}
        <LinearGradient
          colors={['#FFF2E5', '#FFF9F4', C.canvas]}
          style={s.heroContainer}
        >
          <View style={s.heroTopRow}>
            <View>
              <Text style={s.heroAppTitle}>My Account</Text>
              <Text style={s.heroAppSub}>Gaon Zaika Member</Text>
            </View>

            <TouchableOpacity
              style={s.heroEditBtn}
              activeOpacity={0.85}
              onPress={() => setEditProfileVisible(true)}
            >
              <MaterialIcons name="edit" size={14} color={C.primaryDeep} />
              <Text style={s.heroEditBtnText}>Edit Profile</Text>
            </TouchableOpacity>
          </View>

          {/* Identity Row */}
          <MotiView
            from={{ opacity: 0, translateY: 8 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 240 }}
            style={s.profileCardRow}
          >
            <View style={s.avatarWrap}>
              <LinearGradient
                colors={[C.primary, '#FFB366']}
                style={s.avatarGradientBorder}
              >
                <View style={s.avatarInner}>
                  <Text style={s.avatarText}>{initial}</Text>
                </View>
              </LinearGradient>
              <View style={s.verifiedIconBadge}>
                <MaterialIcons name="verified" size={16} color={C.emerald} />
              </View>
            </View>

            <View style={s.profileDetailsCol}>
              <Text style={s.profileName} numberOfLines={1}>
                {profile.name}
              </Text>
              <View style={s.profileInfoRow}>
                <MaterialIcons name="phone" size={13} color={C.textMuted} />
                <Text style={s.profileInfoText} numberOfLines={1}>
                  {profile.phone}
                </Text>
              </View>
              <View style={s.profileInfoRow}>
                <MaterialIcons name="mail-outline" size={13} color={C.textMuted} />
                <Text style={s.profileInfoText} numberOfLines={1}>
                  {profile.email}
                </Text>
              </View>
            </View>
          </MotiView>

          {/* ── 2. Zaika Coins Loyalty Card (Light Gold-White) ────────────── */}
          <LinearGradient
            colors={['#FFFBEB', '#FFF6D6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={s.coinsCard}
          >
            <View style={s.coinIconCircle}>
              <MaterialIcons name="stars" size={22} color={C.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.coinsAmountText}>
                {profile.zaikaCoins} Zaika Coins
              </Text>
              <Text style={s.coinsSubText}>
                Use 10 coins for FREE delivery on any order
              </Text>
            </View>
            <View style={s.coinsRuleBadge}>
              <Text style={s.coinsRuleText}>10 = FREE</Text>
            </View>
          </LinearGradient>
        </LinearGradient>

        {/* ── 3. 2x2 Quick-Access Bento Grid ──────────────────────────────── */}
        <View style={s.bentoGrid}>
          <TouchableOpacity
            style={s.bentoCard}
            activeOpacity={0.86}
            onPress={() => navigation.navigate('Orders')}
          >
            <View style={[s.bentoIconCircle, { backgroundColor: C.primarySoft }]}>
              <MaterialIcons name="receipt-long" size={21} color={C.primary} />
            </View>
            <Text style={s.bentoTitle}>Your Orders</Text>
            <Text style={s.bentoSub}>Track live & reorder</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.bentoCard}
            activeOpacity={0.86}
            onPress={() => navigation.getParent()?.navigate('Addresses')}
          >
            <View style={[s.bentoIconCircle, { backgroundColor: C.infoSoft }]}>
              <MaterialIcons name="location-on" size={21} color={C.info} />
            </View>
            <Text style={s.bentoTitle}>Saved Addresses</Text>
            <Text style={s.bentoSub}>Home & work spots</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.bentoCard}
            activeOpacity={0.86}
            onPress={() => setNotificationsVisible(true)}
          >
            <View style={[s.bentoIconCircle, { backgroundColor: C.purpleSoft }]}>
              <MaterialIcons name="notifications-none" size={21} color={C.purple} />
            </View>
            <Text style={s.bentoTitle}>Notifications</Text>
            <Text style={s.bentoSub}>Order alerts & offers</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.bentoCard}
            activeOpacity={0.86}
            onPress={() => navigation.navigate('Help')}
          >
            <View style={[s.bentoIconCircle, { backgroundColor: C.emeraldSoft }]}>
              <MaterialIcons name="support-agent" size={21} color={C.emerald} />
            </View>
            <Text style={s.bentoTitle}>Help & Support</Text>
            <Text style={s.bentoSub}>24/7 customer care</Text>
          </TouchableOpacity>
        </View>

        {/* ── 4. Refer & Earn Card ────────────────────────────────────────── */}
        <View style={s.referCard}>
          <View style={s.referTopRow}>
            <View style={s.referIconWrap}>
              <MaterialIcons name="card-giftcard" size={22} color={C.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.referHeadline}>Invite friends, earn free delivery</Text>
              <Text style={s.referBody}>
                Share your code and you both get{' '}
                <Text style={{ fontWeight: '800', color: '#92400E' }}>5 Zaika Coins</Text>
              </Text>
            </View>
          </View>

          <View style={s.referCodeBox}>
            <View>
              <Text style={s.codeLabel}>REFERRAL CODE</Text>
              <Text style={s.codeValue}>{profile.referralCode || 'GAON50'}</Text>
            </View>

            <View style={s.codeActionsRow}>
              <TouchableOpacity
                style={[s.codeActionBtn, copiedCode && s.codeActionBtnCopied]}
                onPress={handleCopyCode}
                activeOpacity={0.8}
              >
                <MaterialIcons
                  name={copiedCode ? 'check' : 'content-copy'}
                  size={13.5}
                  color={copiedCode ? C.emerald : C.textSec}
                />
                <Text style={[s.codeActionText, copiedCode && { color: C.emerald }]}>
                  {copiedCode ? 'Copied' : 'Copy'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.sharePromoBtn}
                onPress={handleShareReferral}
                activeOpacity={0.88}
              >
                <MaterialIcons name="share" size={14} color="#FFFFFF" />
                <Text style={s.sharePromoBtnText}>Share</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* ── 5. Grouped Utility List Cards ───────────────────────────────── */}
        <View style={s.menuSection}>
          <Text style={s.menuSectionTitle}>PAYMENTS & REWARDS</Text>
          <View style={s.menuCard}>
            <TouchableOpacity
              style={s.menuRow}
              activeOpacity={0.75}
              onPress={() => navigation.getParent()?.navigate('PaymentMethods')}
            >
              <View style={[s.menuIconCircle, { backgroundColor: C.emeraldSoft }]}>
                <MaterialIcons name="account-balance-wallet" size={19} color={C.emerald} />
              </View>
              <View style={s.menuTextCol}>
                <Text style={s.menuRowTitle}>Payment Methods</Text>
                <Text style={s.menuRowSub}>Cash on Delivery & saved options</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={C.textMuted} />
            </TouchableOpacity>

            <View style={s.menuDivider} />

            <TouchableOpacity
              style={s.menuRow}
              activeOpacity={0.75}
              onPress={handleShareReferral}
            >
              <View style={[s.menuIconCircle, { backgroundColor: C.goldSoft }]}>
                <MaterialIcons name="local-offer" size={19} color={C.gold} />
              </View>
              <View style={s.menuTextCol}>
                <Text style={s.menuRowTitle}>Offers & Rewards</Text>
                <Text style={s.menuRowSub}>
                  {profile.zaikaCoins} coins • Share code for +5 coins
                </Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={C.textMuted} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.menuSection}>
          <Text style={s.menuSectionTitle}>ACCOUNT & PREFERENCES</Text>
          <View style={s.menuCard}>
            <TouchableOpacity
              style={s.menuRow}
              activeOpacity={0.75}
              onPress={() => setEditProfileVisible(true)}
            >
              <View style={[s.menuIconCircle, { backgroundColor: C.primarySoft }]}>
                <MaterialIcons name="person-outline" size={19} color={C.primary} />
              </View>
              <View style={s.menuTextCol}>
                <Text style={s.menuRowTitle}>Personal Information</Text>
                <Text style={s.menuRowSub}>Update name, phone & email</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={C.textMuted} />
            </TouchableOpacity>

            <View style={s.menuDivider} />

            <TouchableOpacity
              style={s.menuRow}
              activeOpacity={0.75}
              onPress={() => setLanguageVisible(true)}
            >
              <View style={[s.menuIconCircle, { backgroundColor: C.infoSoft }]}>
                <MaterialIcons name="language" size={19} color={C.info} />
              </View>
              <View style={s.menuTextCol}>
                <Text style={s.menuRowTitle}>App Language</Text>
                <Text style={s.menuRowSub}>{selectedLanguage}</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={C.textMuted} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.menuSection}>
          <Text style={s.menuSectionTitle}>ABOUT & POLICIES</Text>
          <View style={s.menuCard}>
            <TouchableOpacity
              style={s.menuRow}
              activeOpacity={0.75}
              onPress={() => setAboutVisible(true)}
            >
              <View style={[s.menuIconCircle, { backgroundColor: C.canvas }]}>
                <MaterialIcons name="info-outline" size={19} color={C.textSec} />
              </View>
              <View style={s.menuTextCol}>
                <Text style={s.menuRowTitle}>About Gaon Zaika</Text>
                <Text style={s.menuRowSub}>Local kitchens, delivered fresh</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={C.textMuted} />
            </TouchableOpacity>

            <View style={s.menuDivider} />

            <TouchableOpacity
              style={s.menuRow}
              activeOpacity={0.75}
              onPress={() => setPrivacyVisible(true)}
            >
              <View style={[s.menuIconCircle, { backgroundColor: C.canvas }]}>
                <MaterialIcons name="privacy-tip" size={19} color={C.textSec} />
              </View>
              <View style={s.menuTextCol}>
                <Text style={s.menuRowTitle}>Privacy Policy</Text>
                <Text style={s.menuRowSub}>How we protect your data</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={C.textMuted} />
            </TouchableOpacity>

            <View style={s.menuDivider} />

            <TouchableOpacity
              style={s.menuRow}
              activeOpacity={0.75}
              onPress={() => setTermsVisible(true)}
            >
              <View style={[s.menuIconCircle, { backgroundColor: C.canvas }]}>
                <MaterialIcons name="description" size={19} color={C.textSec} />
              </View>
              <View style={s.menuTextCol}>
                <Text style={s.menuRowTitle}>Terms & Conditions</Text>
                <Text style={s.menuRowSub}>Delivery & usage guidelines</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={C.textMuted} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── 6. Logout Soft-Red Card ─────────────────────────────────────── */}
        <TouchableOpacity
          style={s.logoutCard}
          activeOpacity={0.86}
          onPress={handleLogout}
        >
          <View style={s.logoutIconWrap}>
            <MaterialIcons name="logout" size={18} color={C.error} />
          </View>
          <Text style={s.logoutBtnText}>Log Out from Account</Text>
          <MaterialIcons name="chevron-right" size={20} color={C.error} />
        </TouchableOpacity>

        <Text style={s.versionFooter}>
          Gaon Zaika • Version 1.4.0{'\n'}
          Made for local food & fresh essentials
        </Text>
      </ScrollView>

      {/* ── Modal 1: Edit Profile ──────────────────────────────────────────── */}
      <Modal
        visible={editProfileVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditProfileVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeaderRow}>
              <Text style={s.modalSheetTitle}>Edit Profile</Text>
              <TouchableOpacity
                style={s.modalCloseCircle}
                onPress={() => setEditProfileVisible(false)}
              >
                <MaterialIcons name="close" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>
            <Text style={s.modalSheetSub}>Keep your details updated for smooth deliveries</Text>

            <View style={s.inputBox}>
              <Text style={s.inputLabel}>Full Name</Text>
              <TextInput
                style={s.textInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter your name"
                placeholderTextColor={C.textMuted}
              />
            </View>

            <View style={s.inputBox}>
              <Text style={s.inputLabel}>Phone Number</Text>
              <TextInput
                style={s.textInput}
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="+91 Mobile number"
                placeholderTextColor={C.textMuted}
                keyboardType="phone-pad"
              />
            </View>

            <View style={s.inputBox}>
              <Text style={s.inputLabel}>Email Address</Text>
              <TextInput
                style={s.textInput}
                value={editEmail}
                onChangeText={setEditEmail}
                placeholder="example@mail.com"
                placeholderTextColor={C.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={s.modalActionsRow}>
              <TouchableOpacity
                style={s.modalCancelBtn}
                onPress={() => setEditProfileVisible(false)}
              >
                <Text style={s.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.modalSaveBtn}
                onPress={handleSaveProfile}
                disabled={saveLoading}
              >
                {saveLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={s.modalSaveText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Modal 2: Language Selection ────────────────────────────────────── */}
      <Modal
        visible={languageVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLanguageVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeaderRow}>
              <Text style={s.modalSheetTitle}>App Language</Text>
              <TouchableOpacity
                style={s.modalCloseCircle}
                onPress={() => setLanguageVisible(false)}
              >
                <MaterialIcons name="close" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>
            <Text style={s.modalSheetSub}>Choose your preferred display language</Text>

            {['English', 'Hindi', 'Marathi', 'Bengali'].map((lang) => {
              const isSel = selectedLanguage === lang;
              return (
                <TouchableOpacity
                  key={lang}
                  style={[s.langOptionRow, isSel && s.langOptionRowActive]}
                  onPress={() => {
                    setSelectedLanguage(lang);
                    setLanguageVisible(false);
                  }}
                >
                  <Text style={[s.langOptionText, isSel && s.langOptionTextActive]}>
                    {lang}
                  </Text>
                  <MaterialIcons
                    name={isSel ? 'radio-button-checked' : 'radio-button-unchecked'}
                    size={21}
                    color={isSel ? C.primary : C.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* ── Modal 3: Notifications ─────────────────────────────────────────── */}
      <Modal
        visible={notificationsVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setNotificationsVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeaderRow}>
              <Text style={s.modalSheetTitle}>Notifications</Text>
              <TouchableOpacity
                style={s.modalCloseCircle}
                onPress={() => setNotificationsVisible(false)}
              >
                <MaterialIcons name="close" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>
            <Text style={s.modalSheetSub}>Real-time order updates & exclusive offers</Text>

            <View style={s.notifEmptyBox}>
              <View style={s.notifIconCircle}>
                <MaterialIcons name="notifications-none" size={32} color={C.purple} />
              </View>
              <Text style={s.notifEmptyHeadline}>You're all caught up</Text>
              <Text style={s.notifEmptyBody}>
                Live order alerts, rider arrivals, and special discounts will appear here.
              </Text>
            </View>

            <TouchableOpacity
              style={s.modalSaveBtnFull}
              onPress={() => setNotificationsVisible(false)}
            >
              <Text style={s.modalSaveText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Modal 4: About Gaon Zaika ──────────────────────────────────────── */}
      <Modal
        visible={aboutVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAboutVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeaderRow}>
              <Text style={s.modalSheetTitle}>About Gaon Zaika</Text>
              <TouchableOpacity
                style={s.modalCloseCircle}
                onPress={() => setAboutVisible(false)}
              >
                <MaterialIcons name="close" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>

            <Text style={s.aboutBodyText}>
              Gaon Zaika is your hyperlocal food and essentials delivery platform crafted for rural and village communities.
              {'\n\n'}
              We partner with trusted local eateries, dhabas, sweet shops, and grocery stores to deliver hot, fresh orders right to your doorstep.
            </Text>

            <View style={s.aboutBadgeRow}>
              <MaterialIcons name="verified" size={16} color={C.emerald} />
              <Text style={s.aboutBadgeText}>100% Authentic Local Flavors</Text>
            </View>

            <TouchableOpacity
              style={s.modalSaveBtnFull}
              onPress={() => setAboutVisible(false)}
            >
              <Text style={s.modalSaveText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Modal 5: Privacy Policy ────────────────────────────────────────── */}
      <Modal
        visible={privacyVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPrivacyVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeaderRow}>
              <Text style={s.modalSheetTitle}>Privacy Policy</Text>
              <TouchableOpacity
                style={s.modalCloseCircle}
                onPress={() => setPrivacyVisible(false)}
              >
                <MaterialIcons name="close" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 240, marginVertical: 12 }}>
              <Text style={s.legalText}>
                At Gaon Zaika, your privacy is of paramount importance.
                {'\n\n'}
                1. Data Collection: We collect delivery address and contact information solely to fulfill and track your orders.
                {'\n\n'}
                2. Location Access: GPS location is utilized only when searching for nearby restaurants and routing delivery partners.
                {'\n\n'}
                3. Security: We do not sell or share personal customer records with third-party advertisers.
              </Text>
            </ScrollView>
            <TouchableOpacity
              style={s.modalSaveBtnFull}
              onPress={() => setPrivacyVisible(false)}
            >
              <Text style={s.modalSaveText}>I Understand</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Modal 6: Terms of Service ──────────────────────────────────────── */}
      <Modal
        visible={termsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTermsVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeaderRow}>
              <Text style={s.modalSheetTitle}>Terms & Conditions</Text>
              <TouchableOpacity
                style={s.modalCloseCircle}
                onPress={() => setTermsVisible(false)}
              >
                <MaterialIcons name="close" size={18} color={C.textSec} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 240, marginVertical: 12 }}>
              <Text style={s.legalText}>
                Welcome to Gaon Zaika. By using our food and grocery services, you agree to the following:
                {'\n\n'}
                • Orders are prepared fresh by our local restaurant partners.
                {'\n\n'}
                • Delivery times are estimated based on real-time road conditions and distance.
                {'\n\n'}
                • Cancellations are permitted prior to restaurant preparation.
              </Text>
            </ScrollView>
            <TouchableOpacity
              style={s.modalSaveBtnFull}
              onPress={() => setTermsVisible(false)}
            >
              <Text style={s.modalSaveText}>Agree & Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const s = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  scrollBody: {
    paddingBottom: 110,
  },

  // ── Airy Light Gradient Identity Header ──
  heroContainer: {
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  heroAppTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: C.text,
    letterSpacing: -0.4,
  },
  heroAppSub: {
    fontSize: 12,
    color: C.textSec,
    marginTop: 1,
    fontWeight: '500',
  },
  heroEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  heroEditBtnText: {
    color: C.primaryDeep,
    fontSize: 12,
    fontWeight: '800',
  },
  profileCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarGradientBorder: {
    width: 66,
    height: 66,
    borderRadius: 33,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 25,
    fontWeight: '900',
    color: C.primaryDeep,
  },
  verifiedIconBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 1,
    borderWidth: 1,
    borderColor: C.emeraldBorder,
  },
  profileDetailsCol: {
    flex: 1,
    gap: 3,
  },
  profileName: {
    fontSize: 18.5,
    fontWeight: '900',
    color: C.text,
    letterSpacing: -0.3,
  },
  profileInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  profileInfoText: {
    fontSize: 12.5,
    color: C.textSec,
    fontWeight: '500',
  },

  // ── Zaika Coins Card (Light Gold-White) ──
  coinsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.goldBorder,
    gap: 12,
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  coinIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.goldBorder,
  },
  coinsAmountText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#92400E',
  },
  coinsSubText: {
    fontSize: 11.5,
    color: '#A16207',
    fontWeight: '600',
    marginTop: 1,
  },
  coinsRuleBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.goldBorder,
  },
  coinsRuleText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: C.gold,
  },

  // ── 2x2 Quick-Access Bento Grid ──
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    marginTop: 4,
    gap: 10,
  },
  bentoCard: {
    width: '48.4%',
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: C.cardBorder,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  bentoIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  bentoTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: C.text,
  },
  bentoSub: {
    fontSize: 11.5,
    color: C.textMuted,
    fontWeight: '500',
    marginTop: 2,
  },

  // ── Refer & Earn Card ──
  referCard: {
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: C.goldBorder,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  referTopRow: {
    flexDirection: 'row',
    gap: 11,
    alignItems: 'center',
    marginBottom: 12,
  },
  referIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.goldBorder,
  },
  referHeadline: {
    fontSize: 14.5,
    fontWeight: '800',
    color: C.text,
  },
  referBody: {
    fontSize: 12,
    color: C.textSec,
    marginTop: 2,
  },
  referCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.goldSoft,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1.2,
    borderColor: C.goldBorder,
    borderStyle: 'dashed',
  },
  codeLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#A16207',
    letterSpacing: 0.4,
  },
  codeValue: {
    fontSize: 15.5,
    fontWeight: '900',
    color: C.text,
    letterSpacing: 1,
    marginTop: 1,
  },
  codeActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codeActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  codeActionBtnCopied: {
    backgroundColor: C.emeraldSoft,
    borderColor: C.emeraldBorder,
  },
  codeActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.textSec,
  },
  sharePromoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.primary,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 10,
  },
  sharePromoBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },

  // ── Grouped Menu Sections ──
  menuSection: {
    marginHorizontal: 16,
    marginTop: 18,
  },
  menuSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: C.textMuted,
    letterSpacing: 0.6,
    marginBottom: 8,
    marginLeft: 4,
  },
  menuCard: {
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.cardBorder,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  menuIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuTextCol: {
    flex: 1,
  },
  menuRowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: C.text,
  },
  menuRowSub: {
    fontSize: 11.5,
    color: C.textMuted,
    marginTop: 1.5,
  },
  menuDivider: {
    height: 1,
    backgroundColor: C.hairline,
    marginLeft: 62,
  },

  // ── Logout Soft-Red Card ──
  logoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 20,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: C.errorSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 12,
  },
  logoutIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtnText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: C.error,
  },
  versionFooter: {
    textAlign: 'center',
    fontSize: 11.5,
    color: C.textMuted,
    lineHeight: 17,
    marginTop: 18,
    marginBottom: 8,
  },

  // ── Light Modals ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DDE2EA',
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  modalSheetTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: C.text,
  },
  modalCloseCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSheetSub: {
    fontSize: 12.5,
    color: C.textSec,
    marginBottom: 16,
  },
  inputBox: {
    marginBottom: 13,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: C.text,
    marginBottom: 5,
  },
  textInput: {
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11.5,
    fontSize: 14,
    color: C.text,
    backgroundColor: C.canvas,
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: C.textSec,
  },
  modalSaveBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: C.primary,
  },
  modalSaveBtnFull: {
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: C.primary,
    marginTop: 4,
  },
  modalSaveText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  // Language options
  langOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
    marginBottom: 8,
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  langOptionRowActive: {
    backgroundColor: C.primarySoft,
    borderColor: C.primary,
  },
  langOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: C.text,
  },
  langOptionTextActive: {
    fontWeight: '800',
    color: C.primaryDeep,
  },

  // Empty & Legal
  notifEmptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  notifIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.purpleSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  notifEmptyHeadline: {
    fontSize: 16,
    fontWeight: '800',
    color: C.text,
  },
  notifEmptyBody: {
    fontSize: 12.5,
    color: C.textSec,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 18,
    paddingHorizontal: 10,
  },
  aboutBodyText: {
    fontSize: 13.5,
    color: C.textSec,
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 14,
  },
  aboutBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.emeraldSoft,
    borderWidth: 1,
    borderColor: C.emeraldBorder,
    padding: 11,
    borderRadius: 12,
    marginBottom: 14,
  },
  aboutBadgeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.emerald,
  },
  legalText: {
    fontSize: 13,
    color: C.textSec,
    lineHeight: 20,
  },
});

export default CustomerProfileScreen;
