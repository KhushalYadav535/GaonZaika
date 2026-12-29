// Frontend Configuration Constants
// For production, these should be set via environment variables or secure storage

export const CONFIG = {
  // Google Maps API Key - Set this in your environment or replace with your actual key
  GOOGLE_MAPS_API_KEY: null, // Replace with your actual Google Maps API key

  // API Base URL (auto-switch based on environment)
  // Update the dev IP here when testing on a physical device via Expo Go
  API_BASE_URL: __DEV__
    ? 'http://192.168.1.2:3000/api' // Local backend for development (single source of truth)
    : 'https://api.kaliasot.com/api', // Production backend

  // App Configuration
  APP_NAME: 'Gaon Zaika',
  APP_VERSION: '1.4.0',

  // Location Configuration
  DEFAULT_LOCATION: {
    latitude: 28.6139, // Delhi coordinates as default
    longitude: 77.2090,
  },

  // Distance Configuration
  MAX_DELIVERY_DISTANCE: 10, // km
  NEARBY_RESTAURANT_RADIUS: 5, // km
  SUPPORT_PHONE: '8182838680',
  SUPPORT_WHATSAPP: '8182838680',
  SUPPORT_EMAIL: 'gaonzaika@gmail.com',
};

// Helper function to get Google Maps API key
export const getGoogleMapsApiKey = () => {
  return CONFIG.GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || null;
};

// Helper function to check if Google Maps is available
export const isGoogleMapsAvailable = () => {
  return !!getGoogleMapsApiKey();
};

export default CONFIG; 