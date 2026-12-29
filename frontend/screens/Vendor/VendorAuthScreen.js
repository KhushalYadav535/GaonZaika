import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setSecureToken } from '../../services/secureStorage';
import apiService from '../../services/apiService';
import { navigateAfterLogin } from '../../utils/navigationUtils';
import { initializeNotificationsAfterLogin } from '../../utils/notificationUtils';
import { theme } from '../../utils/theme';

const VendorAuthScreen = ({ navigation }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [restaurantAddress, setRestaurantAddress] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const isFormValid = isLogin
    ? email.trim().length > 0 && password.length >= 6
    : email.trim().length > 0 &&
      password.length >= 6 &&
      name.trim().length > 0 &&
      phone.trim().length >= 10 &&
      restaurantName.trim().length > 0;

  const handleAuth = async () => {
    if (!email || !password) {
      Alert.alert('Required Fields', 'Please fill in both email and password.');
      return;
    }

    if (!isLogin && (!name || !phone || !restaurantName)) {
      Alert.alert('Required Fields', 'Please provide restaurant name, your name, and phone number.');
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        const response = await apiService.vendorLogin({
          email: email.trim().toLowerCase(),
          password,
        });

        if (response.data.success) {
          const vendorData = response.data.data;

          await setSecureToken('vendorToken', vendorData.token);
          await AsyncStorage.setItem(
            'vendorData',
            JSON.stringify({
              id: vendorData.vendor.id,
              name: vendorData.vendor.name,
              email: vendorData.vendor.email,
              phone: vendorData.vendor.phone,
              restaurant: vendorData.vendor.restaurant,
            })
          );

          Alert.alert('Welcome Partner!', 'Login successful');
          await initializeNotificationsAfterLogin();

          const success = navigateAfterLogin(navigation, 'VendorTabs');
          if (!success) {
            console.error('Failed to navigate to VendorTabs');
          }
        } else {
          Alert.alert('Login Failed', response.data.message || 'Invalid vendor credentials');
        }
      } else {
        const userData = {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
          restaurantName: restaurantName.trim(),
          restaurantAddress: restaurantAddress.trim(),
        };

        const response = await apiService.vendorRegister(userData);

        if (response.data.success) {
          navigation.navigate('RegistrationOTP', {
            email: email.trim().toLowerCase(),
            role: 'vendor',
            registrationData: userData,
          });
        } else {
          Alert.alert('Registration Failed', response.data.message || 'Unable to register restaurant');
        }
      }
    } catch (error) {
      console.error('Auth error:', error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Authentication error. Please check your credentials and try again.';
      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const toggleAuthMode = () => {
    if (loading) return;
    setIsLogin(!isLogin);
    setEmail('');
    setPassword('');
    setName('');
    setPhone('');
    setRestaurantName('');
    setRestaurantAddress('');
  };

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('RoleSelection');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />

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
          {/* Warm Saffron Light Partner Hero */}
          <LinearGradient colors={['#FFF2E5', '#FFF9F4', '#F6F7F9']} style={styles.heroSection}>
            <View style={styles.topRow}>
              <TouchableOpacity
                onPress={handleGoBack}
                style={styles.backButton}
                activeOpacity={0.75}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
              </TouchableOpacity>

              <View style={styles.partnerPill}>
                <MaterialIcons name="storefront" size={14} color={theme.colors.partnerPrimaryDark} />
                <Text style={styles.partnerPillText}>RESTAURANT PARTNER</Text>
              </View>
            </View>

            <View style={styles.logoSquircle}>
              <Image
                source={require('../../assets/icon.png')}
                style={styles.logoImage}
                contentFit="cover"
                transition={180}
                cachePolicy="memory-disk"
              />
            </View>

            <Text style={styles.heroHeading}>
              Run your kitchen{'\n'}smarter with Gaon Zaika
            </Text>
            <Text style={styles.heroSub}>
              Accept live orders, update menu stock in one tap, and track daily payouts.
            </Text>
          </LinearGradient>

          {/* Elevated White Form Card */}
          <View style={styles.formCard}>
            {/* Segmented Mode Switch */}
            <View style={styles.modeSwitch}>
              <TouchableOpacity
                style={[styles.modeTab, isLogin && styles.modeTabActive]}
                onPress={() => !isLogin && toggleAuthMode()}
                activeOpacity={0.85}
              >
                <Text style={[styles.modeTabText, isLogin && styles.modeTabTextActive]}>
                  Partner Login
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeTab, !isLogin && styles.modeTabActive]}
                onPress={() => isLogin && toggleAuthMode()}
                activeOpacity={0.85}
              >
                <Text style={[styles.modeTabText, !isLogin && styles.modeTabTextActive]}>
                  Register Kitchen
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.formTitle}>
              {isLogin ? 'Sign in to your dashboard' : 'List your restaurant'}
            </Text>
            <Text style={styles.formSubtitle}>
              {isLogin
                ? 'Use your registered partner email and password'
                : 'Reach thousands of local food lovers in minutes'}
            </Text>

            <View style={styles.formFieldsContainer}>
              {!isLogin && (
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'name' && styles.inputRowFocused,
                  ]}
                >
                  <MaterialIcons
                    name="person-outline"
                    size={20}
                    color={focusedField === 'name' ? theme.colors.partnerPrimaryDark : theme.colors.textTertiary}
                  />
                  <TextInput
                    style={styles.fullWidthInput}
                    placeholder="Owner Full Name"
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

              {!isLogin && (
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'restaurantName' && styles.inputRowFocused,
                  ]}
                >
                  <MaterialIcons
                    name="storefront"
                    size={20}
                    color={
                      focusedField === 'restaurantName'
                        ? theme.colors.partnerPrimaryDark
                        : theme.colors.textTertiary
                    }
                  />
                  <TextInput
                    style={styles.fullWidthInput}
                    placeholder="Restaurant / Kitchen Name"
                    placeholderTextColor={theme.colors.textTertiary}
                    value={restaurantName}
                    onChangeText={setRestaurantName}
                    autoCapitalize="words"
                    editable={!loading}
                    onFocus={() => setFocusedField('restaurantName')}
                    onBlur={() => setFocusedField(null)}
                  />
                </View>
              )}

              <View
                style={[
                  styles.inputRow,
                  focusedField === 'email' && styles.inputRowFocused,
                ]}
              >
                <MaterialIcons
                  name="mail-outline"
                  size={20}
                  color={focusedField === 'email' ? theme.colors.partnerPrimaryDark : theme.colors.textTertiary}
                />
                <TextInput
                  style={styles.fullWidthInput}
                  placeholder="Partner Email Address"
                  placeholderTextColor={theme.colors.textTertiary}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  editable={!loading}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>

              {!isLogin && (
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'phone' && styles.inputRowFocused,
                  ]}
                >
                  <MaterialIcons
                    name="phone"
                    size={20}
                    color={focusedField === 'phone' ? theme.colors.partnerPrimaryDark : theme.colors.textTertiary}
                  />
                  <TextInput
                    style={styles.fullWidthInput}
                    placeholder="Contact Number (10 digits)"
                    placeholderTextColor={theme.colors.textTertiary}
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    maxLength={10}
                    editable={!loading}
                    onFocus={() => setFocusedField('phone')}
                    onBlur={() => setFocusedField(null)}
                  />
                </View>
              )}

              {!isLogin && (
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'address' && styles.inputRowFocused,
                  ]}
                >
                  <MaterialIcons
                    name="location-on"
                    size={20}
                    color={focusedField === 'address' ? theme.colors.partnerPrimaryDark : theme.colors.textTertiary}
                  />
                  <TextInput
                    style={styles.fullWidthInput}
                    placeholder="Kitchen Address / Village Area"
                    placeholderTextColor={theme.colors.textTertiary}
                    value={restaurantAddress}
                    onChangeText={setRestaurantAddress}
                    editable={!loading}
                    onFocus={() => setFocusedField('address')}
                    onBlur={() => setFocusedField(null)}
                  />
                </View>
              )}

              <View
                style={[
                  styles.inputRow,
                  focusedField === 'password' && styles.inputRowFocused,
                ]}
              >
                <MaterialIcons
                  name="lock-outline"
                  size={20}
                  color={focusedField === 'password' ? theme.colors.partnerPrimaryDark : theme.colors.textTertiary}
                />
                <TextInput
                  style={styles.fullWidthInput}
                  placeholder="Password (min. 6 characters)"
                  placeholderTextColor={theme.colors.textTertiary}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  editable={!loading}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons
                    name={showPassword ? 'visibility' : 'visibility-off'}
                    size={20}
                    color={theme.colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>

              {isLogin && (
                <TouchableOpacity
                  onPress={() => navigation.navigate('ForgotPassword', { role: 'vendor' })}
                  style={styles.forgotBtn}
                >
                  <Text style={styles.forgotBtnText}>Forgot Password?</Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.continueButton,
                isFormValid ? styles.continueButtonActive : styles.continueButtonDisabled,
              ]}
              onPress={handleAuth}
              disabled={loading || !isFormValid}
              activeOpacity={0.88}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.continueButtonText}>
                    {isLogin ? 'ACCESS DASHBOARD' : 'REGISTER KITCHEN'}
                  </Text>
                  <MaterialIcons name="arrow-forward" size={18} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>

            <View style={styles.perksRow}>
              <View style={styles.perkItem}>
                <View style={styles.perkIcon}>
                  <MaterialIcons name="insights" size={13} color={theme.colors.partnerReady} />
                </View>
                <Text style={styles.perkText}>Live Orders</Text>
              </View>
              <View style={styles.perkItem}>
                <View style={styles.perkIcon}>
                  <MaterialIcons name="payments" size={13} color={theme.colors.partnerPrimaryDark} />
                </View>
                <Text style={styles.perkText}>Fast Payouts</Text>
              </View>
              <View style={styles.perkItem}>
                <View style={styles.perkIcon}>
                  <MaterialIcons name="support-agent" size={13} color={theme.colors.partnerInfo} />
                </View>
                <Text style={styles.perkText}>Partner Help</Text>
              </View>
            </View>

            <Text style={styles.disclaimerText}>
              By continuing, you agree to Gaon Zaika's{' '}
              <Text style={styles.disclaimerLink}>Partner Agreement</Text> and{' '}
              <Text style={styles.disclaimerLink}>Privacy Policy</Text>.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.partnerCanvas,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  heroSection: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 22,
    alignItems: 'center',
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  partnerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FFD9B8',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  partnerPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
    letterSpacing: 0.5,
  },
  logoSquircle: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FFE0C2',
    overflow: 'hidden',
    marginBottom: 14,
    ...theme.shadow.sm,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  heroHeading: {
    fontSize: 25,
    fontWeight: '900',
    color: theme.colors.text,
    textAlign: 'center',
    lineHeight: 31,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  heroSub: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 12,
  },
  formCard: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 20,
    ...theme.shadow.sm,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: theme.colors.partnerCanvas,
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    ...theme.shadow.sm,
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  modeTabTextActive: {
    color: theme.colors.partnerPrimaryDark,
    fontWeight: '800',
  },
  formTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    marginBottom: 18,
  },
  formFieldsContainer: {
    gap: 12,
    marginBottom: 20,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  inputRowFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: theme.colors.partnerPrimary,
  },
  fullWidthInput: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.text,
    padding: 0,
  },
  eyeButton: {
    padding: 4,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginTop: 2,
  },
  forgotBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.partnerPrimaryDark,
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
    backgroundColor: '#FDBA8C',
  },
  continueButtonActive: {
    backgroundColor: theme.colors.partnerPrimary,
    shadowColor: theme.colors.partnerPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  continueButtonText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  perksRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F3F6',
  },
  perkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  perkIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: theme.colors.partnerCanvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  perkText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  disclaimerText: {
    marginTop: 16,
    fontSize: 11.5,
    color: theme.colors.textTertiary,
    textAlign: 'center',
    lineHeight: 17,
  },
  disclaimerLink: {
    color: theme.colors.partnerPrimaryDark,
    fontWeight: '700',
  },
});

export default VendorAuthScreen;
