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
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setSecureToken } from '../../services/secureStorage';
import apiService from '../../services/apiService';
import { navigateAfterLogin } from '../../utils/navigationUtils';
import { initializeNotificationsAfterLogin } from '../../utils/notificationUtils';
import { theme } from '../../utils/theme';

const DeliveryAuthScreen = ({ navigation }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const isFormValid = isLogin
    ? email.trim().length > 0 && password.length >= 6
    : email.trim().length > 0 &&
      password.length >= 6 &&
      name.trim().length > 0 &&
      phone.trim().length >= 10 &&
      vehicleNumber.trim().length > 0;

  const handleAuth = async () => {
    if (!email || !password) {
      Alert.alert('Required Fields', 'Please fill in both email and password.');
      return;
    }

    if (!isLogin && (!name || !phone || !vehicleNumber)) {
      Alert.alert('Required Fields', 'Please provide your full name, phone, and vehicle number.');
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        const response = await apiService.deliveryLogin({
          email: email.trim().toLowerCase(),
          password,
        });

        if (response.data.success) {
          const { token, deliveryPerson } = response.data.data;

          console.log('Delivery login successful:', deliveryPerson);
          await setSecureToken('deliveryToken', token);
          await AsyncStorage.setItem('deliveryData', JSON.stringify(deliveryPerson));

          Alert.alert('Welcome Hero!', 'Login successful');
          await initializeNotificationsAfterLogin();

          const success = navigateAfterLogin(navigation, 'DeliveryTabs');
          if (!success) {
            console.error('Failed to navigate to DeliveryTabs');
          }
        } else {
          Alert.alert('Login Failed', response.data.message || 'Invalid delivery credentials');
        }
      } else {
        const userData = {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
        };

        console.log('Attempting delivery partner registration:', { ...userData, password: '***' });
        const response = await apiService.deliveryRegister(userData);

        if (response.data.success) {
          navigation.navigate('RegistrationOTP', {
            email: email.trim().toLowerCase(),
            role: 'delivery',
            registrationData: userData,
          });
        } else {
          Alert.alert(
            'Registration Failed',
            response.data.message || 'Unable to register as delivery partner'
          );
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

  const toggleAuthMode = (targetLogin) => {
    if (loading) return;
    const next = typeof targetLogin === 'boolean' ? targetLogin : !isLogin;
    if (next === isLogin) return;
    setIsLogin(next);
    setEmail('');
    setPassword('');
    setName('');
    setPhone('');
    setVehicleNumber('');
  };

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('RoleSelection');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#E6F7ED" />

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
          {/* Soft Emerald Rider Hero Section */}
          <LinearGradient colors={theme.gradients.riderHeader} style={styles.heroSection}>
            <TouchableOpacity
              onPress={handleGoBack}
              style={styles.backButton}
              activeOpacity={0.8}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <MaterialIcons name="arrow-back" size={22} color="#0F172A" />
            </TouchableOpacity>

            <View style={styles.logoSquircle}>
              <Image
                source={require('../../assets/icon.png')}
                style={styles.logoImage}
                contentFit="cover"
                transition={180}
                cachePolicy="memory-disk"
              />
            </View>

            <View style={styles.partnerPill}>
              <MaterialIcons name="two-wheeler" size={14} color={theme.colors.riderPrimaryDark} />
              <Text style={styles.partnerPillText}>DELIVERY PARTNER</Text>
            </View>

            <Text style={styles.heroHeading}>
              Deliver happiness,{'\n'}earn on your schedule
            </Text>
            <Text style={styles.heroSubheading}>
              Fast pickups, transparent payouts & flexible hours across Gaon Zaika
            </Text>
          </LinearGradient>

          {/* Crisp White Form Card */}
          <View style={styles.cardWrap}>
            <View style={styles.formCard}>
              {/* Segmented Mode Switcher */}
              <View style={styles.modeSwitcher}>
                <TouchableOpacity
                  style={[styles.modeTab, isLogin && styles.modeTabActive]}
                  onPress={() => toggleAuthMode(true)}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.modeTabText, isLogin && styles.modeTabTextActive]}>
                    Rider Login
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeTab, !isLogin && styles.modeTabActive]}
                  onPress={() => toggleAuthMode(false)}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.modeTabText, !isLogin && styles.modeTabTextActive]}>
                    Join Fleet
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.formTitle}>
                {isLogin ? 'Start your shift' : 'Register as a rider'}
              </Text>
              <Text style={styles.formSubtitle}>
                {isLogin
                  ? 'Enter your rider credentials to receive live orders'
                  : 'Create your Gaon Zaika delivery partner account'}
              </Text>

              {/* Form Fields */}
              <View style={styles.formFieldsContainer}>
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
                      color={focusedField === 'name' ? theme.colors.riderPrimary : '#6B7280'}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.fullWidthInput}
                      placeholder="Full Name"
                      placeholderTextColor="#9CA3AF"
                      value={name}
                      onChangeText={setName}
                      autoCapitalize="words"
                      editable={!loading}
                      onFocus={() => setFocusedField('name')}
                      onBlur={() => setFocusedField(null)}
                    />
                  </View>
                )}

                <View
                  style={[
                    styles.inputBox,
                    focusedField === 'email' && styles.inputBoxFocused,
                  ]}
                >
                  <MaterialIcons
                    name="mail-outline"
                    size={20}
                    color={focusedField === 'email' ? theme.colors.riderPrimary : '#6B7280'}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.fullWidthInput}
                    placeholder="Rider Email Address"
                    placeholderTextColor="#9CA3AF"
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
                      styles.inputBox,
                      focusedField === 'phone' && styles.inputBoxFocused,
                    ]}
                  >
                    <MaterialIcons
                      name="phone"
                      size={20}
                      color={focusedField === 'phone' ? theme.colors.riderPrimary : '#6B7280'}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.fullWidthInput}
                      placeholder="Mobile Number (10 digits)"
                      placeholderTextColor="#9CA3AF"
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
                      styles.inputBox,
                      focusedField === 'vehicle' && styles.inputBoxFocused,
                    ]}
                  >
                    <MaterialIcons
                      name="two-wheeler"
                      size={20}
                      color={focusedField === 'vehicle' ? theme.colors.riderPrimary : '#6B7280'}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.fullWidthInput}
                      placeholder="Vehicle Number (e.g. UP 70 AB 1234)"
                      placeholderTextColor="#9CA3AF"
                      value={vehicleNumber}
                      onChangeText={setVehicleNumber}
                      autoCapitalize="characters"
                      editable={!loading}
                      onFocus={() => setFocusedField('vehicle')}
                      onBlur={() => setFocusedField(null)}
                    />
                  </View>
                )}

                <View
                  style={[
                    styles.inputBox,
                    focusedField === 'password' && styles.inputBoxFocused,
                  ]}
                >
                  <MaterialIcons
                    name="lock-outline"
                    size={20}
                    color={focusedField === 'password' ? theme.colors.riderPrimary : '#6B7280'}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.fullWidthInput}
                    placeholder="Password (min. 6 characters)"
                    placeholderTextColor="#9CA3AF"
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
                  >
                    <MaterialIcons
                      name={showPassword ? 'visibility' : 'visibility-off'}
                      size={20}
                      color="#6B7280"
                    />
                  </TouchableOpacity>
                </View>

                {isLogin && (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('ForgotPassword', { role: 'delivery' })}
                    style={styles.forgotBtn}
                  >
                    <Text style={styles.forgotBtnText}>Forgot Password?</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Vibrant Emerald CTA */}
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
                      {isLogin ? 'START DELIVERING' : 'JOIN AS RIDER'}
                    </Text>
                    <MaterialIcons name="arrow-forward" size={18} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>

              {/* Fleet Perks Row */}
              <View style={styles.perksRow}>
                <View style={styles.perkItem}>
                  <MaterialIcons name="electric-bolt" size={14} color={theme.colors.riderPrimary} />
                  <Text style={styles.perkText}>Instant Payouts</Text>
                </View>
                <View style={styles.perkDot} />
                <View style={styles.perkItem}>
                  <MaterialIcons name="schedule" size={14} color={theme.colors.riderPrimary} />
                  <Text style={styles.perkText}>Flexible Hours</Text>
                </View>
                <View style={styles.perkDot} />
                <View style={styles.perkItem}>
                  <MaterialIcons name="shield" size={14} color={theme.colors.riderPrimary} />
                  <Text style={styles.perkText}>Rider Safety</Text>
                </View>
              </View>
            </View>

            {/* Disclaimer */}
            <View style={styles.disclaimerContainer}>
              <Text style={styles.disclaimerText}>
                By signing in, you agree to Gaon Zaika's{' '}
                <Text style={styles.disclaimerLink}>Delivery Partner Agreement</Text> and{' '}
                <Text style={styles.disclaimerLink}>Code of Conduct</Text>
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
    backgroundColor: theme.colors.riderCanvas,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  heroSection: {
    paddingTop: 14,
    paddingBottom: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    top: 14,
    left: 16,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6EAEF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  logoSquircle: {
    width: 72,
    height: 72,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#C9F0DA',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  partnerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFBF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 5,
    marginBottom: 10,
  },
  partnerPillText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: theme.colors.riderPrimaryDark,
    letterSpacing: 0.8,
  },
  heroHeading: {
    fontSize: 25,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  heroSubheading: {
    fontSize: 13,
    fontWeight: '500',
    color: '#4B5563',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
    paddingHorizontal: 16,
  },
  cardWrap: {
    paddingHorizontal: 16,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  modeSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#F1F3F6',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  modeTabText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  modeTabTextActive: {
    color: theme.colors.riderPrimaryDark,
    fontWeight: '900',
  },
  formTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 18,
    fontWeight: '500',
    marginBottom: 18,
  },
  formFieldsContainer: {
    gap: 12,
    marginBottom: 20,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1.5,
    borderColor: '#E6EAEF',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  inputBoxFocused: {
    borderColor: theme.colors.riderPrimary,
    backgroundColor: '#FFFFFF',
  },
  inputIcon: {
    marginRight: 10,
  },
  fullWidthInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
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
    fontWeight: '800',
    color: theme.colors.riderPrimary,
  },
  continueButton: {
    height: 54,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  continueButtonDisabled: {
    backgroundColor: '#A7F3D0',
  },
  continueButtonActive: {
    backgroundColor: theme.colors.riderPrimary,
    shadowColor: '#0C831F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  continueButtonText: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.7,
  },
  perksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    flexWrap: 'wrap',
    gap: 8,
  },
  perkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  perkText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  perkDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#CBD5E1',
  },
  disclaimerContainer: {
    marginTop: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  disclaimerText: {
    fontSize: 11.5,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
  },
  disclaimerLink: {
    color: theme.colors.riderPrimaryDark,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});

export default DeliveryAuthScreen;
