import React, { useState, useEffect } from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { getSecureToken } from '../services/secureStorage';
import { useVendor } from '../hooks/useVendor';
import { theme } from '../utils/theme';

// Import screens
import VendorAuthScreen from '../screens/Vendor/VendorAuthScreen';
import VendorHomeScreen from '../screens/Vendor/VendorHomeScreen';
import VendorOrdersScreen from '../screens/Vendor/VendorOrdersScreen';
import VendorMenuScreen from '../screens/Vendor/VendorMenuScreen';
import VendorMenuManagementScreen from '../screens/Vendor/VendorMenuManagementScreen';
import VendorOffersScreen from '../screens/Vendor/VendorOffersScreen';
import VendorProfileScreen from '../screens/Vendor/VendorProfileScreen';
import SalesAnalyticsScreen from '../screens/Vendor/SalesAnalyticsScreen';
import ReviewsRatingsScreen from '../screens/Vendor/ReviewsRatingsScreen';
import HelpScreen from '../screens/HelpScreen';
import ForgotPasswordScreen from '../screens/Vendor/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/Vendor/ResetPasswordScreen';
import EmailVerificationScreen from '../screens/EmailVerificationScreen';
import RegistrationOTPScreen from '../screens/RegistrationOTPScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const tabStyles = StyleSheet.create({
  iconPill: {
    width: 48,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconPillActive: {
    backgroundColor: theme.colors.partnerPrimaryLight,
  },
});

const VendorTabs = () => {
  const { vendorType, loading } = useVendor();
  if (loading) return null;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color }) => {
          let iconName;

          if (route.name === 'Home') {
            iconName = focused ? 'dashboard' : 'space-dashboard';
          } else if (route.name === 'Orders') {
            iconName = focused ? 'receipt-long' : 'receipt';
          } else if (route.name === 'Menu') {
            iconName = 'restaurant-menu';
          } else if (route.name === 'ManageMenu') {
            iconName = focused ? 'edit-note' : 'tune';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'storefront' : 'person-outline';
          }

          return (
            <View style={[tabStyles.iconPill, focused && tabStyles.iconPillActive]}>
              <MaterialIcons name={iconName} size={focused ? 23 : 22} color={color} />
            </View>
          );
        },
        tabBarActiveTintColor: theme.colors.partnerPrimaryDark,
        tabBarInactiveTintColor: theme.colors.textSecondary,
        tabBarLabelStyle: {
          fontSize: 10.5,
          fontWeight: '800',
          letterSpacing: 0.2,
          marginBottom: Platform.OS === 'ios' ? 0 : 6,
          marginTop: 2,
        },
        tabBarStyle: {
          height: Platform.OS === 'ios' ? 84 : 68,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 24 : 6,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#EEF0F4',
          elevation: 14,
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.07,
          shadowRadius: 14,
        },
        headerShown: false,
      })}
    >
      <Tab.Screen name="Home" component={VendorHomeScreen} options={{ tabBarLabel: 'Dashboard' }} />
      <Tab.Screen name="Orders" component={VendorOrdersScreen} options={{ tabBarLabel: 'Orders' }} />
      {vendorType !== 'gaon_mart' && (
        <>
          <Tab.Screen name="Menu" component={VendorMenuScreen} options={{ tabBarLabel: 'Menu' }} />
          <Tab.Screen
            name="ManageMenu"
            component={VendorMenuManagementScreen}
            options={{ title: 'Manage Menu', tabBarLabel: 'Manage' }}
          />
        </>
      )}
      <Tab.Screen name="Profile" component={VendorProfileScreen} options={{ tabBarLabel: 'Partner' }} />
    </Tab.Navigator>
  );
};

const VendorNavigator = ({ route }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuthentication();
  }, []);

  const checkAuthentication = async () => {
    try {
      const vendorToken = await getSecureToken('vendorToken');
      if (vendorToken && vendorToken.trim()) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('Error checking vendor authentication:', error);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return null;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
      initialRouteName={isAuthenticated ? 'VendorTabs' : 'VendorAuth'}
    >
      <Stack.Screen name="VendorAuth" component={VendorAuthScreen} />
      <Stack.Screen name="VendorTabs" component={VendorTabs} />
      <Stack.Screen name="Help" component={HelpScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} />
      <Stack.Screen name="RegistrationOTP" component={RegistrationOTPScreen} />
      <Stack.Screen name="SalesAnalytics" component={SalesAnalyticsScreen} />
      <Stack.Screen name="ReviewsRatings" component={ReviewsRatingsScreen} />
      <Stack.Screen name="VendorOffers" component={VendorOffersScreen} />
    </Stack.Navigator>
  );
};

export default VendorNavigator;
