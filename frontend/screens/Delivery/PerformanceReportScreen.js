import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from '../../services/apiService';
import { theme } from '../../utils/theme';

const PerformanceReportScreen = ({ navigation }) => {
  const [stats, setStats] = useState({
    totalDeliveries: 0,
    avgRating: 0,
    bestDay: 'N/A',
    bestEarnings: 0,
    totalEarnings: 0,
    completionRate: 0,
  });
  const [breakdown, setBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deliveryId, setDeliveryId] = useState(null);

  useEffect(() => {
    loadDeliveryPersonData();
  }, []);

  useEffect(() => {
    if (deliveryId) {
      loadPerformanceStats();
    }
  }, [deliveryId]);

  const loadDeliveryPersonData = async () => {
    try {
      const deliveryData = await AsyncStorage.getItem('deliveryData');
      if (deliveryData) {
        const parsedData = JSON.parse(deliveryData);
        setDeliveryId(parsedData.id);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error loading delivery person data:', error);
      setLoading(false);
    }
  };

  const loadPerformanceStats = async () => {
    try {
      const response = await apiService.getDeliveryOrders(deliveryId);
      const orders = response.data?.data || [];

      // Filter delivered orders
      const deliveredOrders = orders.filter((order) => order.status === 'Delivered');

      // Calculate total deliveries
      const totalDeliveries = deliveredOrders.length;
      const completionRate =
        orders.length > 0 ? Math.round((totalDeliveries / orders.length) * 100) : 0;

      // Calculate average rating (if available)
      const ratedOrders = deliveredOrders.filter((order) => order.rating);
      const avgRating =
        ratedOrders.length > 0
          ? (
              ratedOrders.reduce((sum, order) => sum + order.rating, 0) / ratedOrders.length
            ).toFixed(1)
          : 0;

      // Find best day (highest earnings in a single day)
      const earningsByDate = deliveredOrders.reduce((acc, order) => {
        const date = new Date(order.actualDeliveryTime || order.updatedAt).toLocaleDateString();
        const commission = order.totalAmount * 0.1; // 10% commission

        if (acc[date]) {
          acc[date].amount += commission;
          acc[date].trips += 1;
        } else {
          acc[date] = { amount: commission, trips: 1 };
        }

        return acc;
      }, {});

      let bestDay = 'N/A';
      let bestEarnings = 0;
      let totalEarnings = 0;

      Object.entries(earningsByDate).forEach(([date, entry]) => {
        totalEarnings += entry.amount;
        if (entry.amount > bestEarnings) {
          bestEarnings = entry.amount;
          bestDay = date;
        }
      });

      const recentBars = Object.entries(earningsByDate)
        .map(([date, entry]) => ({ date, amount: Math.round(entry.amount), trips: entry.trips }))
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5);

      setBreakdown(recentBars);
      setStats({
        totalDeliveries,
        avgRating: parseFloat(avgRating),
        bestDay,
        bestEarnings: Math.round(bestEarnings),
        totalEarnings: Math.round(totalEarnings),
        completionRate,
      });
    } catch (error) {
      console.error('Error loading performance stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPerformanceStats();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.riderPrimary} />
          <Text style={styles.loadingText}>Loading performance...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!deliveryId) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.loadingContainer}>
          <MaterialIcons name="person-off" size={52} color="#6B7280" />
          <Text style={styles.loadingText}>Delivery person not authenticated</Text>
        </View>
      </SafeAreaView>
    );
  }

  const maxBarAmount = breakdown.reduce((m, b) => Math.max(m, b.amount), 1);
  const ratingPercent = stats.avgRating > 0 ? Math.min(100, (stats.avgRating / 5) * 100) : 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <View style={styles.topHeader}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.8}
        >
          <MaterialIcons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Performance Report</Text>
          <Text style={styles.headerSub}>Ratings, completion & best earnings</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.colors.riderPrimary]}
            tintColor={theme.colors.riderPrimary}
          />
        }
      >
        {/* Summary Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroStripe} />
          <View style={styles.heroBody}>
            <View style={styles.heroTopRow}>
              <View>
                <Text style={styles.heroEyebrow}>BEST SINGLE-DAY EARNINGS</Text>
                <Text style={styles.heroBigValue}>₹{stats.bestEarnings}</Text>
                <Text style={styles.heroSubDate}>
                  {stats.bestDay !== 'N/A' ? `Achieved on ${stats.bestDay}` : 'No completed days yet'}
                </Text>
              </View>
              <View style={styles.heroIconWrap}>
                <MaterialIcons name="emoji-events" size={30} color={theme.colors.riderPrimary} />
              </View>
            </View>
          </View>
        </View>

        {/* 2x2 Metrics Bento */}
        <View style={styles.bentoGrid}>
          <View style={styles.bentoRow}>
            <View style={styles.bentoCard}>
              <View style={[styles.bentoIconWrap, { backgroundColor: '#EFF6FF' }]}>
                <MaterialIcons name="local-shipping" size={22} color="#2563EB" />
              </View>
              <Text style={styles.bentoValue}>{stats.totalDeliveries}</Text>
              <Text style={styles.bentoLabel}>Total Deliveries</Text>
            </View>

            <View style={styles.bentoCard}>
              <View style={[styles.bentoIconWrap, { backgroundColor: '#FFFBEB' }]}>
                <MaterialIcons name="star" size={22} color="#D97706" />
              </View>
              <Text style={styles.bentoValue}>{stats.avgRating || '—'}</Text>
              <Text style={styles.bentoLabel}>Average Rating</Text>
            </View>
          </View>

          <View style={styles.bentoRow}>
            <View style={styles.bentoCard}>
              <View style={[styles.bentoIconWrap, { backgroundColor: '#ECFBF4' }]}>
                <MaterialIcons name="event" size={22} color={theme.colors.riderPrimary} />
              </View>
              <Text style={[styles.bentoValue, { fontSize: 18 }]} numberOfLines={1}>
                {stats.bestDay}
              </Text>
              <Text style={styles.bentoLabel}>Best Day</Text>
            </View>

            <View style={styles.bentoCard}>
              <View style={[styles.bentoIconWrap, { backgroundColor: '#ECFBF4' }]}>
                <MaterialIcons
                  name="account-balance-wallet"
                  size={22}
                  color={theme.colors.riderPrimary}
                />
              </View>
              <Text style={[styles.bentoValue, { color: theme.colors.riderPrimaryDark }]}>
                ₹{stats.totalEarnings}
              </Text>
              <Text style={styles.bentoLabel}>Lifetime Payout</Text>
            </View>
          </View>
        </View>

        {/* Pure-RN-View Quality Bars */}
        <View style={styles.breakdownCard}>
          <Text style={styles.cardTitle}>Quality Benchmarks</Text>

          <View style={styles.progressItem}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>Completion Rate</Text>
              <Text style={styles.progressValue}>{stats.completionRate}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${stats.completionRate}%`,
                    backgroundColor: theme.colors.riderPrimary,
                  },
                ]}
              />
            </View>
          </View>

          <View style={[styles.progressItem, { marginBottom: 0 }]}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>Customer Rating Score</Text>
              <Text style={styles.progressValue}>
                {stats.avgRating > 0 ? `${stats.avgRating} / 5.0` : 'No ratings yet'}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${ratingPercent}%`, backgroundColor: '#F59E0B' },
                ]}
              />
            </View>
          </View>
        </View>

        {/* Pure-RN-View Daily Breakdown Bars */}
        <View style={styles.breakdownCard}>
          <Text style={styles.cardTitle}>Top Recent Days</Text>
          {breakdown.length > 0 ? (
            <View style={styles.dayRows}>
              {breakdown.map((row) => {
                const widthPct = Math.max(8, Math.round((row.amount / maxBarAmount) * 100));
                return (
                  <View key={row.date} style={styles.dayRow}>
                    <View style={styles.dayLabelRow}>
                      <Text style={styles.dayDate}>{row.date}</Text>
                      <Text style={styles.dayAmount}>
                        ₹{row.amount}{' '}
                        <Text style={styles.dayTrips}>
                          ({row.trips} {row.trips === 1 ? 'trip' : 'trips'})
                        </Text>
                      </Text>
                    </View>
                    <View style={styles.dayBarTrack}>
                      <View style={[styles.dayBarFill, { width: `${widthPct}%` }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyMini}>
              <MaterialIcons name="insights" size={32} color="#9CA3AF" />
              <Text style={styles.emptyMiniText}>
                Complete deliveries to unlock your daily performance breakdown.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.riderCanvas,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E6EAEF',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F3F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4B5563',
    marginTop: 12,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  heroStripe: {
    width: 6,
    backgroundColor: theme.colors.riderPrimary,
  },
  heroBody: {
    flex: 1,
    padding: 18,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.8,
  },
  heroBigValue: {
    fontSize: 34,
    fontWeight: '900',
    color: theme.colors.riderPrimary,
    marginTop: 4,
  },
  heroSubDate: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#4B5563',
    marginTop: 2,
  },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bentoGrid: {
    gap: 10,
    marginBottom: 14,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  bentoCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  bentoIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  bentoValue: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
  },
  bentoLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    marginTop: 2,
  },
  breakdownCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    padding: 16,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 14,
  },
  progressItem: {
    marginBottom: 14,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
  },
  progressValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
  },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: '#F1F3F6',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  dayRows: {
    gap: 12,
  },
  dayRow: {
    gap: 5,
  },
  dayLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayDate: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  dayAmount: {
    fontSize: 13.5,
    fontWeight: '900',
    color: theme.colors.riderPrimaryDark,
  },
  dayTrips: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  dayBarTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: '#ECFBF4',
    overflow: 'hidden',
  },
  dayBarFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: theme.colors.riderPrimary,
  },
  emptyMini: {
    alignItems: 'center',
    paddingVertical: 18,
    gap: 8,
  },
  emptyMiniText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 19,
  },
});

export default PerformanceReportScreen;
