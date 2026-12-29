import React, { useState, useEffect, useRef } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Provider as PaperProvider } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { usePushNotifications } from './hooks/usePushNotifications';
import apiService from './services/apiService';
import { getSecureToken, clearAllAuthTokens } from './services/secureStorage';

// ─── AdMob: Safe import — works in EAS/Dev Build, silently skips in Expo Go ──
let mobileAds = null;
let AppOpenAd = null;
let AdEventType = null;

try {
  const adsModule = require('react-native-google-mobile-ads');
  mobileAds = adsModule.default;
  AppOpenAd = adsModule.AppOpenAd;
  AdEventType = adsModule.AdEventType;
} catch (e) {
  if (__DEV__) {
    console.log('[AdMob] Native module not available — ads disabled for this session.');
  }
}

const ADS_AVAILABLE = Boolean(mobileAds && AppOpenAd);

// Import screens
import SplashScreen from './screens/SplashScreen';
import RoleSelectionScreen from './screens/RoleSelectionScreen';

// Import navigators
import CustomerNavigator from './navigation/CustomerNavigator';
import VendorNavigator from './navigation/VendorNavigator';
import DeliveryNavigator from './navigation/DeliveryNavigator';

// Import global components
import NetworkStatus from './components/NetworkStatus';
import ErrorBoundary from './components/ErrorBoundary';
import { ToastProvider } from './components/ToastProvider';

const Stack = createStackNavigator();
const navigationRef = createNavigationContainerRef();

// AdMob Ad Unit ID - Production ID
const APP_OPEN_AD_UNIT_ID = 'ca-app-pub-9405038825734273/8584334110';
const AD_COOLDOWN_MS = 2 * 60 * 60 * 1000; // Max 1 App Open Ad every 2 hours
const LAST_AD_STORAGE_KEY = '@gaonzaika_last_app_open_ad';

// Never interrupt users with an ad during checkout, auth, OTP, or active orders
const AD_BLOCKED_ROUTES = new Set([
  'Cart',
  'DeliveryInfo',
  'OrderConfirmation',
  'Orders',
  'DeliveryOTP',
  'OrderDetail',
  'VendorOrders',
  'CustomerAuth',
  'VendorAuth',
  'DeliveryAuth',
  'RegistrationOTP',
  'ForgotPassword',
  'ResetPassword',
  'EmailVerification',
]);

// ─── Smart App Open Ad Manager ─────────────────────────────────────────────
class AppOpenAdManager {
  appOpenAd = null;
  isLoaded = false;
  isShowing = false;
  loadTime = 0;

  isAdExpired() {
    return Date.now() - this.loadTime > 4 * 60 * 60 * 1000;
  }

  async canShowNow() {
    if (!ADS_AVAILABLE || this.isShowing) return false;
    const currentRoute = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : null;
    if (currentRoute && AD_BLOCKED_ROUTES.has(currentRoute)) {
      return false;
    }
    try {
      const lastShownStr = await AsyncStorage.getItem(LAST_AD_STORAGE_KEY);
      if (lastShownStr) {
        const lastShown = Number(lastShownStr);
        if (Number.isFinite(lastShown) && Date.now() - lastShown < AD_COOLDOWN_MS) {
          return false;
        }
      }
    } catch {}
    return true;
  }

  async loadAd() {
    if (!ADS_AVAILABLE) return;
    try {
      if (this.isLoaded && !this.isAdExpired()) return;

      this.appOpenAd = AppOpenAd.createForAdRequest(APP_OPEN_AD_UNIT_ID, {
        requestNonPersonalizedAdsOnly: false,
      });

      this.appOpenAd.addAdEventListener(AdEventType.LOADED, () => {
        this.isLoaded = true;
        this.loadTime = Date.now();
      });

      this.appOpenAd.addAdEventListener(AdEventType.ERROR, () => {
        this.isLoaded = false;
      });

      this.appOpenAd.addAdEventListener(AdEventType.CLOSED, () => {
        this.isLoaded = false;
        this.isShowing = false;
        this.loadAd();
      });

      this.appOpenAd.load();
    } catch {}
  }

  async showAdIfAvailable() {
    if (!(await this.canShowNow())) return;
    if (!this.isLoaded || this.isAdExpired()) {
      await this.loadAd();
      return;
    }
    try {
      this.isShowing = true;
      await AsyncStorage.setItem(LAST_AD_STORAGE_KEY, String(Date.now()));
      await this.appOpenAd.show();
    } catch {
      this.isShowing = false;
    }
  }
}

const adManager = new AppOpenAdManager();

// ─── Main App Component ────────────────────────────────────────────────────
export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [initialRoute, setInitialRoute] = useState('RoleSelection');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const appState = useRef(AppState.currentState);
  const adMobReady = useRef(false);

  const checkMaintenanceMode = async () => {
    try {
      const res = await apiService.getGlobalConfig();
      setMaintenanceMode(Boolean(res?.data?.data?.isMaintenanceMode));
    } catch {
      // Never lock out users when offline/timeout
    }
  };

  // Initialize push notifications globally
  usePushNotifications();

  // Initialize AdMob SDK and preload (do NOT ambush users on cold start)
  useEffect(() => {
    if (!ADS_AVAILABLE) return;
    const initAdMob = async () => {
      try {
        await mobileAds().initialize();
        adMobReady.current = true;
        await adManager.loadAd();
      } catch {}
    };
    initAdMob();
  }, []);

  // Show ad only when returning from background after cooldown and outside checkout/OTP
  useEffect(() => {
    if (!ADS_AVAILABLE) return;
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active' &&
        adMobReady.current
      ) {
        adManager.showAdIfAvailable();
      }
      appState.current = nextAppState;
    });

    return () => subscription.remove();
  }, []);

  // Auth Check + Background JWT validation + Admin Maintenance Mode check
  useEffect(() => {
    checkAuthenticationStatus();
    checkMaintenanceMode();
  }, []);

  const checkAuthenticationStatus = async () => {
    let detectedRoute = 'RoleSelection';
    try {
      const [customerToken, vendorToken, deliveryToken] = await Promise.all([
        getSecureToken('customerToken'),
        getSecureToken('vendorToken'),
        getSecureToken('deliveryToken'),
      ]);

      const hasToken = Boolean(
        (customerToken && customerToken.trim()) ||
        (vendorToken && vendorToken.trim()) ||
        (deliveryToken && deliveryToken.trim())
      );

      if (customerToken && customerToken.trim()) {
        detectedRoute = 'Customer';
      } else if (vendorToken && vendorToken.trim()) {
        detectedRoute = 'Vendor';
      } else if (deliveryToken && deliveryToken.trim()) {
        detectedRoute = 'Delivery';
      }

      setInitialRoute(detectedRoute);

      // Verify stored JWT in background; only sign out on explicit HTTP 401 (never on offline)
      if (hasToken) {
        apiService.validateToken().catch(async (err) => {
          if (err?.response?.status === 401) {
            await clearAllAuthTokens();
            if (navigationRef.isReady()) {
              navigationRef.reset({
                index: 0,
                routes: [{ name: 'RoleSelection' }],
              });
            }
          }
        });
      }
    } catch (error) {
      if (__DEV__) console.error('Error checking authentication status:', error);
      setInitialRoute('RoleSelection');
    } finally {
      setTimeout(() => {
        setIsLoading(false);
      }, 650);
    }
  };

  if (isLoading) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <SplashScreen navigation={null} />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  if (maintenanceMode) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <View style={maintStyles.container}>
            <View style={maintStyles.card}>
              <View style={maintStyles.iconCircle}>
                <MaterialIcons name="build-circle" size={44} color="#FC8019" />
              </View>
              <Text style={maintStyles.title}>We'll Be Right Back</Text>
              <Text style={maintStyles.subtitle}>
                Gaon Zaika is undergoing quick scheduled maintenance to make your experience faster. Please check back in a few minutes.
              </Text>
              <TouchableOpacity
                style={maintStyles.retryBtn}
                activeOpacity={0.85}
                onPress={checkMaintenanceMode}
              >
                <MaterialIcons name="refresh" size={18} color="#FFFFFF" />
                <Text style={maintStyles.retryText}>Check Again</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PaperProvider>
          <ToastProvider>
            <ErrorBoundary>
              <NetworkStatus>
                <NavigationContainer ref={navigationRef}>
                  <StatusBar style="auto" />
                  <Stack.Navigator
                    screenOptions={{
                      headerShown: false,
                    }}
                    initialRouteName={initialRoute}
                  >
                    <Stack.Screen name="RoleSelection" component={RoleSelectionScreen} />
                    <Stack.Screen name="Customer" component={CustomerNavigator} />
                    <Stack.Screen name="Vendor" component={VendorNavigator} />
                    <Stack.Screen name="Delivery" component={DeliveryNavigator} />
                  </Stack.Navigator>
                </NavigationContainer>
              </NetworkStatus>
            </ErrorBoundary>
          </ToastProvider>
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const maintStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F7F9',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#FFF4EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5B6270',
    textAlign: 'center',
    marginBottom: 22,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FC8019',
    paddingVertical: 13,
    paddingHorizontal: 26,
    borderRadius: 14,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
