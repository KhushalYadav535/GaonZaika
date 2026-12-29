import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { Animated, StyleSheet, Text, View, TouchableOpacity, Platform, StatusBar } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

const ToastContext = createContext({ showToast: () => {} });

// Imperative bridge so helpers/screens without hooks can trigger a toast
let globalShowToast = null;
export const showToast = (message, type = 'info', duration = 2600) => {
  if (typeof globalShowToast === 'function') {
    globalShowToast(message, type, duration);
  }
};

const TYPE_STYLES = {
  success: { bg: '#0C831F', icon: 'check-circle' },
  error: { bg: '#DC2626', icon: 'error' },
  warning: { bg: '#D97706', icon: 'warning' },
  info: { bg: '#0F172A', icon: 'info' },
};

const TOP_OFFSET = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 10 : 54;

export const ToastProvider = ({ children }) => {
  const [toast, setToast] = useState(null);
  const translateY = useRef(new Animated.Value(-90)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef(null);

  const hide = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: -90, duration: 200, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(() => setToast(null));
  }, [opacity, translateY]);

  const trigger = useCallback(
    (message, type = 'info', duration = 2600) => {
      if (!message) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast({ message: String(message), type });
      translateY.setValue(-90);
      opacity.setValue(0);
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, damping: 16, stiffness: 180, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
      timerRef.current = setTimeout(hide, duration);
    },
    [hide, opacity, translateY]
  );

  useEffect(() => {
    globalShowToast = trigger;
    return () => {
      if (globalShowToast === trigger) globalShowToast = null;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [trigger]);

  const cfg = TYPE_STYLES[toast?.type] || TYPE_STYLES.info;

  return (
    <ToastContext.Provider value={{ showToast: trigger }}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrapper,
            { transform: [{ translateY }], opacity },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={hide}
            style={[styles.toast, { backgroundColor: cfg.bg }]}
          >
            <MaterialIcons name={cfg.icon} size={19} color="#FFFFFF" />
            <Text style={styles.text} numberOfLines={2}>
              {toast.message}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: TOP_OFFSET,
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 14,
    maxWidth: 420,
    width: '100%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 10,
  },
  text: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
});

export default ToastProvider;
