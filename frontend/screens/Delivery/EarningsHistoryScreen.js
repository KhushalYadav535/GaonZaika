import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from '../../services/apiService';
import { theme } from '../../utils/theme';

const EarningsHistoryScreen = ({ navigation }) => {
  const [earnings, setEarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deliveryId, setDeliveryId] = useState(null);

  useEffect(() => {
    loadDeliveryPersonData();
  }, []);

  useEffect(() => {
    if (deliveryId) {
      loadEarningsHistory();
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

  const loadEarningsHistory = async () => {
    try {
      const response = await apiService.getDeliveryOrders(deliveryId);
      const orders = response.data?.data || [];

      // Filter delivered orders and calculate earnings
      const deliveredOrders = orders.filter((order) => order.status === 'Delivered');

      // Group by date and calculate daily earnings
      const earningsByDate = deliveredOrders.reduce((acc, order) => {
        const date = new Date(order.actualDeliveryTime || order.updatedAt).toLocaleDateString();
        const commission = order.totalAmount * 0.1; // 10% commission

        if (acc[date]) {
          acc[date].amount += commission;
          acc[date].deliveries += 1;
        } else {
          acc[date] = {
            id: date,
            date: date,
            amount: commission,
            deliveries: 1,
          };
        }

        return acc;
      }, {});

      const earningsList = Object.values(earningsByDate)
        .map((earning) => ({
          ...earning,
          amount: Math.round(earning.amount),
        }))
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      setEarnings(earningsList);
    } catch (error) {
      console.error('Error loading earnings history:', error);
      setEarnings([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadEarningsHistory();
    setRefreshing(false);
  };

  const totals = useMemo(() => {
    const totalAmount = earnings.reduce((s, e) => s + e.amount, 0);
    const totalTrips = earnings.reduce((s, e) => s + e.deliveries, 0);
    const avgPerTrip = totalTrips > 0 ? Math.round(totalAmount / totalTrips) : 0;
    const recent = earnings.slice(0, 7).reverse();
    const maxAmount = recent.reduce((m, e) => Math.max(m, e.amount), 1);
    return { totalAmount, totalTrips, avgPerTrip, recent, maxAmount };
  }, [earnings]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.riderPrimary} />
          <Text style={styles.loadingText}>Loading earnings...</Text>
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

  const renderHeader = () => (
    <View style={styles.headerContent}>
      {/* Summary Hero Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroStripe} />
        <View style={styles.heroBody}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroEyebrow}>TOTAL EARNINGS</Text>
              <Text style={styles.heroBigValue}>₹{totals.totalAmount}</Text>
            </View>
            <View style={styles.heroIconWrap}>
              <MaterialIcons
                name="account-balance-wallet"
                size={28}
                color={theme.colors.riderPrimary}
              />
            </View>
          </View>

          <View style={styles.heroStatsRow}>
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLabel}>Total Trips</Text>
              <Text style={styles.heroStatValue}>{totals.totalTrips}</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLabel}>Active Days</Text>
              <Text style={styles.heroStatValue}>{earnings.length}</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLabel}>Avg / Trip</Text>
              <Text style={[styles.heroStatValue, { color: theme.colors.riderPrimaryDark }]}>
                ₹{totals.avgPerTrip}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Pure-RN-View Mini Visual Breakdown Bars (Last 7 Days) */}
      <View style={styles.chartCard}>
        <View style={styles.chartHeaderRow}>
          <Text style={styles.chartTitle}>Daily Payout Breakdown</Text>
          <Text style={styles.chartSubtitle}>Last 7 active days</Text>
        </View>

        {totals.recent.length > 0 ? (
          <View style={styles.barsRow}>
            {totals.recent.map((entry) => {
              const pct = Math.max(12, Math.round((entry.amount / totals.maxAmount) * 100));
              return (
                <View key={entry.id} style={styles.barCol}>
                  <Text style={styles.barValueText}>₹{entry.amount}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { height: `${pct}%` }]} />
                  </View>
                  <Text style={styles.barDateLabel} numberOfLines={1}>
                    {entry.date.substring(0, 5)}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.noChartData}>
            <Text style={styles.noChartText}>Complete deliveries to view your daily bar chart</Text>
          </View>
        )}
      </View>

      <Text style={styles.subtitle}>Payout History</Text>
    </View>
  );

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
          <Text style={styles.headerTitle}>Earnings History</Text>
          <Text style={styles.headerSub}>10% commission per delivered order</Text>
        </View>
      </View>

      <FlatList
        data={earnings}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.colors.riderPrimary]}
            tintColor={theme.colors.riderPrimary}
          />
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.walletIconWrap}>
              <MaterialIcons name="payments" size={22} color={theme.colors.riderPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.date}>{item.date}</Text>
              <Text style={styles.deliveries}>
                {item.deliveries} {item.deliveries === 1 ? 'delivery' : 'deliveries'} completed
              </Text>
            </View>
            <View style={styles.payoutBadge}>
              <Text style={styles.amount}>₹{item.amount}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons
                name="account-balance-wallet"
                size={40}
                color={theme.colors.riderPrimary}
              />
            </View>
            <Text style={styles.emptyTitle}>No earnings history yet</Text>
            <Text style={styles.emptyText}>
              Your daily payouts will appear here after you complete orders.
            </Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      />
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
  headerContent: {
    padding: 16,
    paddingBottom: 8,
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
    marginBottom: 14,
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
    marginTop: 2,
  },
  heroIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F6F7F9',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  heroStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  heroStatLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    marginBottom: 2,
  },
  heroStatValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  heroStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E6EAEF',
  },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    padding: 16,
    marginBottom: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  chartSubtitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#6B7280',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 138,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barValueText: {
    fontSize: 10,
    fontWeight: '800',
    color: theme.colors.riderPrimaryDark,
    marginBottom: 4,
  },
  barTrack: {
    width: '66%',
    height: 92,
    backgroundColor: '#ECFBF4',
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    backgroundColor: theme.colors.riderPrimary,
    borderRadius: 8,
  },
  barDateLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6B7280',
    marginTop: 6,
  },
  noChartData: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  noChartText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    gap: 12,
  },
  walletIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  date: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  deliveries: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 2,
  },
  payoutBadge: {
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  amount: {
    fontSize: 16,
    fontWeight: '900',
    color: theme.colors.riderPrimaryDark,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 28,
  },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  emptyText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
});

export default EarningsHistoryScreen;
