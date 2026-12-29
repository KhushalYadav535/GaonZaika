import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Animated,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../utils/theme';
import foodService from '../../services/foodService';

const QUICK_SUGGESTIONS = ['Biryani', 'Paneer', 'Pizza', 'Momos', 'Thali', 'Dosa'];

const FoodBrowseScreen = ({ navigation }) => {
  const [foodCategories, setFoodCategories] = useState([]);
  const [popularDishes, setPopularDishes] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [filteredDishes, setFilteredDishes] = useState([]);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    fetchFoodCategories();
    fetchPopularDishes();

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const fetchFoodCategories = async () => {
    try {
      const response = await foodService.getCategories();
      if (response.success) {
        setFoodCategories(['All', ...response.data]);
      }
    } catch (error) {
      console.error('Error fetching food categories:', error);
      setFoodCategories(['All', 'Starters', 'Main Course', 'Desserts', 'Beverages', 'Breads']);
    }
  };

  const fetchPopularDishes = async () => {
    try {
      setLoading(true);
      const response = await foodService.getPopularFoods();
      if (response.success) {
        setPopularDishes(response.data);
        setFilteredDishes(response.data);
      }
    } catch (error) {
      console.error('Error fetching popular dishes:', error);
      setPopularDishes([]);
    } finally {
      setLoading(false);
    }
  };

  const filterDishes = () => {
    let filtered = popularDishes;

    if (selectedCategory !== 'All') {
      filtered = filtered.filter(dish => dish.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(
        dish =>
          dish.name.toLowerCase().includes(query) ||
          (dish.description && dish.description.toLowerCase().includes(query))
      );
    }

    setFilteredDishes(filtered);
  };

  useEffect(() => {
    filterDishes();
  }, [selectedCategory, searchQuery, popularDishes]);

  const renderFoodItem = ({ item }) => {
    const ratingVal = item.rating ? Number(item.rating).toFixed(1) : null;
    const deliveryLabel = item.deliveryTime ? `${item.deliveryTime}m` : '25-30m';

    return (
      <TouchableOpacity
        style={styles.foodCard}
        onPress={() =>
          navigation.navigate('FoodSearchResults', {
            dishName: item.name,
            category: item.category,
            image: item.image,
          })
        }
        activeOpacity={0.88}
      >
        <View style={styles.foodImageWrapper}>
          {item.image ? (
            <Image
              source={{ uri: item.image }}
              style={styles.foodImage}
              contentFit="cover"
              transition={180}
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={styles.foodImagePlaceholder}>
              <MaterialIcons name="fastfood" size={38} color={theme.colors.primary} />
            </View>
          )}

          {/* Delivery time chip */}
          <View style={styles.etaChip}>
            <MaterialIcons name="schedule" size={11} color={theme.colors.text} />
            <Text style={styles.etaChipText}>{deliveryLabel}</Text>
          </View>

          {/* Offer badge when present */}
          {item.offer ? (
            <View style={styles.offerBadge}>
              <Text style={styles.offerBadgeText}>{item.offer}% OFF</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.foodInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.foodName} numberOfLines={2}>
              {item.name}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.foodCategory} numberOfLines={1}>
              {item.category}
            </Text>
            {ratingVal ? (
              <View style={styles.ratingPill}>
                <MaterialIcons name="star" size={11} color="#FFFFFF" />
                <Text style={styles.ratingPillText}>{ratingVal}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.cardFooter}>
            <View style={styles.priceTag}>
              <Text style={styles.priceText}>₹{item.minPrice || 100}</Text>
            </View>
            <View style={styles.restaurantCount}>
              <MaterialIcons name="storefront" size={13} color={theme.colors.primary} />
              <Text style={styles.countText}>{item.restaurantCount || 5}+ kitchens</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderCategoryChip = ({ item }) => {
    const active = selectedCategory === item;
    return (
      <TouchableOpacity
        style={[styles.categoryChip, active && styles.selectedCategoryChip]}
        onPress={() => setSelectedCategory(item)}
        activeOpacity={0.8}
      >
        <Text
          style={[
            styles.categoryChipText,
            active && styles.selectedCategoryChipText,
          ]}
        >
          {item}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Sticky White Search Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          {navigation?.canGoBack?.() ? (
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backBtn}
              activeOpacity={0.8}
            >
              <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
            </TouchableOpacity>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Browse Dishes</Text>
            <Text style={styles.headerSubtitle}>
              Discover popular dishes from nearby kitchens
            </Text>
          </View>
          <View style={styles.headerIconTile}>
            <MaterialIcons name="restaurant-menu" size={20} color={theme.colors.primary} />
          </View>
        </View>

        <View style={styles.searchContainer}>
          <MaterialIcons name="search" size={20} color={theme.colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search biryani, momos, paneer..."
            placeholderTextColor={theme.colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons name="close" size={19} color={theme.colors.primary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Category Chips */}
      <Animated.View
        style={[
          styles.categoryContainer,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <FlatList
          data={foodCategories}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item}
          renderItem={renderCategoryChip}
          contentContainerStyle={styles.categoryListContent}
        />
      </Animated.View>

      {/* Results Counter */}
      {!loading && filteredDishes.length > 0 && (
        <View style={styles.resultsCounter}>
          <Text style={styles.resultsText}>
            {selectedCategory === 'All' ? 'Popular dishes' : selectedCategory} ·{' '}
            <Text style={styles.resultsCountBold}>
              {filteredDishes.length} dish{filteredDishes.length !== 1 ? 'es' : ''}
            </Text>
          </Text>
        </View>
      )}

      {/* Food Items Grid */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading delicious dishes...</Text>
        </View>
      ) : filteredDishes.length > 0 ? (
        <Animated.View style={[styles.gridContainer, { opacity: fadeAnim }]}>
          <FlatList
            data={filteredDishes}
            numColumns={2}
            keyExtractor={(item) => String(item._id)}
            renderItem={renderFoodItem}
            columnWrapperStyle={styles.columnWrapper}
            contentContainerStyle={styles.gridContent}
            showsVerticalScrollIndicator={false}
          />
        </Animated.View>
      ) : (
        <View style={styles.emptyWrap}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons name="search-off" size={34} color={theme.colors.primary} />
            </View>
            <Text style={styles.emptyText}>No dishes found</Text>
            <Text style={styles.emptySubtext}>
              Try clearing your filter or explore one of these crowd favorites
            </Text>

            <View style={styles.suggestionRow}>
              {QUICK_SUGGESTIONS.map((term) => (
                <TouchableOpacity
                  key={term}
                  style={styles.suggestionPill}
                  onPress={() => {
                    setSelectedCategory('All');
                    setSearchQuery(term);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.suggestionText}>{term}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {(searchQuery.length > 0 || selectedCategory !== 'All') && (
              <TouchableOpacity
                style={styles.resetBtn}
                onPress={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.resetBtnText}>Show All Dishes</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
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
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.canvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  headerIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.canvas,
    borderRadius: theme.borderRadius.round,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.text,
    fontWeight: '600',
    padding: 0,
  },

  categoryContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
  },
  categoryListContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: theme.borderRadius.round,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  selectedCategoryChip: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  selectedCategoryChipText: {
    color: theme.colors.primaryDark,
    fontWeight: '800',
  },

  resultsCounter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  resultsText: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  resultsCountBold: {
    color: theme.colors.text,
    fontWeight: '800',
  },

  gridContainer: {
    flex: 1,
  },
  gridContent: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 24,
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },

  foodCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    overflow: 'hidden',
    ...theme.shadow.sm,
  },
  foodImageWrapper: {
    width: '100%',
    height: 136,
    backgroundColor: theme.colors.primaryLight,
    position: 'relative',
  },
  foodImage: {
    width: '100%',
    height: '100%',
  },
  foodImagePlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryLight,
  },
  etaChip: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  etaChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: theme.colors.text,
  },
  offerBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: theme.colors.martPrimary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  offerBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },

  foodInfo: {
    padding: 11,
  },
  nameRow: {
    minHeight: 34,
  },
  foodName: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.text,
    lineHeight: 17,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 9,
    gap: 6,
  },
  foodCategory: {
    flex: 1,
    fontSize: 11.5,
    color: theme.colors.textTertiary,
    fontWeight: '600',
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: theme.colors.martPrimary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  priceTag: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  priceText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  restaurantCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  countText: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },

  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 24,
    alignItems: 'center',
    ...theme.shadow.sm,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.text,
  },
  emptySubtext: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 19,
  },
  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
  },
  suggestionPill: {
    backgroundColor: theme.colors.canvas,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    borderRadius: theme.borderRadius.round,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  suggestionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  resetBtn: {
    marginTop: 18,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 12,
  },
  resetBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});

export default FoodBrowseScreen;
