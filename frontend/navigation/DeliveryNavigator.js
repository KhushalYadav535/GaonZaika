import React, { useState, useEffect } from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { getSecureToken } from '../services/secureStorage';
import { theme } from '../utils/theme';

// Import screens
import DeliveryAuthScreen from '../screens/Delivery/DeliveryAuthScreen';
import DeliveryHomeScreen from '../screens/Delivery/DeliveryHomeScreen';
import DeliveryOrdersScreen from '../screens/Delivery/DeliveryOrdersScreen';
import DeliveryOTPScreen from '../screens/Delivery/DeliveryOTPScreen';
import DeliveryProfileScreen from '../screens/Delivery/DeliveryProfileScreen';
import OrderDetailScreen from '../screens/Delivery/OrderDetailScreen';
import EarningsHistoryScreen from '../screens/Delivery/EarningsHistoryScreen';
import DeliveryHistoryScreen from '../screens/Delivery/DeliveryHistoryScreen';
import PerformanceReportScreen from '../screens/Delivery/PerformanceReportScreen';
import HelpScreen from '../screens/HelpScreen';
import ForgotPasswordScreen from '../screens/Delivery/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/Delivery/ResetPasswordScreen';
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
    backgroundColor: theme.colors.riderPrimaryLight,
  },
});

const DeliveryTabs = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color }) => {
          let iconName;

          if (route.name === 'Home') {
            iconName = 'home';
          } else if (route.name === 'Orders') {
            iconName = 'local-shipping';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          }

          return (
            <View style={[tabStyles.iconPill, focused && tabStyles.iconPillActive]}>
              <MaterialIcons name={iconName} size={focused ? 23 : 22} color={color} />
            </View>
          );
        },
        tabBarActiveTintColor: theme.colors.riderPrimary,
        tabBarInactiveTintColor: theme.colors.textSecondary,
        tabBarLabelStyle: {
          fontSize: 11,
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
      <Tab.Screen name="Home" component={DeliveryHomeScreen} options={{ tabBarLabel: 'Home' }} />
      <Tab.Screen name="Orders" component={DeliveryOrdersScreen} options={{ tabBarLabel: 'Orders' }} />
      <Tab.Screen name="Profile" component={DeliveryProfileScreen} options={{ tabBarLabel: 'Profile' }} />
    </Tab.Navigator>
  );
};

const DeliveryNavigator = ({ route }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuthentication();
  }, []);

  const checkAuthentication = async () => {
    try {
      const deliveryToken = await getSecureToken('deliveryToken');
      if (deliveryToken && deliveryToken.trim()) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('Error checking delivery authentication:', error);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  // If loading, show a simple loading screen
  if (isLoading) {
    return null; // This will show the splash screen from App.js
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
      initialRouteName={isAuthenticated ? 'DeliveryTabs' : 'DeliveryAuth'}
    >
      <Stack.Screen name="DeliveryAuth" component={DeliveryAuthScreen} />
      <Stack.Screen name="DeliveryTabs" component={DeliveryTabs} />
      <Stack.Screen name="DeliveryOTP" component={DeliveryOTPScreen} />
      <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />
      <Stack.Screen name="EarningsHistory" component={EarningsHistoryScreen} />
      <Stack.Screen name="DeliveryHistory" component={DeliveryHistoryScreen} />
      <Stack.Screen name="PerformanceReport" component={PerformanceReportScreen} />
      <Stack.Screen name="Help" component={HelpScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} />
      <Stack.Screen name="RegistrationOTP" component={RegistrationOTPScreen} />
    </Stack.Navigator>
  );
};

export default DeliveryNavigator;
