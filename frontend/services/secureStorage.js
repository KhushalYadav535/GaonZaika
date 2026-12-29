/**
 * Secure Token Storage (expo-secure-store with seamless AsyncStorage migration)
 *
 * Stores JWT auth tokens encrypted in iOS Keychain / Android Keystore via
 * expo-secure-store, automatically migrating any existing AsyncStorage tokens
 * on first read so users are never unexpectedly logged out.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

let SecureStore = null;
try {
  SecureStore = require('expo-secure-store');
} catch {}

const CAN_USE_SECURE_STORE =
  Boolean(SecureStore) &&
  Platform.OS !== 'web' &&
  typeof SecureStore.getItemAsync === 'function';

const TOKEN_KEYS = ['customerToken', 'vendorToken', 'deliveryToken'];

export async function getSecureToken(key) {
  try {
    if (CAN_USE_SECURE_STORE) {
      const secureVal = await SecureStore.getItemAsync(key);
      if (secureVal && secureVal.trim()) return secureVal.trim();

      // Seamless one-time migration from legacy AsyncStorage
      const legacyVal = await AsyncStorage.getItem(key);
      if (legacyVal && legacyVal.trim()) {
        await SecureStore.setItemAsync(key, legacyVal.trim()).catch(() => {});
        await AsyncStorage.removeItem(key).catch(() => {});
        return legacyVal.trim();
      }
      return null;
    }
    const val = await AsyncStorage.getItem(key);
    return val && val.trim() ? val.trim() : null;
  } catch {
    try {
      const fallback = await AsyncStorage.getItem(key);
      return fallback && fallback.trim() ? fallback.trim() : null;
    } catch {
      return null;
    }
  }
}

export async function setSecureToken(key, value) {
  const clean = value ? String(value).trim() : '';
  if (!clean) {
    return removeSecureToken(key);
  }
  try {
    if (CAN_USE_SECURE_STORE) {
      await SecureStore.setItemAsync(key, clean);
      await AsyncStorage.removeItem(key).catch(() => {});
      return;
    }
    await AsyncStorage.setItem(key, clean);
  } catch {
    await AsyncStorage.setItem(key, clean).catch(() => {});
  }
}

export async function removeSecureToken(key) {
  try {
    if (CAN_USE_SECURE_STORE) {
      await SecureStore.deleteItemAsync(key).catch(() => {});
    }
  } finally {
    await AsyncStorage.removeItem(key).catch(() => {});
  }
}

export async function getActiveAuthToken() {
  for (const key of TOKEN_KEYS) {
    const val = await getSecureToken(key);
    if (val) return { key, token: val };
  }
  return { key: null, token: null };
}

export async function clearAllAuthTokens() {
  await Promise.all(TOKEN_KEYS.map((k) => removeSecureToken(k)));
}

export default {
  getSecureToken,
  setSecureToken,
  removeSecureToken,
  getActiveAuthToken,
  clearAllAuthTokens,
};
