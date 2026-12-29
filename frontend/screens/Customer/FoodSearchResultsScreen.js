import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Animated,
  ActivityIndicator,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../utils/theme';
import foodService from '../../services/foodService';

const QUICK_SUGGESTIONS = ['Biryani', 'Thali', 'Paneer', 'Momos', 'Pizza', 'Dosa'];

const FoodSearchResultsScreen = ({ route, navigation }) => {
  const { dishName: initialDishName = '', image } = route.params || {};
  const [activeQuery, setActiveQuery] = useState(initialDishName);
  const [searchInput, setSearchInput] = useState(initialDishName);
  const [restaurants, setRestaurants] = useState([]);
  const [filteredRestaurants, setFilteredRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('rating');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    fetchRestaurantsByDish(initialDishName, !!route.params?.isGlobalSearch);

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 420,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const fetchRestaurantsByDish = async (query, isGlobal = false) => {
    try {
      setLoading(true);
      let response;
      if (isGlobal) {
        response = await foodService.searchFoods(query);
      } else {
        response = await foodService.getRestaurantsByDish(query);
      }

      if (response.success) {
        const sorted = sortRestaurants(response.data || [], sortBy);
        setRestaurants(sorted);
        setFilteredRestaurants(sorted);
      }
    } catch (error) {
      console.error('Error fetching restaurants:', error);
      Alert.alert('Error', 'Failed to load restaurants');
    } finally {
      setLoading(false);
    }
  };

  const sortRestaurants = (data, sortType) => {
    const sorted = [...data];

    switch (sortType) {
      case 'rating':
        return sorted.sort((a, b) => (b.rating || 4.0) - (a.rating || 4.0));
      case 'delivery':
        return sorted.sort(
          (a, b) => (parseInt(a.deliveryTime) || 30) - (parseInt(b.deliveryTime) || 30)
        );
      case 'price':
        return sorted.sort((a, b) => (a.minOrder || 100) - (b.minOrder || 100));
      case 'offers':
        return sorted.sort((a, b) => (b.offer ? 1 : 0) - (a.offer ? 1 : 0));
      default:
        return sorted;
    }
  };

  const handleSort = (type) => {
    setSortBy(type);
    const sorted = sortRestaurants(restaurants, type);
    setFilteredRestaurants(sorted);
  };

  const handleSubmitSearch = (overrideTerm) => {
    const q = (typeof overrideTerm === 'string' ? overrideTerm : searchInput).trim();
    if (!q) return;
    setSearchInput(q);
    setActiveQuery(q);
    fetchRestaurantsByDish(q, true);
  };

  const renderRestaurantCard = ({ item }) => {
    const ratingVal = Number(item.rating || 4.2).toFixed(1);
    const delTime = item.deliveryTime ? `${item.deliveryTime} MINS` : '25-30 MINS';

    return (
      <TouchableOpacity
        style={styles.restaurantCard}
        onPress={() =>
          navigation.navigate('RestaurantMenu', {
            restaurantId: item._id,
            restaurantName: item.name,
            restaurant: item,
          })
        }
        activeOpacity={0.9}
      >
        {/* Restaurant Hero Image */}
        <View style={styles.imageContainer}>
          {item.image ? (
            <Image
              source={{ uri: item.image }}
              style={styles.restaurantImage}
              contentFit="cover"
              transition={180}
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={styles.placeholderImage}>
              <MaterialIcons name="restaurant" size={42} color={theme.colors.textTertiary} />
            </View>
          )}

          <LinearGradient
            colors={['transparent', 'rgba(15, 23, 42, 0.72)']}
            style={styles.imageOverlay}
          />

          {/* Offer badge */}
          <View style={styles.offerPillWrap}>
            <MaterialIcons name="local-offer" size={11} color="#FFFFFF" />
            <Text style={styles.offerPillText}>
              {item.offer ? `${item.offer}% OFF UP TO ₹100` : 'ITEMS AT ₹59 • EXTRA 15% OFF'}
            </Text>
          </View>

          {/* Delivery Time Chip */}
          <View style={styles.deliveryBadge}>
            <MaterialIcons name="schedule" size={12} color={theme.colors.text} />
            <Text style={styles.deliveryBadgeText}>{delTime}</Text>
          </View>
        </View>

        {/* Restaurant Details */}
        <View style={styles.infoContainer}>
          <View style={styles.titleRow}>
            <Text style={styles.restaurantName} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.ratingBadge}>
              <MaterialIcons name="star" size={12} color="#FFFFFF" />
              <Text style={styles.ratingText}>{ratingVal}</Text>
            </View>
          </View>

          <Text style={styles.cuisine} numberOfLines={1}>
            {item.cuisine || 'North Indian, Fast Food'} • {item.address || 'Local Market'}
          </Text>

          <View style={styles.cardFooter}>
            <View style={styles.metaRow}>
              <MaterialIcons name="delivery-dining" size={16} color={theme.colors.textSecondary} />
              <Text style={styles.metaText}>
                {item.deliveryFee ? `₹${item.deliveryFee} Delivery` : 'Free Delivery'}
              </Text>
              <Text style={styles.metaDot}>•</Text>
              <Text style={styles.metaText}>Min ₹{item.minOrder || 100}</Text>
            </View>

            <View style={styles.viewMenuBtn}>
              <Text style={styles.viewMenuBtnText}>Menu</Text>
              <MaterialIcons name="chevron-right" size={16} color={theme.colors.primary} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderSortChip = (label, value, icon) => {
    const active = sortBy === value;
    return (
      <TouchableOpacity
        key={value}
        style={[styles.sortChip, active && styles.sortChipActive]}
        onPress={() => handleSort(value)}
        activeOpacity={0.8}
      >
        <MaterialIcons
          name={icon}
          size={14}
          color={active ? theme.colors.primary : theme.colors.textSecondary}
        />
        <Text style={[styles.sortChipText, active && styles.sortChipTextActive]}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Sticky White Search Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>

        <View style={styles.searchPill}>
          <MaterialIcons name="search" size={19} color={theme.colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search dishes or kitchens..."
            placeholderTextColor={theme.colors.textTertiary}
            value={searchInput}
            onChangeText={setSearchInput}
            onSubmitEditing={() => handleSubmitSearch()}
            returnKeyType="search"
          />
          {searchInput.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchInput('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons name="close" size={18} color={theme.colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        {image ? (
          <Image
            source={{ uri: image }}
            style={styles.headerDishThumb}
            contentFit="cover"
            transition={180}
            cachePolicy="memory-disk"
          />
        ) : null}
      </View>

      {/* Horizontal Filter / Sort Chips */}
      <View style={styles.sortBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortBar}
        >
          {renderSortChip('Ratings 4.0+', 'rating', 'star')}
          {renderSortChip('Fast Delivery', 'delivery', 'bolt')}
          {renderSortChip('Offers', 'offers', 'local-offer')}
          {renderSortChip('Under ₹150', 'price', 'currency-rupee')}
        </ScrollView>
      </View>

      {/* Sub-count banner */}
      {!loading && filteredRestaurants.length > 0 && (
        <View style={styles.countBar}>
          <Text style={styles.countText}>
            <Text style={styles.countBold}>{filteredRestaurants.length}</Text>{' '}
            kitchen{filteredRestaurants.length !== 1 ? 's' : ''} serving{' '}
            <Text style={styles.countBold}>"{activeQuery}"</Text>
          </Text>
        </View>
      )}

      {/* Main List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Finding the best kitchens...</Text>
        </View>
      ) : filteredRestaurants.length > 0 ? (
        <Animated.View
          style={[
            styles.listContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <FlatList
            data={filteredRestaurants}
            keyExtractor={(item) => String(item._id || item.id)}
            renderItem={renderRestaurantCard}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        </Animated.View>
      ) : (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <MaterialIcons name="search-off" size={34} color={theme.colors.primary} />
            </View>
            <Text style={styles.emptyText}>No kitchens found for "{activeQuery}"</Text>
            <Text style={styles.emptySubtext}>
              Try a broader dish name or tap a popular craving below
            </Text>

            <View style={styles.suggestionRow}>
              {QUICK_SUGGESTIONS.map((term) => (
                <TouchableOpacity
                  key={term}
                  style={styles.suggestionPill}
                  onPress={() => handleSubmitSearch(term)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.suggestionText}>{term}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.backHomeBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.85}
            >
              <Text style={styles.backHomeBtnText}>Go Back</Text>
            </TouchableOpacity>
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
    gap: 10,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.canvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.canvas,
    borderRadius: theme.borderRadius.round,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
    padding: 0,
  },
  headerDishThumb: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
  },

  sortBarWrap: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
  },
  sortBar: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: theme.borderRadius.round,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  sortChipActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  sortChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  sortChipTextActive: {
    color: theme.colors.primaryDark,
    fontWeight: '800',
  },

  countBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  countText: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  countBold: {
    color: theme.colors.text,
    fontWeight: '800',
  },

  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 14,
  },

  restaurantCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    ...theme.shadow.sm,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 162,
    backgroundColor: '#F1F3F6',
  },
  restaurantImage: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F1F3F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 62,
  },
  offerPillWrap: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(12, 131, 31, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  offerPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  deliveryBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.96)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    ...theme.shadow.sm,
  },
  deliveryBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: theme.colors.text,
  },

  infoContainer: {
    padding: 14,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  restaurantName: {
    fontSize: 16.5,
    fontWeight: '800',
    color: theme.colors.text,
    flex: 1,
    marginRight: 8,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.martPrimary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cuisine: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 4,
    fontWeight: '500',
  },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  metaDot: {
    color: theme.colors.textTertiary,
    fontSize: 12,
  },
  viewMenuBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  viewMenuBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: theme.colors.primaryDark,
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

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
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
  emptyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyText: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.text,
    textAlign: 'center',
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
  backHomeBtn: {
    marginTop: 18,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 12,
  },
  backHomeBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});

export default FoodSearchResultsScreen;
