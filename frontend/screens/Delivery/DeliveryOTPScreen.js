import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  StatusBar,
  Linking,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { apiService } from '../../services/apiService';
import { theme } from '../../utils/theme';

const DeliveryOTPScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { orderId, orderDetails } = route.params;

  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [generatingOTP, setGeneratingOTP] = useState(false);
  const [resendingOTP, setResendingOTP] = useState(false);
  const [otpExpiresAt, setOtpExpiresAt] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [slideAnim] = useState(new Animated.Value(24));
  const [isInputFocused, setIsInputFocused] = useState(false);
  const otpInputRef = useRef(null);

  // Animation on mount
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Timer for OTP expiration
  useEffect(() => {
    let interval;
    if (otpExpiresAt && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [otpExpiresAt, timeLeft]);

  // Generate OTP when screen loads
  useEffect(() => {
    generateOTP();
  }, []);

  const generateOTP = async () => {
    setGeneratingOTP(true);
    try {
      const response = await apiService.generateDeliveryOTP(orderId);

      if (response.data.success) {
        Alert.alert(
          'OTP Sent Successfully',
          "OTP has been sent to the customer's email address.",
          [{ text: 'OK' }]
        );

        // Set expiration time (10 minutes from now)
        const expiresAt = new Date();
        expiresAt.setMinutes(expiresAt.getMinutes() + 10);
        setOtpExpiresAt(expiresAt);
        setTimeLeft(600); // 10 minutes in seconds
      }
    } catch (error) {
      console.error('Error generating OTP:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || 'Failed to generate OTP. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setGeneratingOTP(false);
    }
  };

  const resendOTP = async () => {
    setResendingOTP(true);
    try {
      const response = await apiService.resendDeliveryOTP(orderId);

      if (response.data.success) {
        Alert.alert(
          'OTP Resent Successfully',
          "New OTP has been sent to the customer's email address.",
          [{ text: 'OK' }]
        );

        // Reset timer
        const expiresAt = new Date();
        expiresAt.setMinutes(expiresAt.getMinutes() + 10);
        setOtpExpiresAt(expiresAt);
        setTimeLeft(600);
      }
    } catch (error) {
      console.error('Error resending OTP:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || 'Failed to resend OTP. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setResendingOTP(false);
    }
  };

  const verifyOTP = async () => {
    if (!otp || otp.length !== 4) {
      Alert.alert('Invalid OTP', 'Please enter a valid 4-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const response = await apiService.verifyDeliveryOTP(orderId, otp);

      if (response.data.success) {
        setSuccessModalVisible(true);
      }
    } catch (error) {
      console.error('Error verifying OTP:', error);
      Alert.alert(
        'Verification Failed',
        error.response?.data?.message || 'Failed to verify OTP. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCallCustomer = () => {
    const phone = orderDetails?.customerInfo?.phone;
    if (phone) {
      Linking.openURL(`tel:${phone}`);
    } else {
      Alert.alert('Unavailable', 'Customer phone number is not available.');
    }
  };

  const handleOtpChange = (val) => {
    const cleaned = val.replace(/[^0-9]/g, '').slice(0, 4);
    setOtp(cleaned);
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getTimerTheme = () => {
    if (timeLeft > 300) {
      return { bg: '#ECFBF4', border: '#86EFAC', color: theme.colors.riderPrimaryDark };
    }
    if (timeLeft > 60) {
      return { bg: '#FFFBEB', border: '#FCD34D', color: '#B45309' };
    }
    return { bg: '#FEF2F2', border: '#FECACA', color: '#DC2626' };
  };

  const timerTheme = getTimerTheme();
  const isResendBlocked = resendingOTP || timeLeft > 300;
  const digits = [0, 1, 2, 3];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#E6F7ED" />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Soft Emerald Top Header */}
          <LinearGradient colors={theme.gradients.riderHeader} style={styles.headerGradient}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButton}
              activeOpacity={0.8}
            >
              <MaterialIcons name="arrow-back" size={22} color="#0F172A" />
            </TouchableOpacity>

            <Animated.View
              style={[
                styles.heroCenter,
                { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
              ]}
            >
              <View style={styles.iconContainer}>
                <MaterialIcons name="verified-user" size={40} color={theme.colors.riderPrimary} />
              </View>
              <Text style={styles.title}>Secure Handover</Text>
              <Text style={styles.subtitle}>
                Verify the 4-digit OTP from the customer to complete delivery
              </Text>
            </Animated.View>
          </LinearGradient>

          <View style={styles.bodyPadding}>
            {/* Order Summary Card */}
            <Animated.View
              style={[
                styles.orderCard,
                { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
              ]}
            >
              <View style={styles.orderTopRow}>
                <View style={styles.cardHeaderLeft}>
                  <MaterialIcons name="receipt-long" size={20} color={theme.colors.riderPrimary} />
                  <Text style={styles.cardEyebrow}>ORDER SUMMARY</Text>
                </View>

                {orderDetails?.customerInfo?.phone ? (
                  <TouchableOpacity
                    style={styles.callCustomerPill}
                    onPress={handleCallCustomer}
                    activeOpacity={0.85}
                  >
                    <MaterialIcons name="call" size={14} color="#2563EB" />
                    <Text style={styles.callCustomerText}>Call Customer</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={styles.orderDetails}>
                <View style={styles.orderRow}>
                  <Text style={styles.orderLabel}>Order ID</Text>
                  <Text style={styles.orderValue}>
                    #{orderDetails?.orderId || orderId}
                  </Text>
                </View>

                {orderDetails ? (
                  <>
                    <View style={styles.orderDivider} />
                    <View style={styles.orderRow}>
                      <Text style={styles.orderLabel}>Customer</Text>
                      <Text style={styles.orderValue}>
                        {orderDetails.customerInfo?.name || 'N/A'}
                      </Text>
                    </View>
                    <View style={styles.orderDivider} />
                    <View style={styles.orderRow}>
                      <Text style={styles.orderLabel}>Order Amount</Text>
                      <Text style={[styles.orderValue, { color: theme.colors.riderPrimaryDark }]}>
                        ₹{orderDetails.totalAmount}
                      </Text>
                    </View>
                  </>
                ) : null}
              </View>
            </Animated.View>

            {/* 4-Digit OTP Boxes Card */}
            <Animated.View
              style={[
                styles.otpCard,
                { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
              ]}
            >
              <View style={styles.cardHeaderLeft}>
                <MaterialIcons name="pin" size={20} color="#0F172A" />
                <Text style={styles.otpTitle}>Enter 4-Digit Handover OTP</Text>
              </View>

              <Text style={styles.otpDescription}>
                Ask the recipient for the verification PIN sent to their email inbox.
              </Text>

              {/* Tappable Digit Boxes backed by single TextInput */}
              <Pressable
                style={styles.digitBoxesRow}
                onPress={() => otpInputRef.current?.focus()}
              >
                {digits.map((idx) => {
                  const char = otp[idx] || '';
                  const isActiveBox =
                    isInputFocused && (idx === otp.length || (idx === 3 && otp.length === 4));
                  const isFilled = char.length > 0;
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.digitBox,
                        isFilled && styles.digitBoxFilled,
                        isActiveBox && styles.digitBoxActive,
                      ]}
                    >
                      <Text style={styles.digitText}>{char}</Text>
                    </View>
                  );
                })}
                <TextInput
                  ref={otpInputRef}
                  style={styles.hiddenOtpInput}
                  value={otp}
                  onChangeText={handleOtpChange}
                  keyboardType="number-pad"
                  maxLength={4}
                  autoFocus
                  caretHidden
                  onFocus={() => setIsInputFocused(true)}
                  onBlur={() => setIsInputFocused(false)}
                />
              </Pressable>

              {/* Timer Pill */}
              {timeLeft > 0 && (
                <View
                  style={[
                    styles.timerContainer,
                    { backgroundColor: timerTheme.bg, borderColor: timerTheme.border },
                  ]}
                >
                  <MaterialIcons name="timer" size={18} color={timerTheme.color} />
                  <Text style={[styles.timerText, { color: timerTheme.color }]}>
                    Code expires in {formatTime(timeLeft)}
                  </Text>
                </View>
              )}

              {timeLeft === 0 && otpExpiresAt && (
                <View style={styles.expiredContainer}>
                  <MaterialIcons name="error-outline" size={18} color="#DC2626" />
                  <Text style={styles.expiredText}>OTP expired — please resend or generate new</Text>
                </View>
              )}

              {/* Primary Verify CTA */}
              <TouchableOpacity
                style={[styles.verifyButton, (!otp || otp.length !== 4) && styles.disabledButton]}
                onPress={verifyOTP}
                disabled={loading || !otp || otp.length !== 4}
                activeOpacity={0.88}
              >
                <LinearGradient
                  colors={theme.gradients.riderOnline}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.buttonGradient}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <MaterialIcons name="check-circle" size={22} color="#FFFFFF" />
                      <Text style={styles.verifyButtonText}>Verify & Complete Delivery</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Secondary Pills: Resend & Generate New */}
              <View style={styles.secondaryRow}>
                <TouchableOpacity
                  style={[styles.resendPill, isResendBlocked && styles.pillDisabled]}
                  onPress={resendOTP}
                  disabled={isResendBlocked}
                  activeOpacity={0.85}
                >
                  {resendingOTP ? (
                    <ActivityIndicator color={theme.colors.riderPrimary} size="small" />
                  ) : (
                    <>
                      <MaterialIcons
                        name="refresh"
                        size={17}
                        color={isResendBlocked ? '#6B7280' : theme.colors.riderPrimaryDark}
                      />
                      <Text
                        style={[
                          styles.resendPillText,
                          { color: isResendBlocked ? '#6B7280' : theme.colors.riderPrimaryDark },
                        ]}
                      >
                        {timeLeft > 300 ? `Wait ${formatTime(timeLeft - 300)}` : 'Resend OTP'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.generatePill, generatingOTP && styles.pillDisabled]}
                  onPress={generateOTP}
                  disabled={generatingOTP}
                  activeOpacity={0.85}
                >
                  {generatingOTP ? (
                    <ActivityIndicator color="#4B5563" size="small" />
                  ) : (
                    <>
                      <MaterialIcons name="fiber-new" size={18} color="#4B5563" />
                      <Text style={styles.generatePillText}>New OTP</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </Animated.View>

            {/* Procedure Steps */}
            <View style={styles.instructionsCard}>
              <Text style={styles.cardEyebrow}>HANDOVER STEPS</Text>
              <View style={styles.instructionsList}>
                <View style={styles.instructionItem}>
                  <View style={styles.instructionNumber}>
                    <Text style={styles.numberText}>1</Text>
                  </View>
                  <Text style={styles.instructionText}>
                    Confirm the customer name and hand over the order bag safely.
                  </Text>
                </View>

                <View style={styles.instructionItem}>
                  <View style={styles.instructionNumber}>
                    <Text style={styles.numberText}>2</Text>
                  </View>
                  <Text style={styles.instructionText}>
                    Ask the recipient for the 4-digit OTP received on their email.
                  </Text>
                </View>

                <View style={styles.instructionItem}>
                  <View style={styles.instructionNumber}>
                    <Text style={styles.numberText}>3</Text>
                  </View>
                  <Text style={styles.instructionText}>
                    Enter the PIN above to complete the trip and credit your earnings.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Celebratory Light Success Modal */}
      <Modal
        visible={successModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.successCard}>
            <View style={styles.successIconOuter}>
              <View style={styles.successIconInner}>
                <MaterialIcons name="check" size={44} color="#FFFFFF" />
              </View>
            </View>
            <Text style={styles.successTitle}>Delivery Completed!</Text>
            <Text style={styles.successSubtitle}>
              OTP verified successfully. Order #{orderDetails?.orderId || orderId} has been marked
              as delivered.
            </Text>

            {orderDetails?.totalAmount ? (
              <View style={styles.successAmountPill}>
                <Text style={styles.successAmountLabel}>Order Value</Text>
                <Text style={styles.successAmountValue}>₹{orderDetails.totalAmount}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.successPrimaryBtn}
              activeOpacity={0.88}
              onPress={() => {
                setSuccessModalVisible(false);
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'DeliveryTabs' }],
                });
              }}
            >
              <Text style={styles.successPrimaryText}>Go to Home & Orders</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.successSecondaryBtn}
              activeOpacity={0.85}
              onPress={() => {
                setSuccessModalVisible(false);
                navigation.navigate('DeliveryOrders', { refresh: true });
              }}
            >
              <Text style={styles.successSecondaryText}>Go Back to Orders</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.riderCanvas,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingBottom: 32,
  },
  headerGradient: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },
  backButton: {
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
  heroCenter: {
    alignItems: 'center',
    marginTop: 8,
  },
  iconContainer: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#C9F0DA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 20,
  },
  bodyPadding: {
    paddingHorizontal: 16,
    gap: 14,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  orderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.8,
  },
  callCustomerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 5,
  },
  callCustomerText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563EB',
  },
  orderDetails: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  orderDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 6,
  },
  orderLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  orderValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  otpCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  otpTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  otpDescription: {
    fontSize: 13,
    fontWeight: '500',
    color: '#4B5563',
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 19,
  },
  digitBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 18,
    position: 'relative',
  },
  digitBox: {
    flex: 1,
    height: 68,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#DCE2EA',
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  digitBoxFilled: {
    backgroundColor: '#FFFFFF',
    borderColor: theme.colors.riderPrimary,
  },
  digitBoxActive: {
    borderColor: theme.colors.riderPrimary,
    backgroundColor: theme.colors.riderPrimaryLight,
  },
  digitText: {
    fontSize: 30,
    fontWeight: '900',
    color: '#0F172A',
  },
  hiddenOtpInput: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    opacity: 0,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 18,
    gap: 6,
  },
  timerText: {
    fontSize: 13,
    fontWeight: '800',
  },
  expiredContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginBottom: 18,
    gap: 6,
  },
  expiredText: {
    fontSize: 12.5,
    color: '#DC2626',
    fontWeight: '800',
  },
  verifyButton: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 12,
  },
  buttonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  verifyButtonText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  disabledButton: {
    opacity: 0.45,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  resendPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#C9F0DA',
    borderRadius: 12,
    paddingVertical: 12,
    gap: 6,
  },
  resendPillText: {
    fontSize: 13,
    fontWeight: '800',
  },
  generatePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F3F6',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 12,
    gap: 6,
  },
  generatePillText: {
    color: '#4B5563',
    fontSize: 13,
    fontWeight: '800',
  },
  pillDisabled: {
    opacity: 0.55,
  },
  instructionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6EAEF',
  },
  instructionsList: {
    gap: 12,
    marginTop: 12,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  instructionNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#C9F0DA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  numberText: {
    color: theme.colors.riderPrimaryDark,
    fontSize: 12.5,
    fontWeight: '900',
  },
  instructionText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#4B5563',
    flex: 1,
    lineHeight: 19,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  successCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6EAEF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 10,
  },
  successIconOuter: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successIconInner: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: theme.colors.riderPrimary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  successAmountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 18,
  },
  successAmountLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.riderPrimaryDark,
  },
  successAmountValue: {
    fontSize: 18,
    fontWeight: '900',
    color: theme.colors.riderPrimaryDark,
  },
  successPrimaryBtn: {
    width: '100%',
    backgroundColor: theme.colors.riderPrimary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  successPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  successSecondaryBtn: {
    width: '100%',
    backgroundColor: '#F1F3F6',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  successSecondaryText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
  },
});

export default DeliveryOTPScreen;
