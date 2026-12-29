import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import apiService from '../../services/apiService';
import { theme } from '../../utils/theme';

const ResetPasswordScreen = ({ route, navigation }) => {
  const { email, role } = route.params || {};
  const [otp, setOTP] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(null);

  const handleResetPassword = async () => {
    if (!email || !otp.trim() || !newPassword.trim()) {
      Alert.alert('Error', 'Please fill all fields.');
      return;
    }
    setLoading(true);
    try {
      await apiService.resetPassword(email, role || 'vendor', otp, newPassword);
      Alert.alert('Success', 'Password reset successful. Please login with your new password.');
      navigation.navigate('VendorAuth');
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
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
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <LinearGradient colors={theme.gradients.partnerHeader} style={styles.headerArea}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backBtn}
              activeOpacity={0.75}
            >
              <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
            </TouchableOpacity>
            <View style={styles.iconCircle}>
              <MaterialIcons name="verified-user" size={34} color={theme.colors.partnerReady} />
            </View>
            <Text style={styles.title}>Reset Password</Text>
            <Text style={styles.subtitle}>
              Enter the OTP sent to {email || 'your email'} and choose a new secure password.
            </Text>
          </LinearGradient>

          <View style={styles.card}>
            <Text style={styles.label}>Verification OTP</Text>
            <View style={[styles.inputWrap, focused === 'otp' && styles.inputWrapFocused]}>
              <MaterialIcons
                name="pin"
                size={20}
                color={focused === 'otp' ? theme.colors.partnerPrimaryDark : theme.colors.textTertiary}
              />
              <TextInput
                style={[styles.input, { letterSpacing: 3, fontVariant: ['tabular-nums'] }]}
                placeholder="Enter OTP"
                placeholderTextColor={theme.colors.textTertiary}
                value={otp}
                onChangeText={setOTP}
                keyboardType="numeric"
                editable={!loading}
                onFocus={() => setFocused('otp')}
                onBlur={() => setFocused(null)}
              />
            </View>

            <Text style={styles.label}>New Password</Text>
            <View style={[styles.inputWrap, focused === 'password' && styles.inputWrapFocused]}>
              <MaterialIcons
                name="lock-outline"
                size={20}
                color={focused === 'password' ? theme.colors.partnerPrimaryDark : theme.colors.textTertiary}
              />
              <TextInput
                style={styles.input}
                placeholder="Enter new password"
                placeholderTextColor={theme.colors.textTertiary}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showPassword}
                editable={!loading}
                onFocus={() => setFocused('password')}
                onBlur={() => setFocused(null)}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <MaterialIcons
                  name={showPassword ? 'visibility' : 'visibility-off'}
                  size={20}
                  color={theme.colors.textTertiary}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.button,
                (!otp.trim() || !newPassword.trim() || loading) && styles.buttonDisabled,
              ]}
              onPress={handleResetPassword}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <MaterialIcons name="check-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.buttonText}>Reset Password</Text>
                </>
              )}
            </TouchableOpacity>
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
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 32,
  },
  headerArea: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    alignItems: 'center',
  },
  backBtn: {
    alignSelf: 'flex-start',
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: theme.colors.partnerReadyLight,
    borderWidth: 1,
    borderColor: '#C6F0D6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  card: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 20,
    ...theme.shadow.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 18,
  },
  inputWrapFocused: {
    borderColor: theme.colors.partnerPrimary,
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.text,
    padding: 0,
  },
  button: {
    height: 52,
    borderRadius: 14,
    backgroundColor: theme.colors.partnerPrimary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    shadowColor: theme.colors.partnerPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  buttonDisabled: {
    backgroundColor: '#FDBA8C',
    elevation: 0,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15.5,
  },
});

export default ResetPasswordScreen;
