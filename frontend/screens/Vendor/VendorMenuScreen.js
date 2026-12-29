import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import apiService from '../../services/apiService';
import { useVendor } from '../../hooks/useVendor';
import { theme } from '../../utils/theme';

const VegMarker = ({ isVeg }) => {
  const color = isVeg ? theme.colors.veg : theme.colors.partnerDanger;
  return (
    <View style={[styles.vegOuter, { borderColor: color }]}>
      <View style={[styles.vegDot, { backgroundColor: color }]} />
    </View>
  );
};

const VendorMenuScreen = ({ route }) => {
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const navigation = useNavigation();
  const { vendorId, loading: vendorLoading } = useVendor();

  useEffect(() => {
    if (vendorId && !vendorLoading) {
      loadMenu();
    }
  }, [vendorId, vendorLoading]);

  const loadMenu = async (showSpinner = true) => {
    if (!vendorId) return;
    if (showSpinner) setLoading(true);
    try {
      const res = await apiService.getVendorMenu(vendorId);
      setMenu(res.data.data.menu || []);
    } catch (error) {
      console.error('Error loading menu:', error);
      setMenu([]);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadMenu(false);
    setRefreshing(false);
  };

  const categories = useMemo(() => {
    const base = ['All'];
    menu.forEach((item) => {
      if (item.category && !base.includes(item.category)) {
        base.push(item.category);
      }
    });
    return base;
  }, [menu]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.filter((item) => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        (item.name || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [menu, searchQuery, selectedCategory]);

  const inStockCount = useMemo(
    () => menu.filter((item) => item.isAvailable !== false).length,
    [menu]
  );

  const renderMenuItem = ({ item }) => {
    const available = item.isAvailable !== false;
    return (
      <View style={[styles.menuCard, !available && styles.menuCardOut]}>
        <View style={styles.thumbWrap}>
          {item.image && item.image.url ? (
            <Image
              source={{ uri: item.image.url }}
              style={styles.thumbImage}
              contentFit="cover"
              transition={180}
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={styles.thumbPlaceholder}>
              <MaterialIcons name="restaurant" size={26} color={theme.colors.textTertiary} />
            </View>
          )}
        </View>

        <View style={styles.cardBody}>
          <View style={styles.titleRow}>
            <VegMarker isVeg={item.isVeg !== false} />
            <Text style={styles.menuName} numberOfLines={1}>
              {item.name}
            </Text>
          </View>

          {item.category ? (
            <Text style={styles.categoryLabel} numberOfLines={1}>
              {item.category}
              {item.preparationTime ? ` • ${item.preparationTime} min` : ''}
            </Text>
          ) : null}

          {item.description ? (
            <Text style={styles.menuDesc} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}

          <View style={styles.footerRow}>
            <Text style={styles.menuPrice}>₹{item.price}</Text>
            <View
              style={[
                styles.stockPill,
                available ? styles.stockPillIn : styles.stockPillOut,
              ]}
            >
              <View
                style={[
                  styles.stockDot,
                  { backgroundColor: available ? theme.colors.partnerReady : theme.colors.partnerDanger },
                ]}
              />
              <Text
                style={[
                  styles.stockText,
                  { color: available ? theme.colors.partnerReady : theme.colors.partnerDanger },
                ]}
              >
                {available ? 'IN STOCK' : 'OUT OF STOCK'}
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  if (vendorLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.colors.partnerPrimary} />
          <Text style={styles.stateText}>Loading menu...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!vendorId) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.centerBox}>
          <Text style={styles.stateText}>Vendor not authenticated</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Crisp Light Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Menu Catalog</Text>
          <Text style={styles.headerSub}>
            {inStockCount} in stock • {menu.length} total dishes
          </Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => loadMenu(true)} activeOpacity={0.75}>
          <MaterialIcons name="refresh" size={21} color={theme.colors.partnerPrimaryDark} />
        </TouchableOpacity>
      </View>

      {/* Search & Category Pills */}
      <View style={styles.filterBar}>
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={20} color={theme.colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search dishes..."
            placeholderTextColor={theme.colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialIcons name="close" size={18} color={theme.colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catScroll}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => setSelectedCategory(cat)}
                activeOpacity={0.8}
              >
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.colors.partnerPrimary} />
          <Text style={styles.stateText}>Loading dishes...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredMenu}
          renderItem={renderMenuItem}
          keyExtractor={(item, idx) => item._id || item.id || `${idx}`}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.partnerPrimary}
              colors={[theme.colors.partnerPrimary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <MaterialIcons name="restaurant-menu" size={34} color={theme.colors.partnerPrimaryDark} />
              </View>
              <Text style={styles.emptyTitle}>
                {menu.length === 0 ? 'No dishes added yet' : 'No matching dishes'}
              </Text>
              <Text style={styles.emptySub}>
                {menu.length === 0
                  ? 'Tap below to add dishes and photos to your partner menu.'
                  : 'Try clearing your search or choosing another category.'}
              </Text>
            </View>
          }
        />
      )}

      {/* Floating Manage CTA */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('ManageMenu', { vendorId })}
        activeOpacity={0.88}
      >
        <MaterialIcons name="edit" size={18} color="#FFFFFF" />
        <Text style={styles.fabText}>Manage Menu</Text>
      </TouchableOpacity>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.partnerBorder,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.4,
  },
  headerSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterBar: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.partnerBorder,
    paddingTop: 10,
    paddingBottom: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.text,
    padding: 0,
  },
  catScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  catChipActive: {
    backgroundColor: theme.colors.partnerPrimaryLight,
    borderColor: theme.colors.partnerPrimary,
  },
  catChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  catChipTextActive: {
    color: theme.colors.partnerPrimaryDark,
    fontWeight: '800',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stateText: {
    marginTop: 12,
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  listContent: {
    padding: 16,
    paddingBottom: 92,
  },
  menuCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 12,
    marginBottom: 12,
    gap: 12,
    ...theme.shadow.sm,
  },
  menuCardOut: {
    opacity: 0.72,
  },
  thumbWrap: {
    width: 86,
    height: 86,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: theme.colors.partnerCanvas,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vegOuter: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  vegDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  menuName: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
    color: theme.colors.text,
  },
  categoryLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: theme.colors.textTertiary,
    marginTop: 2,
  },
  menuDesc: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    lineHeight: 17,
    marginTop: 3,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  menuPrice: {
    fontSize: 16.5,
    fontWeight: '900',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  stockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  stockPillIn: {
    backgroundColor: theme.colors.partnerReadyLight,
  },
  stockPillOut: {
    backgroundColor: theme.colors.partnerDangerLight,
  },
  stockDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  stockText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 32,
    alignItems: 'center',
    marginTop: 24,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: theme.colors.partnerPrimary,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 28,
    shadowColor: theme.colors.partnerPrimary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
    elevation: 6,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
});

export default VendorMenuScreen;
