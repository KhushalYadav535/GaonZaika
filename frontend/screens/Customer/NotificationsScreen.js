import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import apiService from '../../services/apiService';
import { useNavigation } from '@react-navigation/native';
import { theme } from '../../utils/theme';
import usePushNotifications from '../../hooks/usePushNotifications';

const formatRelativeTime = (dateInput) => {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const getCategoryMeta = (type) => {
  switch (type) {
    case 'order_update':
      return { icon: 'receipt-long', color: theme.colors.primary, bg: theme.colors.primaryLight };
    case 'promotional':
    case 'offer':
      return { icon: 'local-offer', color: theme.colors.martPrimary, bg: theme.colors.martPrimaryLight };
    case 'alert':
    case 'warning':
      return { icon: 'warning-amber', color: theme.colors.error, bg: theme.colors.errorLight };
    default:
      return { icon: 'notifications', color: theme.colors.info, bg: theme.colors.infoLight };
  }
};

const NotificationsScreen = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const navigation = useNavigation();
  const { addNotificationListener } = usePushNotifications
    ? usePushNotifications()
    : { addNotificationListener: null };

  useEffect(() => {
    loadNotifications();

    let removeListener;
    if (addNotificationListener) {
      removeListener = addNotificationListener(() => {
        loadNotifications();
      });
    }
    return () => {
      if (removeListener) removeListener();
    };
  }, []);

  const loadNotifications = async () => {
    try {
      const response = await apiService.getNotifications();
      if (response.data && response.data.success) {
        setNotifications(response.data.data || []);
      }
    } catch (error) {
      console.error('Error loading notifications:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadNotifications();
  };

  const markAllAsRead = async () => {
    try {
      await apiService.markAllNotificationsRead();
      loadNotifications();
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const handleNotificationPress = async (item) => {
    if (!item.isRead) {
      try {
        await apiService.markNotificationRead(item._id);
        setNotifications(prev =>
          prev.map(n => (n._id === item._id ? { ...n, isRead: true } : n))
        );
      } catch (error) {
        console.error('Error marking read:', error);
      }
    }

    if (item.type === 'order_update' && item.data?.orderId) {
      navigation.navigate('Orders');
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const renderItem = ({ item }) => {
    const meta = getCategoryMeta(item.type);
    const isUnread = !item.isRead;

    return (
      <TouchableOpacity
        style={[styles.notificationCard, isUnread && styles.unreadCard]}
        onPress={() => handleNotificationPress(item)}
        activeOpacity={0.85}
      >
        <View style={[styles.iconWrap, { backgroundColor: meta.bg }]}>
          <MaterialIcons name={meta.icon} size={22} color={meta.color} />
        </View>

        <View style={styles.contentWrap}>
          <View style={styles.titleRow}>
            <Text
              style={[styles.title, isUnread && styles.unreadTitle]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            <View style={styles.metaRight}>
              <Text style={styles.time}>{formatRelativeTime(item.createdAt)}</Text>
              {isUnread && <View style={styles.unreadDot} />}
            </View>
          </View>
          <Text style={styles.message} numberOfLines={3}>
            {item.message}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Crisp White Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={styles.unreadCountPill}>
              <Text style={styles.unreadCountText}>{unreadCount}</Text>
            </View>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.markAllBtn,
            (loading || unreadCount === 0) && styles.markAllBtnDisabled,
          ]}
          onPress={markAllAsRead}
          disabled={loading || notifications.length === 0}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.markAllText,
              (loading || notifications.length === 0) && { color: theme.colors.textTertiary },
            ]}
          >
            Mark all read
          </Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading updates...</Text>
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <MaterialIcons name="notifications-none" size={44} color={theme.colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>All caught up!</Text>
            <Text style={styles.emptySubtitle}>
              We'll notify you right here about live order updates, rider arrival, and exclusive offers.
            </Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={notifications}
          renderItem={renderItem}
          keyExtractor={item => String(item._id)}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          onRefresh={handleRefresh}
          refreshing={refreshing}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.canvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.2,
  },
  unreadCountPill: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.round,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadCountText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  markAllBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primaryLight,
  },
  markAllBtnDisabled: {
    backgroundColor: theme.colors.canvas,
  },
  markAllText: {
    fontSize: 12,
    color: theme.colors.primaryDark,
    fontWeight: '800',
  },

  listContainer: {
    padding: 16,
    paddingBottom: 24,
    gap: 10,
  },
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 14,
    ...theme.shadow.sm,
  },
  unreadCard: {
    backgroundColor: '#FFFBF7',
    borderColor: '#FDE0C2',
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contentWrap: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  title: {
    fontSize: 14.5,
    color: theme.colors.text,
    fontWeight: '700',
    flex: 1,
  },
  unreadTitle: {
    fontWeight: '800',
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  time: {
    fontSize: 11.5,
    color: theme.colors.textTertiary,
    fontWeight: '600',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
  },
  message: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    lineHeight: 19,
  },

  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },

  emptyState: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 32,
    alignItems: 'center',
    ...theme.shadow.sm,
  },
  emptyIconWrap: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: theme.colors.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default NotificationsScreen;
