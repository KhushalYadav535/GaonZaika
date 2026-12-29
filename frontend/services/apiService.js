import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CONFIG from '../config/constants';
import NetInfo from '@react-native-community/netinfo';
import { getActiveAuthToken, clearAllAuthTokens } from './secureStorage';

// Determine BASE_URL from single source of truth in config/constants.js
const BASE_URL = CONFIG.API_BASE_URL;
const HEALTH_BASE_URL = BASE_URL.replace(/\/api\/?$/, '');

// Log the BASE_URL being used (helpful for debugging)
if (__DEV__) {
  console.log('API Base URL:', BASE_URL, '| __DEV__:', __DEV__);
}

// Create axios instance for API calls
const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000, // Increased timeout for better reliability
  headers: {
    'Content-Type': 'application/json',
  },
});

const healthApi = axios.create({
  baseURL: HEALTH_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Network connectivity check function
const checkNetworkConnectivity = async () => {
  try {
    const netInfo = await NetInfo.fetch();
    return netInfo.isConnected && netInfo.isInternetReachable;
  } catch (error) {
    console.error('Network check error:', error);
    return false;
  }
};

// Retry logic for failed requests
const retryRequest = async (requestFn, maxRetries = 3, delay = 1000) => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Check network connectivity before each attempt
      const isConnected = await checkNetworkConnectivity();
      if (!isConnected) {
        throw new Error('No internet connection');
      }

      return await requestFn();
    } catch (error) {
      console.log(`API attempt ${attempt} failed:`, error.message);

      if (attempt === maxRetries) {
        throw error;
      }

      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delay * attempt));
    }
  }
};

// Request interceptor for API calls
api.interceptors.request.use(
  async (config) => {
    const fullUrl = `${config.baseURL}${config.url}`;
    if (__DEV__) {
      console.log('API Request:', config.method?.toUpperCase(), fullUrl);
      console.log('Request data:', config.data ? { ...config.data, password: config.data.password ? '***' : undefined } : 'No data');
    }

    // Add encrypted auth token if available (auto-migrates from AsyncStorage)
    try {
      const { token } = await getActiveAuthToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      if (__DEV__) console.error('Error getting auth token:', error);
    }

    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for API calls
api.interceptors.response.use(
  (response) => {
    if (__DEV__) {
      const fullUrl = `${response.config.baseURL}${response.config.url}`;
      console.log('API Response Success:', response.status, fullUrl);
    }
    return response;
  },
  async (error) => {
    if (__DEV__) {
      const fullUrl = error.config ? `${error.config.baseURL}${error.config.url}` : 'Unknown URL';
      console.error('API Response Error:', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        message: error.message,
        url: fullUrl,
        responseData: error.response?.data,
      });
    }

    // Handle 401 errors - token might be expired or invalid
    if (error.response?.status === 401) {
      console.log('401 Unauthorized - Token might be expired or invalid');

      // Clear all tokens on 401 error
      try {
        await clearAllAuthTokens();
        console.log('Cleared all auth tokens due to 401 error');
      } catch (clearError) {
        console.error('Error clearing tokens:', clearError);
      }
    }

    return Promise.reject(error);
  }
);

// Request interceptor for health check
healthApi.interceptors.request.use(
  (config) => {
    console.log('Health Check Request:', config.method?.toUpperCase(), config.url);
    return config;
  },
  (error) => {
    console.error('Health Check Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for health check
healthApi.interceptors.response.use(
  (response) => {
    console.log('Health Check Response:', response.status, response.config.url);
    return response;
  },
  (error) => {
    console.error('Health Check Response Error:', error.response?.status, error.message);
    return Promise.reject(error);
  }
);

export const apiService = {
  // Config
  getConfig: () => api.get('/config'),
  getBanners: (platform) => api.get('/banners', { params: { platform } }),

  // Connection test
  testConnection: () => retryRequest(() => healthApi.get('/health')),

  // Auth APIs with retry logic
  customerRegister: (userData) => retryRequest(() => api.post('/auth/customer/register', userData)),
  customerLogin: (credentials) => retryRequest(() => api.post('/auth/customer/login', credentials)),

  // Customer Phone-based OTP APIs
  sendCustomerLoginOTP: (phone, channel = 'sms') => retryRequest(() => api.post('/auth/customer/send-login-otp', { phone, channel })),
  verifyCustomerLoginOTP: (phone, otp) => retryRequest(() => api.post('/auth/customer/verify-login-otp', { phone, otp })),
  sendCustomerRegistrationOTP: (name, phone, referralCode, channel = 'sms') => retryRequest(() => api.post('/auth/customer/send-registration-otp', { name, phone, referralCode, channel })),
  verifyCustomerRegistrationOTP: (phone, otp) => retryRequest(() => api.post('/auth/customer/verify-registration-otp', { phone, otp })),
  vendorRegister: (userData) => retryRequest(() => api.post('/auth/vendor/register', userData)),
  vendorLogin: (credentials) => retryRequest(() => api.post('/auth/vendor/login', credentials)),
  deliveryRegister: (userData) => retryRequest(() => api.post('/auth/delivery/register', userData)),
  deliveryLogin: (credentials) => retryRequest(() => api.post('/auth/delivery/login', credentials)),

  // Token validation
  validateToken: () => api.get('/auth/validate-token'),

  // Forgot/Reset Password APIs
  forgotPassword: (email, role) => retryRequest(() => api.post('/auth/forgot-password', { email, role })),
  resetPassword: (email, role, otp, newPassword) => retryRequest(() => api.post('/auth/reset-password', { email, role, otp, newPassword })),

  // Restaurant APIs
  getRestaurants: () => api.get('/restaurants'),
  getNearbyRestaurants: (latitude, longitude, radius = 10, filters = {}) => {
    const params = { latitude, longitude, radius, ...filters };
    console.log('getNearbyRestaurants called with params:', params);
    return api.get('/restaurants/nearby', { params });
  },
  getRestaurantMenu: (restaurantId) => api.get(`/restaurants/${restaurantId}/menu`),
  getRestaurantOffers: (restaurantId) => api.get(`/restaurants/${restaurantId}/offers`),
  getFoodCategories: () => api.get('/foods/categories'),

  // Grocery APIs
  getGroceryItems: () => api.get('/grocery/items'),

  // Order APIs
  placeOrder: (orderData) => api.post('/orders', orderData),
  getOrders: (role, userId = null) => {
    const params = { role };
    if (userId) params.userId = userId;
    return api.get('/orders', { params });
  },
  updateOrderStatus: (orderId, status) => api.patch(`/orders/${orderId}/status`, { status: status }),
  cancelOrder: (orderId, reason) => retryRequest(() => api.patch(`/orders/${orderId}/cancel`, { reason })),

  // Vendor APIs
  getVendorOrders: (vendorId) => api.get(`/vendor/${vendorId}/orders`),
  getVendorMenu: (vendorId) => api.get(`/vendor/${vendorId}/menu`),
  getVendorDashboard: (vendorId) => api.get(`/vendor/${vendorId}/dashboard`),

  // Vendor Offer & Coupon APIs
  getVendorOffers: (vendorId) => api.get(`/vendor/${vendorId}/offers`),
  createVendorOffer: (vendorId, offerData) => api.post(`/vendor/${vendorId}/offers`, offerData),
  updateVendorOffer: (vendorId, offerId, offerData) => api.put(`/vendor/${vendorId}/offers/${offerId}`, offerData),
  deleteVendorOffer: (vendorId, offerId) => api.delete(`/vendor/${vendorId}/offers/${offerId}`),
  getVendorCoupons: (vendorId) => api.get(`/vendor/${vendorId}/coupons`),
  createVendorCoupon: (vendorId, couponData) => api.post(`/vendor/${vendorId}/coupons`, couponData),
  updateVendorCoupon: (vendorId, couponId, couponData) => api.put(`/vendor/${vendorId}/coupons/${couponId}`, couponData),
  deleteVendorCoupon: (vendorId, couponId) => api.delete(`/vendor/${vendorId}/coupons/${couponId}`),

  // Vendor Live Status APIs
  getVendorLiveStatus: (vendorId) => retryRequest(() => api.get(`/vendor/${vendorId}/live-status`)),
  toggleVendorLive: (vendorId) => retryRequest(() => api.patch(`/vendor/${vendorId}/toggle-live`)),
  toggleVendorBusy: (vendorId) => retryRequest(() => api.patch(`/vendor/${vendorId}/toggle-busy`)),
  goLive: (vendorId) => retryRequest(() => api.patch(`/vendor/${vendorId}/go-live`)),
  goOffline: (vendorId) => retryRequest(() => api.patch(`/vendor/${vendorId}/go-offline`)),

  // Vendor Restaurant Image APIs
  uploadRestaurantImage: (vendorId, imageFile) => {
    const formData = new FormData();
    formData.append('image', {
      uri: imageFile.uri,
      type: imageFile.type || 'image/jpeg',
      name: imageFile.name || 'restaurant-image.jpg'
    });

    return retryRequest(() => api.post(`/vendor/${vendorId}/restaurant-image`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    }));
  },
  deleteRestaurantImage: (vendorId) => retryRequest(() => api.delete(`/vendor/${vendorId}/restaurant-image`)),
  getVendorProfile: (vendorId) => api.get(`/vendor/${vendorId}/profile`),
  updateVendorProfile: (vendorId, profileData) => api.put(`/vendor/${vendorId}/profile`, profileData),
  addVendorMenuItem: (vendorId, menuItemData, imageFile = null) => {
    const formData = new FormData();

    // Add image if provided
    if (imageFile) {
      formData.append('image', {
        uri: imageFile.uri,
        type: imageFile.type || 'image/jpeg',
        name: imageFile.name || 'menu-item.jpg'
      });
    }

    // Add other menu item data
    Object.keys(menuItemData).forEach(key => {
      if (typeof menuItemData[key] === 'object' && menuItemData[key] !== null) {
        formData.append(key, JSON.stringify(menuItemData[key]));
      } else {
        formData.append(key, menuItemData[key]);
      }
    });

    return api.post(`/vendor/${vendorId}/menu`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  updateVendorMenuItem: (vendorId, menuItemId, menuItemData, imageFile = null) => {
    const formData = new FormData();

    // Add image if provided
    if (imageFile) {
      formData.append('image', {
        uri: imageFile.uri,
        type: imageFile.type || 'image/jpeg',
        name: imageFile.name || 'menu-item.jpg'
      });
    }

    // Add other menu item data
    Object.keys(menuItemData).forEach(key => {
      if (typeof menuItemData[key] === 'object' && menuItemData[key] !== null) {
        formData.append(key, JSON.stringify(menuItemData[key]));
      } else {
        formData.append(key, menuItemData[key]);
      }
    });

    return api.put(`/vendor/${vendorId}/menu/${menuItemId}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  deleteVendorMenuItem: (vendorId, menuItemId) => api.delete(`/vendor/${vendorId}/menu/${menuItemId}`),

  // Vendor Restaurant Location APIs
  getVendorRestaurantLocation: (vendorId) => api.get(`/vendor/${vendorId}/restaurant/location`),
  updateVendorRestaurantLocation: (vendorId, locationData) => api.put(`/vendor/${vendorId}/restaurant/location`, locationData),

  // Delivery APIs
  getDeliveryStats: (deliveryId) => api.get(`/delivery/${deliveryId}/stats`),
  getDeliveryOrders: (deliveryId) => api.get(`/delivery/${deliveryId}/orders`),
  getOrderDetails: (orderId) => api.get(`/orders/${orderId}`),
  verifyOTP: (orderId, otp) => api.post(`/orders/${orderId}/verify-otp`, { otp }),
  updateDeliveryLocation: (deliveryId, latitude, longitude) =>
    retryRequest(() => api.patch(`/delivery/${deliveryId}/location`, { latitude, longitude })),

  // New Delivery APIs for online/offline and order management
  goOnline: () => retryRequest(() => api.post('/delivery/online')),
  goOffline: () => retryRequest(() => api.post('/delivery/offline')),
  acceptOrder: (orderId) => retryRequest(() => api.post(`/orders/${orderId}/accept`)),
  completeOrder: (orderId) => retryRequest(() => api.post(`/orders/${orderId}/complete`)),

  // Delivery OTP APIs
  generateDeliveryOTP: (orderId) => api.post(`/delivery/${orderId}/generate-otp`),
  verifyDeliveryOTP: (orderId, otp) => api.post(`/delivery/${orderId}/verify-otp`, { otp }),
  resendDeliveryOTP: (orderId) => api.post(`/delivery/${orderId}/resend-otp`),



  // Email Verification APIs
  sendVerificationOTP: (email, role) => api.post('/auth/send-verification-otp', { email, role }),
  verifyEmailOTP: (email, role, otp) => api.post('/auth/verify-email-otp', { email, role, otp }),

  // Registration OTP APIs
  sendRegistrationOTP: (registrationData) => retryRequest(() => api.post('/auth/send-registration-otp', registrationData)),
  verifyRegistrationOTP: (otpData) => retryRequest(() => api.post('/auth/verify-registration-otp', otpData)),

  // Push Notification APIs
  savePushToken: (pushToken) => api.post('/push-notifications/save-token', { pushToken }),
  removePushToken: () => api.delete('/push-notifications/remove-token'),
  sendTestNotification: (title, body) => api.post('/push-notifications/send-test', { title, body }),
  requestOrderStatusUpdate: (orderId, status, customerId, restaurantName) =>
    api.post('/push-notifications/order-status-update', { orderId, status, customerId, restaurantName }),
  requestNewOrderToVendor: (orderId, vendorId, customerName, totalAmount) =>
    api.post('/push-notifications/new-order-vendor', { orderId, vendorId, customerName, totalAmount }),
  requestDeliveryUpdate: (orderId, status, customerId, estimatedTime) =>
    api.post('/push-notifications/delivery-update', { orderId, status, customerId, estimatedTime }),
  sendPromotionalNotification: (title, body, promoCode) =>
    api.post('/push-notifications/promotional', { title, body, promoCode }),

  // ─── OFFERS (Admin-created banners visible to customers) ─────────────────
  getActiveOffers: () => api.get('/admin/offers/active'),

  // ─── RATINGS & REVIEWS ───────────────────────────────────────────────────
  rateOrder: (orderId, rating, review) => api.post(`/orders/${orderId}/rate`, { rating, review }),

  // ─── COUPON ───────────────────────────────────────────────────────────────
  applyCoupon: (code, subtotal, restaurantId) =>
    retryRequest(() => api.post('/customers/apply-coupon', { code, subtotal, restaurantId })),
  getAvailableCoupons: (restaurantId) => api.get('/customers/coupons', { params: { restaurantId } }),

  // ─── FAVOURITES ──────────────────────────────────────────────────────────
  toggleFavourite: (restaurantId) =>
    retryRequest(() => api.post('/customers/favourites/toggle', { restaurantId })),
  getFavourites: () => api.get('/customers/favourites'),

  // ─── IN-APP NOTIFICATIONS ─────────────────────────────────────────────────
  getNotifications: () => api.get('/customers/notifications'),
  markNotificationRead: (id) => api.patch(`/customers/notifications/${id}/read`),
  markAllNotificationsRead: () => api.patch('/customers/notifications/read-all'),

  // ─── CUSTOMER PROFILE ─────────────────────────────────────────────────────
  getCustomerProfile: () => api.get('/customers/profile'),
  updateCustomerProfile: (data) => api.patch('/customers/profile', data),

  // ─── SYSTEM CONFIG ────────────────────────────────────────────────────────
  getGlobalConfig: () => api.get('/config'),

  // ─── HYPERLOCAL ZONES ─────────────────────────────────────────────────────
  checkZoneServiceability: (lat, lng) => api.get('/zones/check', { params: { lat, lng } }),
  joinZoneWaitlist: (zoneId) => api.post('/zones/waitlist', { zoneId }),
};

// Export both the service and the axios instance for generic use
export { api as apiClient };
export default apiService; 