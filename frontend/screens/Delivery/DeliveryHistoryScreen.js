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

const DeliveryHistoryScreen = ({ navigation }) => {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deliveryId, setDeliveryId] = useState(null);

  useEffect(() => {
    loadDeliveryPersonData();
  }, []);

  useEffect(() => {
    if (deliveryId) {
      loadDeliveryHistory();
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

  const loadDeliveryHistory = async () => {
    try {
      const response = await apiService.getDeliveryOrders(deliveryId);
      const orders = response.data?.data || [];

      // Filter completed deliveries
      const completedDeliveries = orders
        .filter((order) => order.status === 'Delivered')
        .map((order) => ({
          id: order._id,
          date: new Date(order.actualDeliveryTime || order.updatedAt).toLocaleDateString(),
          rawDate: new Date(order.actualDeliveryTime || order.updatedAt),
          order: order.orderId,
          status: 'Completed',
          amount: order.totalAmount || 0,
          customerName: order.customerInfo?.name || 'Customer',
        }))
        .sort((a, b) => b.rawDate - a.rawDate);

      setDeliveries(completedDeliveries);
    } catch (error) {
      console.error('Error loading delivery history:', error);
      setDeliveries([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDeliveryHistory();
    setRefreshing(false);
  };

  const summary = useMemo(() => {
    const totalValue = deliveries.reduce((acc, d) => acc + (d.amount || 0), 0);
    const byDate = {};
    deliveries.forEach((d) => {
      byDate[d.date] = (byDate[d.date] || 0) + 1;
    });
    const recentBars = Object.entries(byDate)
      .slice(0, 6)
      .reverse()
      .map(([label, count]) => ({ label, count }));
    const maxCount = recentBars.reduce((m, b) => Math.max(m, b.count), 1);
    return {
      totalValue: Math.round(totalValue),
      count: deliveries.length,
      recentBars,
      maxCount,
    };
  }, [deliveries]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.riderPrimary} />
          <Text style={styles.loadingText}>Loading delivery history...</Text>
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
              <Text style={styles.heroEyebrow}>COMPLETED DELIVERIES</Text>
              <Text style={styles.heroBigValue}>{summary.count}</Text>
            </View>
            <View style={styles.heroIconWrap}>
              <MaterialIcons name="done-all" size={28} color={theme.colors.riderPrimary} />
            </View>
          </View>
          <View style={styles.heroMetaRow}>
            <Text style={styles.heroMetaLabel}>Total Order Value Handled</Text>
            <Text style={styles.heroMetaValue}>₹{summary.totalValue}</Text>
          </View>
        </View>
      </View>

      {/* Pure-RN-View Mini Visual Breakdown Bars */}
      {summary.recentBars.length > 0 && (
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Recent Trips by Day</Text>
          <View style={styles.barsRow}>
            {summary.recentBars.map((bar) => {
              const pct = Math.max(12, Math.round((bar.count / summary.maxCount) * 100));
              return (
                <View key={bar.label} style={styles.barCol}>
                  <Text style={styles.barCountText}>{bar.count}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { height: `${pct}%` }]} />
                  </View>
                  <Text style={styles.barDateLabel} numberOfLines={1}>
                    {bar.label.slice(0, 5)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <Text style={styles.sectionTitle}>Completed Trip Log</Text>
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
          <Text style={styles.headerTitle}>Delivery History</Text>
          <Text style={styles.headerSubtitle}>{summary.count} completed orders</Text>
        </View>
      </View>

      <FlatList
        data={deliveries}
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
            <View style={styles.cardIconWrap}>
              <MaterialIcons name="local-shipping" size={22} color={theme.colors.riderPrimary} />
            </View>
            <View style={styles.cardMiddle}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.orderId}>#{item.order}</Text>
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>{item.status}</Text>
                </View>
              </View>
              <Text style={styles.customer} numberOfLines={1}>
                {item.customerName}
              </Text>
              <Text style={styles.date}>{item.date}</Text>
            </View>
            <Text style={styles.amount}>₹{item.amount}</Text>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons name="local-shipping" size={40} color={theme.colors.riderPrimary} />
            </View>
            <Text style={styles.emptyTitle}>No delivery history yet</Text>
            <Text style={styles.emptyText}>
              Completed deliveries will show up here with full trip summaries.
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
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  headerContent: {
    padding: 16,
    paddingBottom: 6,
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
    marginBottom: 12,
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
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F6F7F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  heroMetaLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  heroMetaValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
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
  chartTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 14,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 110,
    gap: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.riderPrimaryDark,
    marginBottom: 4,
  },
  barTrack: {
    width: '68%',
    height: 70,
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
    fontSize: 10.5,
    fontWeight: '700',
    color: '#6B7280',
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 10,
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
  cardIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: theme.colors.riderPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardMiddle: {
    flex: 1,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  orderId: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  statusPill: {
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: theme.colors.riderPrimaryDark,
  },
  customer: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },
  date: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 2,
  },
  amount: {
    fontSize: 16,
    fontWeight: '900',
    color: theme.colors.riderPrimaryDark,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 50,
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

export default DeliveryHistoryScreen;
