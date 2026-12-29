import React, { useState, useEffect } from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { getSecureToken } from '../services/secureStorage';

// Import screens
import CustomerAuthScreen from '../screens/Customer/CustomerAuthScreen';
import CustomerHomeScreen from '../screens/Customer/CustomerHomeScreen';
import FoodBrowseScreen from '../screens/Customer/FoodBrowseScreen';
import FoodSearchResultsScreen from '../screens/Customer/FoodSearchResultsScreen';
import RestaurantMenuScreen from '../screens/Customer/RestaurantMenuScreen';
import CartScreen from '../screens/Customer/CartScreen';
import DeliveryInfoScreen from '../screens/Customer/DeliveryInfoScreen';
import OrderConfirmationScreen from '../screens/Customer/OrderConfirmationScreen';
import OrderStatusScreen from '../screens/Customer/OrderStatusScreen';
import CustomerProfileScreen from '../screens/Customer/CustomerProfileScreen';
import AddressesScreen from '../screens/Customer/AddressesScreen';
import PaymentMethodsScreen from '../screens/Customer/PaymentMethodsScreen';
import HelpScreen from '../screens/HelpScreen';
import ForgotPasswordScreen from '../screens/Customer/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/Customer/ResetPasswordScreen';
import EmailVerificationScreen from '../screens/EmailVerificationScreen';
import RegistrationOTPScreen from '../screens/RegistrationOTPScreen';
import NotificationsScreen from '../screens/Customer/NotificationsScreen';
import { theme } from '../utils/theme';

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
    backgroundColor: theme.colors.primaryLight,
  },
});

const CustomerTabs = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color }) => {
          let iconName;

          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home';
          } else if (route.name === 'Orders') {
            iconName = focused ? 'receipt-long' : 'receipt';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          }

          return (
            <View style={[tabStyles.iconPill, focused && tabStyles.iconPillActive]}>
              <MaterialIcons name={iconName} size={focused ? 23 : 22} color={color} />
            </View>
          );
        },
        tabBarActiveTintColor: theme.colors.primaryDark,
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
      <Tab.Screen name="Home" component={CustomerHomeScreen} options={{ tabBarLabel: 'Home' }} />
      <Tab.Screen name="Orders" component={OrderStatusScreen} options={{ tabBarLabel: 'Orders' }} />
      <Tab.Screen name="Profile" component={CustomerProfileScreen} options={{ tabBarLabel: 'Account' }} />
    </Tab.Navigator>
  );
};

const CustomerNavigator = ({ route }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuthentication();
  }, []);

  const checkAuthentication = async () => {
    try {
      const customerToken = await getSecureToken('customerToken');
      if (customerToken && customerToken.trim()) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('Error checking customer authentication:', error);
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
      initialRouteName={isAuthenticated ? 'CustomerTabs' : 'CustomerAuth'}
    >
      <Stack.Screen name="CustomerAuth" component={CustomerAuthScreen} />
      <Stack.Screen name="CustomerTabs" component={CustomerTabs} />
      <Stack.Screen name="FoodBrowse" component={FoodBrowseScreen} />
      <Stack.Screen name="FoodSearchResults" component={FoodSearchResultsScreen} />
      <Stack.Screen name="RestaurantMenu" component={RestaurantMenuScreen} />
      <Stack.Screen name="DeliveryInfo" component={DeliveryInfoScreen} />
      <Stack.Screen name="Cart" component={CartScreen} />
      <Stack.Screen name="OrderConfirmation" component={OrderConfirmationScreen} />
      <Stack.Screen name="Addresses" component={AddressesScreen} />
      <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
      <Stack.Screen name="Help" component={HelpScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} />
      <Stack.Screen name="RegistrationOTP" component={RegistrationOTPScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
    </Stack.Navigator>
  );
};

export default CustomerNavigator; 