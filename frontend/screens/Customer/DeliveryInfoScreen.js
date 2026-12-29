import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../../utils/theme';

const ADDRESS_TYPES = [
  { key: 'Home', icon: 'home' },
  { key: 'Work', icon: 'work' },
  { key: 'Other', icon: 'place' },
];

const STEPS = ['Cart', 'Address', 'Place'];

const DeliveryInfoScreen = ({ route, navigation }) => {
  const { restaurant, cart } = route.params || {};
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [deliveryInfo, setDeliveryInfo] = useState({
    name: '',
    phone: '',
    houseNumber: '',
    areaOrVillage: '',
    additionalInstructions: '',
    addressType: 'Home',
  });

  useEffect(() => {
    loadSavedDeliveryInfo();
  }, []);

  const loadSavedDeliveryInfo = async () => {
    try {
      let populated = {};
      const savedInfo = await AsyncStorage.getItem('lastDeliveryInfo');
      if (savedInfo) {
        populated = { ...populated, ...JSON.parse(savedInfo) };
      }

      // Check customerData for name and phone fallback
      const cd = await AsyncStorage.getItem('customerData');
      if (cd) {
        const parsedCd = JSON.parse(cd);
        if (!populated.name && parsedCd.name) populated.name = parsedCd.name;
        if (!populated.phone && parsedCd.phone) populated.phone = parsedCd.phone;
      }

      // Check customer delivery location from home screen
      const savedLoc = await AsyncStorage.getItem('customerDeliveryLocation');
      if (savedLoc) {
        const parsedLoc = JSON.parse(savedLoc);
        if (!populated.areaOrVillage) {
          populated.areaOrVillage = parsedLoc.locality || parsedLoc.address?.split(',')[0] || '';
        }
      }

      setDeliveryInfo(prev => ({ ...prev, ...populated }));
    } catch (error) {
      console.error('Error loading saved delivery info:', error);
    }
  };

  const billSummary = useMemo(() => {
    const itemsList = Array.isArray(cart)
      ? cart
      : cart && typeof cart === 'object'
      ? Object.values(cart)
      : [];
    const count = itemsList.reduce((sum, item) => sum + Number(item?.quantity || 1), 0);
    const subtotal = itemsList.reduce(
      (sum, item) => sum + Number(item?.price || 0) * Number(item?.quantity || 1),
      0
    );
    return { count, subtotal };
  }, [cart]);

  const validateForm = () => {
    if (!deliveryInfo.name.trim()) {
      Alert.alert('Missing Information', 'Please enter your name.');
      return false;
    }
    if (!deliveryInfo.phone.trim()) {
      Alert.alert('Missing Information', 'Please enter your phone number.');
      return false;
    }
    if (deliveryInfo.phone.length < 10) {
      Alert.alert('Invalid Phone', 'Please enter a valid phone number.');
      return false;
    }
    if (!deliveryInfo.houseNumber.trim()) {
      Alert.alert('Missing Information', 'Please enter your house number/building name.');
      return false;
    }
    if (!deliveryInfo.areaOrVillage.trim()) {
      Alert.alert('Missing Information', 'Please enter your area or village name.');
      return false;
    }
    return true;
  };

  const handleContinue = async () => {
    if (!validateForm()) return;
    setLoading(true);
    try {
      await AsyncStorage.setItem('lastDeliveryInfo', JSON.stringify(deliveryInfo));
      navigation.navigate('Cart', { restaurant, cart, deliveryInfo });
    } catch (error) {
      console.error('Error saving delivery info:', error);
      Alert.alert('Error', 'Failed to save delivery information.');
    } finally {
      setLoading(false);
    }
  };

  const updateDeliveryInfo = (field, value) =>
    setDeliveryInfo(prev => ({ ...prev, [field]: value }));

  const inputIconColor = (field) =>
    focusedField === field ? theme.colors.primary : theme.colors.textTertiary;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Crisp white header with step progress pill */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.8}
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Delivery Address</Text>
          {restaurant?.name ? (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {restaurant.name}
            </Text>
          ) : null}
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* Step progress strip */}
      <View style={styles.progressBarWrap}>
        <View style={styles.progressPill}>
          {STEPS.map((step, idx) => {
            const isActive = idx === 1;
            const isDone = idx === 0;
            return (
              <React.Fragment key={step}>
                <View style={[styles.stepItem, isActive && styles.stepItemActive]}>
                  {isDone ? (
                    <MaterialIcons name="check-circle" size={14} color={theme.colors.martPrimary} />
                  ) : (
                    <View style={[styles.stepDot, isActive && styles.stepDotActive]} />
                  )}
                  <Text
                    style={[
                      styles.stepText,
                      isDone && styles.stepTextDone,
                      isActive && styles.stepTextActive,
                    ]}
                  >
                    {step}
                  </Text>
                </View>
                {idx < STEPS.length - 1 && (
                  <MaterialIcons name="chevron-right" size={14} color={theme.colors.textTertiary} />
                )}
              </React.Fragment>
            );
          })}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Intro strip */}
          <View style={styles.banner}>
            <View style={styles.bannerIcon}>
              <MaterialIcons name="my-location" size={20} color={theme.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>Pinpoint your doorstep</Text>
              <Text style={styles.bannerSubtitle}>
                Clear details help your delivery partner reach you faster
              </Text>
            </View>
          </View>

          {/* Save address as pills */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Save address as</Text>
            <View style={styles.typeRow}>
              {ADDRESS_TYPES.map(({ key, icon }) => {
                const active = deliveryInfo.addressType === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.typeChip, active && styles.typeChipActive]}
                    onPress={() => updateDeliveryInfo('addressType', key)}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons
                      name={icon}
                      size={17}
                      color={active ? theme.colors.primary : theme.colors.textSecondary}
                    />
                    <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                      {key}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Contact details */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Contact Details</Text>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Full Name *</Text>
              <View
                style={[
                  styles.inputWrap,
                  focusedField === 'name' && styles.inputWrapFocused,
                ]}
              >
                <MaterialIcons name="person-outline" size={20} color={inputIconColor('name')} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter your full name"
                  placeholderTextColor={theme.colors.textTertiary}
                  value={deliveryInfo.name}
                  onChangeText={(text) => updateDeliveryInfo('name', text)}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>

            <View style={[styles.inputGroup, { marginBottom: 0 }]}>
              <Text style={styles.label}>Phone Number *</Text>
              <View
                style={[
                  styles.inputWrap,
                  focusedField === 'phone' && styles.inputWrapFocused,
                ]}
              >
                <MaterialIcons name="phone" size={20} color={inputIconColor('phone')} />
                <TextInput
                  style={styles.input}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={theme.colors.textTertiary}
                  value={deliveryInfo.phone}
                  onChangeText={(text) => updateDeliveryInfo('phone', text)}
                  keyboardType="phone-pad"
                  onFocus={() => setFocusedField('phone')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>
          </View>

          {/* Address details */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Delivery Address</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>House Number / Building *</Text>
              <View
                style={[
                  styles.inputWrap,
                  focusedField === 'houseNumber' && styles.inputWrapFocused,
                ]}
              >
                <MaterialIcons name="house" size={20} color={inputIconColor('houseNumber')} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g., House No. 45, Ram Niwas"
                  placeholderTextColor={theme.colors.textTertiary}
                  value={deliveryInfo.houseNumber}
                  onChangeText={(text) => updateDeliveryInfo('houseNumber', text)}
                  onFocus={() => setFocusedField('houseNumber')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Area / Village *</Text>
              <View
                style={[
                  styles.inputWrap,
                  focusedField === 'areaOrVillage' && styles.inputWrapFocused,
                ]}
              >
                <MaterialIcons name="location-on" size={20} color={inputIconColor('areaOrVillage')} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g., Main Road Area"
                  placeholderTextColor={theme.colors.textTertiary}
                  value={deliveryInfo.areaOrVillage}
                  onChangeText={(text) => updateDeliveryInfo('areaOrVillage', text)}
                  onFocus={() => setFocusedField('areaOrVillage')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>

            <View style={[styles.inputGroup, { marginBottom: 0 }]}>
              <Text style={styles.label}>Directions / Landmarks (Optional)</Text>
              <View
                style={[
                  styles.inputWrap,
                  { alignItems: 'flex-start' },
                  focusedField === 'instructions' && styles.inputWrapFocused,
                ]}
              >
                <MaterialIcons
                  name="edit-note"
                  size={20}
                  color={inputIconColor('instructions')}
                  style={{ marginTop: 13 }}
                />
                <TextInput
                  style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
                  placeholder="e.g., Near temple, behind school"
                  placeholderTextColor={theme.colors.textTertiary}
                  value={deliveryInfo.additionalInstructions}
                  onChangeText={(text) => updateDeliveryInfo('additionalInstructions', text)}
                  multiline
                  onFocus={() => setFocusedField('instructions')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>
          </View>

          {/* Payment Method selection card (preserves COD checkout flow) */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Payment Method</Text>

            <View style={styles.paymentOptionActive}>
              <View style={styles.paymentIconTile}>
                <MaterialIcons name="payments" size={20} color={theme.colors.martPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.paymentTitle}>Cash on Delivery</Text>
                <Text style={styles.paymentSubtitle}>Pay cash when your order arrives</Text>
              </View>
              <View style={styles.selectedBadge}>
                <MaterialIcons name="check-circle" size={20} color={theme.colors.martPrimary} />
              </View>
            </View>

            <View style={styles.paymentOptionDisabled}>
              <View style={[styles.paymentIconTile, { backgroundColor: theme.colors.canvas }]}>
                <MaterialIcons name="account-balance-wallet" size={20} color={theme.colors.textTertiary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.paymentTitle, { color: theme.colors.textSecondary }]}>
                  UPI / Online Payment
                </Text>
                <Text style={styles.paymentSubtitle}>GPay, PhonePe, Paytm</Text>
              </View>
              <View style={styles.soonChip}>
                <Text style={styles.soonChipText}>Soon</Text>
              </View>
            </View>
          </View>

          {/* Transparent Mini Bill Card */}
          {billSummary.count > 0 && (
            <View style={styles.card}>
              <View style={styles.billHeaderRow}>
                <Text style={[styles.cardTitle, { marginBottom: 0 }]}>Quick Bill Preview</Text>
                <View style={styles.itemCountPill}>
                  <Text style={styles.itemCountPillText}>
                    {billSummary.count} {billSummary.count === 1 ? 'item' : 'items'}
                  </Text>
                </View>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Item Subtotal</Text>
                <Text style={styles.billValue}>₹{billSummary.subtotal}</Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Delivery Fee & Coupons</Text>
                <Text style={styles.billHint}>Calculated in Cart</Text>
              </View>
            </View>
          )}

          {/* Friendly tips card */}
          <View style={styles.tipsCard}>
            <View style={styles.tipsHeader}>
              <MaterialIcons name="lightbulb-outline" size={18} color={theme.colors.gold} />
              <Text style={styles.tipsTitle}>Quick Delivery Tips</Text>
            </View>
            <View style={styles.tipItem}>
              <MaterialIcons name="check-circle" size={14} color={theme.colors.martPrimary} />
              <Text style={styles.tipText}>Mention a nearby landmark for smooth drop-off</Text>
            </View>
            <View style={[styles.tipItem, { marginBottom: 0 }]}>
              <MaterialIcons name="check-circle" size={14} color={theme.colors.martPrimary} />
              <Text style={styles.tipText}>Keep your phone reachable for the delivery partner</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Sticky Bottom CTA Bar */}
      <View style={styles.bottomBar}>
        {billSummary.subtotal > 0 ? (
          <View style={styles.bottomSummary}>
            <Text style={styles.bottomSubtotalLabel}>Item Total</Text>
            <Text style={styles.bottomSubtotalValue}>₹{billSummary.subtotal}</Text>
          </View>
        ) : null}
        <TouchableOpacity
          style={[
            styles.continueBtn,
            billSummary.subtotal > 0 && { flex: 1 },
            loading && styles.disabledBtn,
          ]}
          onPress={handleContinue}
          disabled={loading}
          activeOpacity={0.9}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.continueText}>Continue to Cart</Text>
              <MaterialIcons name="arrow-forward" size={19} color="#FFFFFF" />
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.canvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 1,
  },

  progressBarWrap: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingBottom: 12,
    paddingTop: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
    alignItems: 'center',
  },
  progressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.canvas,
    borderRadius: theme.borderRadius.round,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.round,
  },
  stepItemActive: {
    backgroundColor: theme.colors.primaryLight,
  },
  stepDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.textTertiary,
  },
  stepDotActive: {
    backgroundColor: theme.colors.primary,
  },
  stepText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textTertiary,
  },
  stepTextDone: {
    color: theme.colors.martPrimary,
  },
  stepTextActive: {
    color: theme.colors.primaryDark,
    fontWeight: '800',
  },

  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
  },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.colors.primaryLight,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFE0C7',
    padding: 14,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.text,
  },
  bannerSubtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 16,
    ...theme.shadow.sm,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 14,
  },

  typeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  typeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
    borderWidth: 1.5,
    borderColor: '#ECEEF2',
  },
  typeChipActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  typeChipText: {
    color: theme.colors.textSecondary,
    fontWeight: '700',
    fontSize: 13.5,
  },
  typeChipTextActive: {
    color: theme.colors.primaryDark,
    fontWeight: '800',
  },

  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 7,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#E8EBEF',
  },
  inputWrapFocused: {
    borderColor: theme.colors.primary,
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    color: theme.colors.text,
    paddingVertical: 12,
    fontWeight: '600',
  },

  paymentOptionActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#BBE8CA',
    backgroundColor: theme.colors.martPrimaryLight,
    marginBottom: 10,
  },
  paymentOptionDisabled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    backgroundColor: '#FAFAFB',
  },
  paymentIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  paymentTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.text,
  },
  paymentSubtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  selectedBadge: {
    padding: 2,
  },
  soonChip: {
    backgroundColor: '#F1F3F6',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.round,
  },
  soonChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textTertiary,
  },

  billHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  itemCountPill: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.round,
  },
  itemCountPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  billLabel: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  billValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.text,
  },
  billHint: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.martPrimary,
  },

  tipsCard: {
    backgroundColor: theme.colors.warningLight,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 10,
  },
  tipsTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: theme.colors.text,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 7,
  },
  tipText: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    flex: 1,
    fontWeight: '500',
  },

  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF0F4',
  },
  bottomSummary: {
    paddingRight: 4,
  },
  bottomSubtotalLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textTertiary,
  },
  bottomSubtotalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.3,
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.primary,
    paddingVertical: 15,
    paddingHorizontal: 22,
    borderRadius: 14,
    width: '100%',
    shadowColor: '#FC8019',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  disabledBtn: {
    backgroundColor: theme.colors.textTertiary,
  },
  continueText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
});

export default DeliveryInfoScreen;
