import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from '../../services/apiService';
import { theme } from '../../utils/theme';

const SalesAnalyticsScreen = ({ navigation }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const vendorData = await AsyncStorage.getItem('vendorData');
      const vendor = vendorData ? JSON.parse(vendorData) : null;
      if (!vendor?.id) {
        setError('Vendor ID not found');
        setLoading(false);
        return;
      }
      const response = await apiService.getVendorDashboard(vendor.id);
      if (response.data && response.data.success) {
        setStats(response.data.data);
      } else {
        setError('Failed to fetch analytics');
      }
    } catch (err) {
      setError('Error fetching analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={() => navigation?.goBack()}
        style={styles.backBtn}
        activeOpacity={0.75}
      >
        <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle}>Sales Analytics</Text>
        <Text style={styles.headerSub}>Revenue, orders & top-selling dishes</Text>
      </View>
      <TouchableOpacity onPress={fetchAnalytics} style={styles.refreshBtn} activeOpacity={0.75}>
        <MaterialIcons name="refresh" size={20} color={theme.colors.partnerPrimaryDark} />
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        {renderHeader()}
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.colors.partnerPrimary} />
          <Text style={styles.stateText}>Loading kitchen analytics...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        {renderHeader()}
        <View style={styles.centerBox}>
          <View style={styles.errorIcon}>
            <MaterialIcons name="error-outline" size={32} color={theme.colors.partnerDanger} />
          </View>
          <Text style={styles.errorTitle}>{error}</Text>
          <TouchableOpacity onPress={fetchAnalytics} style={styles.retryBtn} activeOpacity={0.85}>
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!stats) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        {renderHeader()}
        <View style={styles.centerBox}>
          <Text style={styles.stateText}>No analytics data available yet.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const labels = stats.weeklyLabels || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const values =
    stats.weeklyRevenue && stats.weeklyRevenue.length > 0
      ? stats.weeklyRevenue
      : [0, 0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(...values, 1);
  const maxPopular =
    stats.popularItems && stats.popularItems.length > 0
      ? Math.max(...stats.popularItems.map((i) => i.count || 0), 1)
      : 1;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      {renderHeader()}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* KPI 2x2 Grid */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <View style={[styles.kpiIcon, { backgroundColor: theme.colors.partnerReadyLight }]}>
              <MaterialIcons name="today" size={20} color={theme.colors.partnerReady} />
            </View>
            <Text style={styles.kpiLabel}>Today's Revenue</Text>
            <Text style={styles.kpiValue}>₹{stats.todayRevenue || 0}</Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={[styles.kpiIcon, { backgroundColor: theme.colors.partnerInfoLight }]}>
              <MaterialIcons name="date-range" size={20} color={theme.colors.partnerInfo} />
            </View>
            <Text style={styles.kpiLabel}>This Week</Text>
            <Text style={styles.kpiValue}>₹{stats.thisWeekRevenue || 0}</Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={[styles.kpiIcon, { backgroundColor: theme.colors.partnerPrimaryLight }]}>
              <MaterialIcons name="calendar-month" size={20} color={theme.colors.partnerPrimaryDark} />
            </View>
            <Text style={styles.kpiLabel}>This Month</Text>
            <Text style={styles.kpiValue}>₹{stats.thisMonthRevenue || 0}</Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={[styles.kpiIcon, { backgroundColor: theme.colors.partnerPendingLight }]}>
              <MaterialIcons name="receipt-long" size={20} color={theme.colors.partnerPending} />
            </View>
            <Text style={styles.kpiLabel}>Total Orders</Text>
            <Text style={styles.kpiValue}>{stats.totalOrders || 0}</Text>
          </View>
        </View>

        {/* Weekly Revenue Bar Visual (Pure RN Views) */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Weekly Revenue</Text>
            <View style={styles.badgePill}>
              <Text style={styles.badgePillText}>Last 7 Days</Text>
            </View>
          </View>

          <View style={styles.chartArea}>
            {labels.map((label, idx) => {
              const val = Number(values[idx] || 0);
              const pct = Math.max(val > 0 ? Math.round((val / maxVal) * 100) : 4, 4);
              const isPeak = val > 0 && val === maxVal;
              return (
                <View key={`${label}-${idx}`} style={styles.barCol}>
                  <Text style={[styles.barValue, isPeak && { color: theme.colors.partnerPrimaryDark }]} numberOfLines={1}>
                    {val > 0 ? `₹${val}` : ''}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: `${pct}%`,
                          backgroundColor: isPeak
                            ? theme.colors.partnerPrimary
                            : val > 0
                            ? '#FDBA8C'
                            : '#EAEEF3',
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barDay, isPeak && { color: theme.colors.text, fontWeight: '800' }]}>
                    {label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Popular Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Popular Dishes</Text>
          {stats.popularItems && stats.popularItems.length > 0 ? (
            stats.popularItems.map((item, idx) => {
              const pct = Math.max(Math.round(((item.count || 0) / maxPopular) * 100), 6);
              return (
                <View key={idx} style={styles.popularItem}>
                  <View style={styles.popularTop}>
                    <View style={styles.rankBadge}>
                      <Text style={styles.rankText}>{idx + 1}</Text>
                    </View>
                    <Text style={styles.popularItemName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.popularItemCount}>{item.count} sold</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${pct}%` }]} />
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyInline}>
              <MaterialIcons name="restaurant-menu" size={28} color={theme.colors.textTertiary} />
              <Text style={styles.emptyInlineText}>No popular dishes recorded yet.</Text>
            </View>
          )}
        </View>

        {/* Lifetime Stats */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Lifetime Performance</Text>
          <View style={styles.statRow}>
            <View style={[styles.statIcon, { backgroundColor: theme.colors.partnerReadyLight }]}>
              <MaterialIcons name="account-balance-wallet" size={20} color={theme.colors.partnerReady} />
            </View>
            <Text style={styles.statLabel}>Lifetime Revenue</Text>
            <Text style={styles.statValue}>₹{stats.totalRevenue || 0}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.statRow}>
            <View style={[styles.statIcon, { backgroundColor: theme.colors.partnerInfoLight }]}>
              <MaterialIcons name="receipt" size={20} color={theme.colors.partnerInfo} />
            </View>
            <Text style={styles.statLabel}>Completed Orders</Text>
            <Text style={styles.statValue}>{stats.completedOrders ?? stats.totalOrders ?? 0}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.statRow}>
            <View style={[styles.statIcon, { backgroundColor: theme.colors.partnerPendingLight }]}>
              <MaterialIcons name="star" size={20} color={theme.colors.star} />
            </View>
            <Text style={styles.statLabel}>Average Rating</Text>
            <Text style={styles.statValue}>
              {stats.averageRating || 0} / 5 ({stats.totalRatings || 0})
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.partnerCanvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.partnerBorder,
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerCanvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: theme.colors.text,
  },
  headerSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  stateText: {
    marginTop: 12,
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  errorIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: theme.colors.partnerDangerLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 16,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: theme.colors.partnerPrimary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  kpiCard: {
    width: '48.2%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 16,
    marginBottom: 12,
    ...theme.shadow.sm,
  },
  kpiIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  kpiLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 18,
    marginBottom: 14,
    ...theme.shadow.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 14,
  },
  badgePill: {
    backgroundColor: theme.colors.partnerPrimaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 14,
  },
  badgePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 180,
    paddingTop: 10,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barValue: {
    fontSize: 9.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 6,
    minHeight: 14,
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    width: '56%',
    height: 124,
    borderRadius: 8,
    backgroundColor: '#F3F5F8',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barDay: {
    fontSize: 11.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 8,
  },
  popularItem: {
    marginBottom: 14,
  },
  popularTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  rankBadge: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
    fontVariant: ['tabular-nums'],
  },
  popularItemName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.text,
  },
  popularItemCount: {
    fontSize: 12.5,
    fontWeight: '800',
    color: theme.colors.partnerReady,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EEF1F4',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: theme.colors.partnerPrimary,
  },
  emptyInline: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  emptyInlineText: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },
  statIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F3F6',
    marginVertical: 4,
  },
});

export default SalesAnalyticsScreen;
