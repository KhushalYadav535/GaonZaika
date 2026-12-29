import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Configure notification behavior — show alert, play sound, set badge always
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// Create notification channels for Android
const createNotificationChannel = async () => {
  if (Platform.OS === 'android') {
    // General order status updates (HIGH importance)
    await Notifications.setNotificationChannelAsync('order-notifications', {
      name: 'Order Notifications',
      description: 'Notifications for order status updates',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF6B35',
      sound: 'default',
    });

    // New order alert for vendors — MAX importance so phone rings loudly
    await Notifications.setNotificationChannelAsync('new-order-alert', {
      name: 'New Order Alert',
      description: 'High-priority alerts when a new customer order arrives',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 300, 500, 300, 500],
      lightColor: '#FF6B35',
      sound: 'default',
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.ALARM,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
      },
      bypassDnd: true,
    });
  }
};

class PushNotificationService {
  constructor() {
    this.expoPushToken = null;
    this.notificationListener = null;
    this.responseListener = null;
  }

  // Initialize push notifications
  async initialize() {
    try {
      // Expo Go does not support remote push notifications starting from SDK 53
      const { isRunningInExpoGo } = require('expo');
      if (isRunningInExpoGo && isRunningInExpoGo()) {
        console.log('📱 Running in Expo Go: Remote push notifications are disabled in Expo Go. Standalone/EAS build will handle push notifications.');
        return false;
      }

      // Create notification channel first
      await createNotificationChannel();
      
      // Check if device supports push notifications
      if (!Device.isDevice) {
        console.log('Push notifications only work on physical devices');
        return false;
      }

      // Request permissions
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.log('Failed to get push token for push notification!');
        return false;
      }

      // Determine EAS project ID from app config (works in Expo Go and builds)
      const projectId =
        (Constants?.expoConfig?.extra?.eas?.projectId) ||
        (Constants?.manifest?.extra?.eas?.projectId) ||
        null;

      // Always fetch real Expo push token (FCM is configured via google-services.json)
      // This token is required for push notifications to actually be delivered
      try {
        const token = projectId
          ? await Notifications.getExpoPushTokenAsync({ projectId })
          : await Notifications.getExpoPushTokenAsync();
        
        this.expoPushToken = token.data;
        console.log('✅ Expo push token obtained:', this.expoPushToken?.substring(0, 30) + '...');
      } catch (tokenError) {
        console.error('❌ Failed to get Expo push token:', tokenError.message);
        // Don't block the app — just log the error
        return false;
      }

      // Save token to AsyncStorage
      await AsyncStorage.setItem('expoPushToken', this.expoPushToken);

      // Set up notification listeners
      this.setupNotificationListeners();

      return true;
    } catch (error) {
      console.error('Error initializing push notifications:', error);
      return false;
    }
  }

  // Set up notification listeners
  setupNotificationListeners() {
    // Listen for incoming notifications
    this.notificationListener = Notifications.addNotificationReceivedListener(notification => {
      console.log('Notification received:', notification);
      // Handle notification received while app is in foreground
    });

    // Listen for notification responses (when user taps notification)
    this.responseListener = Notifications.addNotificationResponseReceivedListener(response => {
      console.log('Notification response:', response);
      // Handle notification tap
      this.handleNotificationTap(response);
    });
  }

  // Handle notification tap
  handleNotificationTap(response) {
    const data = response.notification.request.content.data;
    
    // Navigate based on notification type
    if (data.type === 'order_update') {
      // Navigate to order status screen
      // You'll need to implement navigation logic here
      console.log('Navigate to order status:', data.orderId);
    } else if (data.type === 'new_order') {
      // Navigate to orders screen for delivery boys
      console.log('Navigate to orders screen for new order:', data.orderId);
      // This will be handled by the navigation context
    } else if (data.type === 'delivery_update') {
      // Navigate to delivery screen
      console.log('Navigate to delivery screen');
    }
  }

  // Get the push token
  async getPushToken() {
    if (this.expoPushToken) {
      return this.expoPushToken;
    }
    
    // Try to get from AsyncStorage
    const storedToken = await AsyncStorage.getItem('expoPushToken');
    if (storedToken) {
      this.expoPushToken = storedToken;
      return storedToken;
    }
    
    return null;
  }

  // Send local notification (for testing)
  async sendLocalNotification(title, body, data = {}) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
      },
      trigger: { seconds: 1 },
    });
  }

  // Clean up listeners
  cleanup() {
    if (this.notificationListener) {
      this.notificationListener.remove();
    }
    if (this.responseListener) {
      this.responseListener.remove();
    }
  }
}

export default new PushNotificationService(); 