import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  StatusBar,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setSecureToken } from '../../services/secureStorage';
import apiService from '../../services/apiService';
import { navigateAfterLogin } from '../../utils/navigationUtils';
import { initializeNotificationsAfterLogin } from '../../utils/notificationUtils';
import { MotiView } from 'moti';
import { theme } from '../../utils/theme';

const CustomerAuthScreen = ({ navigation, route }) => {
  const initialModeIsRegister =
    route?.params?.mode === 'register' || route?.params?.isRegister === true;
  const [isLogin, setIsLogin] = useState(!initialModeIsRegister);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [focusedField, setFocusedField] = useState(null);
  const otpInputRefs = useRef([]);

  // Resend timer countdown
  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  const rawPhoneDigits = phone.replace(/^\+91/, '').replace(/\D/g, '');
  const isPhoneValid = rawPhoneDigits.length === 10;
  const isFormValid = isLogin
    ? isPhoneValid
    : isPhoneValid && name.trim().length > 0;

  const formatPhoneNumber = (text) => {
    let cleaned = text.replace(/\D/g, '');
    if (cleaned.startsWith('91')) {
      return '+' + cleaned;
    }
    if (cleaned.startsWith('0')) {
      cleaned = cleaned.substring(1);
    }
    if (!text.startsWith('+')) {
      return '+91' + cleaned;
    }
    return text;
  };

  const handleSendOTP = async (channel = 'sms') => {
    if (typeof channel !== 'string') channel = 'sms';
    if (!isPhoneValid) {
      Alert.alert('Phone Required', 'Please enter a valid 10-digit mobile number');
      return;
    }

    if (!isLogin && !name.trim()) {
      Alert.alert('Name Required', 'Please enter your name to proceed');
      return;
    }

    setLoading(true);

    try {
      let response;
      const formattedPhone = formatPhoneNumber(phone);

      if (isLogin) {
        console.log(`Sending login OTP via ${channel} to:`, formattedPhone);
        response = await apiService.sendCustomerLoginOTP(formattedPhone, channel);
      } else {
        console.log(`Sending registration OTP via ${channel} to:`, formattedPhone);
        response = await apiService.sendCustomerRegistrationOTP(
          name.trim(),
          formattedPhone,
          referralCode.trim(),
          channel
        );
      }

      console.log('OTP send response:', response.data);

      if (response.data && response.data.success) {
        setOtpSent(true);
        setResendTimer(60);
        Alert.alert(
          'OTP Sent',
          `Verification code has been sent to ${formattedPhone}`
        );
      } else {
        Alert.alert('Notice', response.data?.message || 'Failed to send OTP. Please try again.');
      }
    } catch (error) {
      console.error('Send OTP error:', error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Failed to send OTP. Please try again.';
      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (value, index) => {
    if (value.length > 1) {
      const pastedOtp = value.slice(0, 6).split('');
      const newOtp = [...otp];
      pastedOtp.forEach((digit, i) => {
        if (index + i < 6) {
          newOtp[index + i] = digit;
        }
      });
      setOtp(newOtp);

      const lastFilledIndex = Math.min(index + pastedOtp.length - 1, 5);
      if (otpInputRefs.current[lastFilledIndex]) {
        otpInputRefs.current[lastFilledIndex].focus();
      }
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    if (value && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOTP = async () => {
    const otpString = otp.join('');

    if (otpString.length !== 6) {
      Alert.alert('Incomplete OTP', 'Please enter all 6 digits of the OTP');
      return;
    }

    setLoading(true);

    try {
      const formattedPhone = formatPhoneNumber(phone);
      let response;

      if (isLogin) {
        console.log('Verifying login OTP for:', formattedPhone);
        response = await apiService.verifyCustomerLoginOTP(formattedPhone, otpString);
      } else {
        console.log('Verifying registration OTP for:', formattedPhone);
        response = await apiService.verifyCustomerRegistrationOTP(formattedPhone, otpString);
      }

      console.log('OTP verify response:', response.data);

      if (response.data && response.data.success) {
        const customerData = {
          id: response.data.data.customer.id,
          name: response.data.data.customer.name,
          email: response.data.data.customer.email,
          phone: response.data.data.customer.phone,
          token: response.data.data.token,
        };

        await AsyncStorage.setItem('customerData', JSON.stringify(customerData));
        await setSecureToken('customerToken', response.data.data.token);

        console.log('Customer data stored:', customerData);
        Alert.alert('Welcome!', isLogin ? 'Login successful' : 'Account created successfully!');

        await initializeNotificationsAfterLogin();
        navigateAfterLogin(navigation, 'CustomerTabs');
      } else {
        Alert.alert('Invalid Code', response.data?.message || 'Incorrect OTP code entered');
        setOtp(['', '', '', '', '', '']);
        otpInputRefs.current[0]?.focus();
      }
    } catch (error) {
      console.error('Verify OTP error:', error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Invalid OTP. Please try again.';
      Alert.alert('Verification Error', errorMessage);
      setOtp(['', '', '', '', '', '']);
      otpInputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async (channel = 'sms') => {
    if (resendTimer > 0) return;
    setOtpSent(false);
    setOtp(['', '', '', '', '', '']);
    await handleSendOTP(channel);
  };

  const switchAuthMode = (loginMode) => {
    if (loading || isLogin === loginMode) return;
    setIsLogin(loginMode);
    setName('');
    setPhone('');
    setReferralCode('');
    setOtp(['', '', '', '', '', '']);
    setOtpSent(false);
    setResendTimer(0);
  };

  const handleGoBack = () => {
    if (otpSent) {
      setOtpSent(false);
      setOtp(['', '', '', '', '', '']);
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('RoleSelection');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF1E3" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Soft Warm Saffron Gradient Hero */}
          <LinearGradient
            colors={['#FFF1E3', '#FFF8F0', '#FFFFFF']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.heroSection}
          >
            <View style={styles.topNavRow}>
              <TouchableOpacity
                onPress={handleGoBack}
                style={styles.backButton}
                activeOpacity={0.8}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
              </TouchableOpacity>
            </View>

            <MotiView
              from={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', damping: 14 }}
              style={styles.brandBlock}
            >
              <View style={styles.logoTile}>
                <Image
                  source={require('../../assets/icon.png')}
                  style={styles.logoImage}
                  contentFit="contain"
                  transition={180}
                  cachePolicy="memory-disk"
                />
              </View>

              <Text style={styles.heroHeading}>
                Delicious food & fresh groceries at your doorstep
              </Text>

              <View style={styles.trustRow}>
                <View style={styles.trustPill}>
                  <MaterialIcons name="restaurant" size={13} color={theme.colors.primary} />
                  <Text style={styles.trustText}>Hot Meals</Text>
                </View>
                <View style={[styles.trustPill, styles.trustPillGreen]}>
                  <MaterialIcons name="eco" size={13} color={theme.colors.martPrimary} />
                  <Text style={[styles.trustText, { color: theme.colors.martPrimary }]}>
                    Gaon Mart
                  </Text>
                </View>
                <View style={styles.trustPill}>
                  <MaterialIcons name="bolt" size={13} color={theme.colors.primary} />
                  <Text style={styles.trustText}>Fast Delivery</Text>
                </View>
              </View>
            </MotiView>
          </LinearGradient>

          {/* Clean Light Auth Form Card */}
          <View style={styles.formSection}>
            <View style={styles.formCard}>
              {/* Segmented Login / Sign Up Pill Toggle */}
              {!otpSent ? (
                <View style={styles.segmentTrack}>
                  <TouchableOpacity
                    style={[styles.segmentBtn, isLogin && styles.segmentBtnActive]}
                    onPress={() => switchAuthMode(true)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.segmentText, isLogin && styles.segmentTextActive]}>
                      Login
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segmentBtn, !isLogin && styles.segmentBtnActive]}
                    onPress={() => switchAuthMode(false)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.segmentText, !isLogin && styles.segmentTextActive]}>
                      Sign Up
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.otpHeaderRow}>
                  <View style={styles.otpIconBadge}>
                    <MaterialIcons name="mark-email-read" size={20} color={theme.colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.otpTitle}>Verify OTP</Text>
                    <Text style={styles.otpSubtitle}>Code sent to {phone}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.editPhonePill}
                    onPress={() => {
                      setOtpSent(false);
                      setOtp(['', '', '', '', '', '']);
                      setResendTimer(0);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.editPhoneBtn}>Edit</Text>
                  </TouchableOpacity>
                </View>
              )}

              {!otpSent ? (
                <View style={styles.formFieldsContainer}>
                  <Text style={styles.formHelperHeading}>
                    {isLogin
                      ? 'Enter your mobile number to get an OTP'
                      : 'Create your Gaon Zaika account in seconds'}
                  </Text>

                  {/* Registration: Name Field */}
                  {!isLogin && (
                    <View
                      style={[
                        styles.inputBox,
                        focusedField === 'name' && styles.inputBoxFocused,
                      ]}
                    >
                      <MaterialIcons
                        name="person-outline"
                        size={20}
                        color={focusedField === 'name' ? theme.colors.primary : theme.colors.textTertiary}
                      />
                      <TextInput
                        style={styles.textInput}
                        placeholder="Full Name"
                        placeholderTextColor={theme.colors.textTertiary}
                        value={name}
                        onChangeText={setName}
                        autoCapitalize="words"
                        editable={!loading}
                        onFocus={() => setFocusedField('name')}
                        onBlur={() => setFocusedField(null)}
                      />
                    </View>
                  )}

                  {/* Mobile Number Field */}
                  <View
                    style={[
                      styles.inputBox,
                      focusedField === 'phone' && styles.inputBoxFocused,
                    ]}
                  >
                    <View style={styles.countryPickerBox}>
                      <Text style={styles.flagEmoji}>🇮🇳</Text>
                      <Text style={styles.countryCodeText}>+91</Text>
                    </View>
                    <View style={styles.verticalInputDivider} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="10-digit Mobile Number"
                      placeholderTextColor={theme.colors.textTertiary}
                      value={phone.startsWith('+91') ? phone.substring(3) : phone}
                      onChangeText={(text) => {
                        const cleaned = text.replace(/^\+91/, '').replace(/\D/g, '');
                        setPhone('+91' + cleaned);
                      }}
                      keyboardType="phone-pad"
                      maxLength={10}
                      editable={!loading}
                      onFocus={() => setFocusedField('phone')}
                      onBlur={() => setFocusedField(null)}
                    />
                    {isPhoneValid && (
                      <MaterialIcons name="check-circle" size={18} color={theme.colors.martPrimary} />
                    )}
                  </View>

                  {/* Registration: Referral Code Field (Optional) */}
                  {!isLogin && (
                    <View
                      style={[
                        styles.inputBox,
                        focusedField === 'referral' && styles.inputBoxFocused,
                      ]}
                    >
                      <MaterialIcons
                        name="card-giftcard"
                        size={20}
                        color={
                          focusedField === 'referral'
                            ? theme.colors.primary
                            : theme.colors.textTertiary
                        }
                      />
                      <TextInput
                        style={styles.textInput}
                        placeholder="Referral Code (Optional)"
                        placeholderTextColor={theme.colors.textTertiary}
                        value={referralCode}
                        onChangeText={setReferralCode}
                        autoCapitalize="characters"
                        editable={!loading}
                        onFocus={() => setFocusedField('referral')}
                        onBlur={() => setFocusedField(null)}
                      />
                    </View>
                  )}
                </View>
              ) : (
                /* OTP Verification View */
                <View style={styles.otpContainer}>
                  <View style={styles.otpBoxesRow}>
                    {otp.map((digit, index) => (
                      <TextInput
                        key={index}
                        ref={(ref) => (otpInputRefs.current[index] = ref)}
                        style={[
                          styles.otpBox,
                          digit ? styles.otpBoxFilled : null,
                        ]}
                        value={digit}
                        onChangeText={(value) => handleOtpChange(value, index)}
                        onKeyPress={(e) => handleOtpKeyPress(e, index)}
                        keyboardType="number-pad"
                        maxLength={1}
                        selectTextOnFocus
                        editable={!loading}
                      />
                    ))}
                  </View>

                  {/* Resend Actions */}
                  {resendTimer === 0 ? (
                    <View style={styles.resendButtonsRow}>
                      <TouchableOpacity
                        onPress={() => handleResendOTP('sms')}
                        disabled={loading}
                        style={styles.resendSmsBtn}
                      >
                        <Text style={styles.resendOrangeText}>Resend SMS</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => handleResendOTP('whatsapp')}
                        disabled={loading}
                        style={styles.whatsappBtn}
                      >
                        <MaterialIcons name="chat" size={14} color="#FFFFFF" />
                        <Text style={styles.whatsappBtnText}>Get on WhatsApp</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <Text style={styles.resendTimerText}>
                      Resend code in <Text style={{ fontWeight: '800', color: theme.colors.text }}>{resendTimer}s</Text>
                    </Text>
                  )}
                </View>
              )}

              {/* Primary CTA Button */}
              <TouchableOpacity
                style={[
                  styles.continueButton,
                  otpSent || isFormValid
                    ? styles.continueButtonActive
                    : styles.continueButtonDisabled,
                ]}
                onPress={() => (otpSent ? handleVerifyOTP() : handleSendOTP('sms'))}
                disabled={loading || (!otpSent && !isFormValid)}
                activeOpacity={0.88}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.continueButtonText}>
                      {otpSent ? 'Verify & Continue' : isLogin ? 'Send OTP' : 'Create Account'}
                    </Text>
                    <MaterialIcons name="arrow-forward" size={18} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Terms Disclaimer */}
            <View style={styles.disclaimerContainer}>
              <Text style={styles.disclaimerText}>
                By continuing, I accept the{' '}
                <Text style={styles.disclaimerLink}>Privacy Policy</Text>,{' '}
                <Text style={styles.disclaimerLink}>Gaon Zaika Terms</Text> and{' '}
                <Text style={styles.disclaimerLink}>Gaon Mart Terms</Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF1E3',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
  },

  heroSection: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#F3DFCC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandBlock: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  logoTile: {
    width: 92,
    height: 92,
    borderRadius: 26,
    backgroundColor: '#FFFDF7',
    borderWidth: 1.5,
    borderColor: '#F5DFC8',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 18,
    padding: 6,
    shadowColor: '#FC8019',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 4,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  heroHeading: {
    fontSize: 24,
    fontWeight: '900',
    color: theme.colors.text,
    textAlign: 'center',
    lineHeight: 31,
    letterSpacing: -0.5,
    maxWidth: 320,
  },
  trustRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#FCE0C6',
    borderRadius: theme.borderRadius.round,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  trustPillGreen: {
    backgroundColor: theme.colors.martPrimaryLight,
    borderColor: '#C8EED4',
  },
  trustText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },

  formSection: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 28,
    justifyContent: 'space-between',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 20,
    ...theme.shadow.sm,
  },

  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: theme.colors.canvas,
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  segmentTextActive: {
    color: theme.colors.primaryDark,
    fontWeight: '800',
  },

  otpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  otpIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  otpTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: theme.colors.text,
  },
  otpSubtitle: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  editPhonePill: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.round,
  },
  editPhoneBtn: {
    fontSize: 12.5,
    color: theme.colors.primaryDark,
    fontWeight: '800',
  },

  formFieldsContainer: {
    gap: 14,
    marginBottom: 22,
  },
  formHelperHeading: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    fontWeight: '600',
    marginBottom: 2,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E8EBEF',
    paddingHorizontal: 14,
    height: 52,
  },
  inputBoxFocused: {
    borderColor: theme.colors.primary,
    backgroundColor: '#FFFFFF',
  },
  countryPickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  flagEmoji: {
    fontSize: 18,
  },
  countryCodeText: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
  },
  verticalInputDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#DDE1E7',
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.text,
    padding: 0,
  },

  otpContainer: {
    marginBottom: 22,
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 16,
  },
  otpBox: {
    flex: 1,
    height: 52,
    borderWidth: 1.5,
    borderColor: '#E8EBEF',
    borderRadius: 12,
    fontSize: 21,
    textAlign: 'center',
    color: theme.colors.text,
    fontWeight: '800',
    backgroundColor: '#F8F9FA',
  },
  otpBoxFilled: {
    borderColor: theme.colors.primary,
    backgroundColor: '#FFFBF7',
  },
  resendButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  resendSmsBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  resendOrangeText: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#25D366',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: theme.borderRadius.round,
  },
  whatsappBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  resendTimerText: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },

  continueButton: {
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  continueButtonDisabled: {
    backgroundColor: '#FDCBB0',
  },
  continueButtonActive: {
    backgroundColor: theme.colors.primary,
    shadowColor: '#FC8019',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 3,
  },
  continueButtonText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },

  disclaimerContainer: {
    marginTop: 20,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  disclaimerText: {
    fontSize: 11.5,
    color: theme.colors.textTertiary,
    textAlign: 'center',
    lineHeight: 18,
  },
  disclaimerLink: {
    color: theme.colors.textSecondary,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});

export default CustomerAuthScreen;
