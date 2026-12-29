import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  Modal,
  ActivityIndicator,
  ScrollView,
  Switch,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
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

const VendorMenuManagementScreen = ({ route }) => {
  const { vendorId, loading: vendorLoading } = useVendor();
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [form, setForm] = useState({
    name: '',
    description: '',
    price: '',
    category: 'Starters',
    isVeg: true,
    isAvailable: true,
    preparationTime: '15',
    addons: [],
  });

  // Valid categories from the backend model
  const validCategories = ['Starters', 'Main Course', 'Desserts', 'Beverages', 'Breads'];

  const navigation = useNavigation();

  useEffect(() => {
    if (vendorId && !vendorLoading) {
      fetchMenu();
    }
  }, [vendorId, vendorLoading]);

  const fetchMenu = async (showSpinner = true) => {
    if (!vendorId) return;
    if (showSpinner) setLoading(true);
    try {
      const res = await apiService.getVendorMenu(vendorId);
      setMenu(res.data.data.menu || []);
    } catch (err) {
      console.error('Error fetching menu:', err);
      Alert.alert('Error', 'Failed to fetch menu');
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchMenu(false);
    setRefreshing(false);
  };

  const handleInputChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const toggleItemAvailability = async (item) => {
    if (!vendorId || !item?._id) return;
    const nextAvailable = !item.isAvailable;
    setTogglingId(item._id);
    // Optimistic update
    setMenu((prev) =>
      prev.map((m) => (m._id === item._id ? { ...m, isAvailable: nextAvailable } : m))
    );
    try {
      await apiService.updateVendorMenuItem(vendorId, item._id, {
        name: item.name,
        description: item.description,
        price: Number(item.price),
        category: item.category,
        isVeg: item.isVeg,
        isAvailable: nextAvailable,
        preparationTime: Number(item.preparationTime || 15),
        addons: item.addons || [],
      });
    } catch (error) {
      console.error('Error toggling dish stock:', error);
      // Revert optimistic update
      setMenu((prev) =>
        prev.map((m) => (m._id === item._id ? { ...m, isAvailable: !nextAvailable } : m))
      );
      Alert.alert('Error', 'Could not update stock status. Please try again.');
    } finally {
      setTogglingId(null);
    }
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant camera roll permissions to select images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const selectedImage = result.assets[0];
        setImageFile({
          uri: selectedImage.uri,
          type: 'image/jpeg',
          name: `menu-item-${Date.now()}.jpg`,
        });
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const removeImage = () => {
    setImageFile(null);
  };

  const openAddModal = () => {
    setEditItem(null);
    setImageFile(null);
    setForm({
      name: '',
      description: '',
      price: '',
      category: 'Starters',
      isVeg: true,
      isAvailable: true,
      preparationTime: '15',
      addons: [],
    });
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setEditItem(item);
    setImageFile(null);
    setForm({
      name: item.name,
      description: item.description,
      price: String(item.price),
      category: item.category,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      preparationTime: String(item.preparationTime || 15),
      addons: item.addons || [],
    });
    setModalVisible(true);
  };

  const handleAddon = () => {
    setForm((prev) => ({
      ...prev,
      addons: [...(prev.addons || []), { name: '', price: '' }],
    }));
  };

  const updateAddon = (index, key, value) => {
    setForm((prev) => {
      const updatedAddons = [...(prev.addons || [])];
      updatedAddons[index] = { ...updatedAddons[index], [key]: value };
      return { ...prev, addons: updatedAddons };
    });
  };

  const removeAddon = (index) => {
    setForm((prev) => {
      const updatedAddons = [...(prev.addons || [])];
      updatedAddons.splice(index, 1);
      return { ...prev, addons: updatedAddons };
    });
  };

  const handleSubmit = async () => {
    if (!vendorId) {
      Alert.alert('Error', 'Vendor not authenticated');
      return;
    }

    if (!form.name.trim()) {
      Alert.alert('Error', 'Please enter a menu item name');
      return;
    }
    if (!form.description.trim()) {
      Alert.alert('Error', 'Please enter a description');
      return;
    }
    if (!form.price || isNaN(Number(form.price)) || Number(form.price) <= 0) {
      Alert.alert('Error', 'Please enter a valid price');
      return;
    }
    if (!form.category) {
      Alert.alert('Error', 'Please select a category');
      return;
    }

    try {
      const menuItemData = {
        name: form.name,
        description: form.description,
        price: Number(form.price),
        category: form.category,
        isVeg: form.isVeg,
        isAvailable: form.isAvailable,
        preparationTime: Number(form.preparationTime),
        addons: form.addons,
      };

      if (editItem) {
        await apiService.updateVendorMenuItem(vendorId, editItem._id, menuItemData, imageFile);
        Alert.alert('Success', 'Menu item updated');
      } else {
        await apiService.addVendorMenuItem(vendorId, menuItemData, imageFile);
        Alert.alert('Success', 'Menu item added');
      }
      setModalVisible(false);
      setImageFile(null);
      fetchMenu();
    } catch (error) {
      console.error('Error saving menu item:', error);
      let errorMessage = 'Failed to save menu item';
      if (error.response?.status === 401) {
        errorMessage = 'Authentication failed. Please login again.';
      } else if (error.response?.status === 400) {
        errorMessage = error.response.data?.message || 'Invalid data provided';
      } else if (error.response?.status === 500) {
        errorMessage = 'Server error. Please try again.';
      }
      Alert.alert('Error', errorMessage);
    }
  };

  const handleDelete = async (itemId) => {
    if (!vendorId) {
      Alert.alert('Error', 'Vendor not authenticated');
      return;
    }

    Alert.alert('Delete Dish', 'Are you sure you want to delete this menu item?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiService.deleteVendorMenuItem(vendorId, itemId);
            Alert.alert('Success', 'Menu item deleted');
            fetchMenu();
          } catch (error) {
            console.error('Error deleting menu item:', error);
            Alert.alert('Error', 'Failed to delete menu item');
          }
        },
      },
    ]);
  };

  const filterCategories = useMemo(() => {
    const cats = ['All', ...validCategories];
    menu.forEach((item) => {
      if (item.category && !cats.includes(item.category)) {
        cats.push(item.category);
      }
    });
    return cats;
  }, [menu]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.filter((item) => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesQ =
        !q ||
        (item.name || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [menu, searchQuery, selectedCategory]);

  const renderItem = ({ item }) => {
    const isAvailable = item.isAvailable !== false;
    return (
      <View style={[styles.menuCard, !isAvailable && styles.menuCardOut]}>
        <View style={styles.cardTopRow}>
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

          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <VegMarker isVeg={item.isVeg !== false} />
              <Text style={styles.menuName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.menuPrice}>₹{item.price}</Text>
            </View>

            <Text style={styles.menuCategory}>
              {item.category}
              {item.preparationTime ? ` • ${item.preparationTime} min` : ''}
            </Text>

            <Text style={styles.menuDescription} numberOfLines={2}>
              {item.description}
            </Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.cardBottomRow}>
          <View style={styles.stockToggleWrap}>
            <Switch
              value={isAvailable}
              onValueChange={() => toggleItemAvailability(item)}
              disabled={togglingId === item._id}
              trackColor={{ false: '#FECACA', true: '#BBF7D0' }}
              thumbColor={isAvailable ? theme.colors.partnerReady : theme.colors.partnerDanger}
            />
            <Text
              style={[
                styles.stockLabel,
                { color: isAvailable ? theme.colors.partnerReady : theme.colors.partnerDanger },
              ]}
            >
              {isAvailable ? 'In Stock' : 'Out of Stock'}
            </Text>
          </View>

          <View style={styles.actionPills}>
            <TouchableOpacity
              onPress={() => openEditModal(item)}
              style={styles.editPill}
              activeOpacity={0.8}
            >
              <MaterialIcons name="edit" size={16} color={theme.colors.partnerPrimaryDark} />
              <Text style={styles.editPillText}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleDelete(item._id)}
              style={styles.deletePill}
              activeOpacity={0.8}
            >
              <MaterialIcons name="delete-outline" size={18} color={theme.colors.partnerDanger} />
            </TouchableOpacity>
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
          <Text style={styles.stateText}>Loading...</Text>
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

      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Manage Menu</Text>
          <Text style={styles.subtitle}>{menu.length} dishes • One-tap stock control</Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => fetchMenu(true)} activeOpacity={0.75}>
          <MaterialIcons name="refresh" size={21} color={theme.colors.partnerPrimaryDark} />
        </TouchableOpacity>
      </View>

      {/* Search & Category Filters */}
      <View style={styles.filterBar}>
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={20} color={theme.colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search menu items..."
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
          {filterCategories.map((cat) => {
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
          keyExtractor={(item, idx) => item._id || item.id || `${idx}`}
          renderItem={renderItem}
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
                <MaterialIcons name="add-business" size={34} color={theme.colors.partnerPrimaryDark} />
              </View>
              <Text style={styles.emptyTitle}>
                {menu.length === 0 ? 'Your menu is empty' : 'No dishes match'}
              </Text>
              <Text style={styles.emptyText}>
                {menu.length === 0
                  ? 'Add your first dish with a mouth-watering photo and price.'
                  : 'Try a different category or search keyword.'}
              </Text>
            </View>
          }
        />
      )}

      {/* Floating + Add Dish Button */}
      <TouchableOpacity style={styles.fab} onPress={openAddModal} activeOpacity={0.88}>
        <MaterialIcons name="add" size={22} color="#FFFFFF" />
        <Text style={styles.fabText}>Add Dish</Text>
      </TouchableOpacity>

      {/* Bright Light-Theme Add / Edit Dish Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editItem ? 'Edit Dish' : 'Add New Dish'}</Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.closeBtn}
                activeOpacity={0.75}
              >
                <MaterialIcons name="close" size={22} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 18 }}
            >
              <Text style={styles.fieldLabel}>Dish Name</Text>
              <TextInput
                placeholder="e.g. Paneer Butter Masala"
                placeholderTextColor={theme.colors.textTertiary}
                value={form.name}
                onChangeText={(t) => handleInputChange('name', t)}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                placeholder="Short appetizing description..."
                placeholderTextColor={theme.colors.textTertiary}
                value={form.description}
                onChangeText={(t) => handleInputChange('description', t)}
                style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
                multiline
                numberOfLines={3}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Price (₹)</Text>
                  <TextInput
                    placeholder="220"
                    placeholderTextColor={theme.colors.textTertiary}
                    value={form.price}
                    onChangeText={(t) => handleInputChange('price', t)}
                    style={styles.input}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Prep Time (min)</Text>
                  <TextInput
                    placeholder="15"
                    placeholderTextColor={theme.colors.textTertiary}
                    value={form.preparationTime}
                    onChangeText={(t) => handleInputChange('preparationTime', t)}
                    style={styles.input}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* Category Selection */}
              <Text style={styles.fieldLabel}>Category</Text>
              <View style={styles.categoryRow}>
                {validCategories.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryBtn,
                      form.category === cat && styles.categoryBtnSelected,
                    ]}
                    onPress={() => handleInputChange('category', cat)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.categoryBtnText,
                        form.category === cat && styles.categoryBtnTextSelected,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Veg / Non-Veg Segmented Control */}
              <Text style={styles.fieldLabel}>Food Type</Text>
              <View style={styles.vegToggleRow}>
                <TouchableOpacity
                  style={[
                    styles.vegChoice,
                    form.isVeg && {
                      backgroundColor: theme.colors.partnerReadyLight,
                      borderColor: theme.colors.partnerReady,
                    },
                  ]}
                  onPress={() => handleInputChange('isVeg', true)}
                  activeOpacity={0.8}
                >
                  <VegMarker isVeg={true} />
                  <Text
                    style={[
                      styles.vegChoiceText,
                      form.isVeg && { color: theme.colors.partnerReady, fontWeight: '800' },
                    ]}
                  >
                    Pure Veg
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.vegChoice,
                    !form.isVeg && {
                      backgroundColor: theme.colors.partnerDangerLight,
                      borderColor: theme.colors.partnerDanger,
                    },
                  ]}
                  onPress={() => handleInputChange('isVeg', false)}
                  activeOpacity={0.8}
                >
                  <VegMarker isVeg={false} />
                  <Text
                    style={[
                      styles.vegChoiceText,
                      !form.isVeg && { color: theme.colors.partnerDanger, fontWeight: '800' },
                    ]}
                  >
                    Non-Veg
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Availability Switch */}
              <View style={styles.switchCard}>
                <View>
                  <Text style={styles.switchTitle}>In Stock & Available</Text>
                  <Text style={styles.switchSub}>Customers can order this dish right away</Text>
                </View>
                <Switch
                  value={form.isAvailable}
                  onValueChange={(val) => handleInputChange('isAvailable', val)}
                  trackColor={{ false: '#FECACA', true: '#BBF7D0' }}
                  thumbColor={form.isAvailable ? theme.colors.partnerReady : theme.colors.partnerDanger}
                />
              </View>

              {/* Image Upload Section */}
              <Text style={styles.fieldLabel}>Dish Photo</Text>
              {imageFile ? (
                <View style={styles.imagePreviewCard}>
                  <Image
                    source={{ uri: imageFile.uri }}
                    style={styles.imagePreview}
                    contentFit="cover"
                    transition={180}
                    cachePolicy="memory-disk"
                  />
                  <TouchableOpacity
                    style={styles.removeImageBtn}
                    onPress={removeImage}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons name="delete-outline" size={16} color={theme.colors.partnerDanger} />
                    <Text style={styles.removeImageBtnText}>Remove Photo</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={styles.imagePickerBtn} onPress={pickImage} activeOpacity={0.8}>
                  <MaterialIcons name="add-a-photo" size={20} color={theme.colors.partnerPrimaryDark} />
                  <Text style={styles.imagePickerBtnText}>
                    {editItem?.image?.url ? 'Replace Dish Photo' : 'Upload Dish Photo'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Add-ons Section */}
              <View style={styles.addonHeaderRow}>
                <Text style={[styles.fieldLabel, { marginTop: 0, marginBottom: 0 }]}>Add-ons</Text>
                <TouchableOpacity onPress={handleAddon} style={styles.addAddonChip} activeOpacity={0.8}>
                  <MaterialIcons name="add" size={15} color={theme.colors.partnerPrimaryDark} />
                  <Text style={styles.addAddonText}>Add Option</Text>
                </TouchableOpacity>
              </View>

              {form.addons &&
                form.addons.map((addon, idx) => (
                  <View key={idx} style={styles.addonRow}>
                    <TextInput
                      style={[styles.input, { flex: 2, marginBottom: 0 }]}
                      placeholder="Addon name"
                      placeholderTextColor={theme.colors.textTertiary}
                      value={addon.name}
                      onChangeText={(t) => updateAddon(idx, 'name', t)}
                    />
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0 }]}
                      placeholder="₹"
                      placeholderTextColor={theme.colors.textTertiary}
                      keyboardType="numeric"
                      value={String(addon.price)}
                      onChangeText={(t) => updateAddon(idx, 'price', t)}
                    />
                    <TouchableOpacity
                      onPress={() => removeAddon(idx)}
                      style={styles.addonDeleteBtn}
                      activeOpacity={0.8}
                    >
                      <MaterialIcons name="close" size={18} color={theme.colors.partnerDanger} />
                    </TouchableOpacity>
                  </View>
                ))}

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalVisible(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} activeOpacity={0.85}>
                  <MaterialIcons name="check" size={18} color="#FFFFFF" />
                  <Text style={styles.submitBtnText}>{editItem ? 'Save Changes' : 'Add Dish'}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.4,
  },
  subtitle: {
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
    paddingBottom: 96,
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 12,
    marginBottom: 12,
    ...theme.shadow.sm,
  },
  menuCardOut: {
    opacity: 0.78,
  },
  cardTopRow: {
    flexDirection: 'row',
    gap: 12,
  },
  thumbWrap: {
    width: 78,
    height: 78,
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
  cardInfo: {
    flex: 1,
  },
  nameRow: {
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
  menuPrice: {
    fontSize: 15.5,
    fontWeight: '900',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  menuCategory: {
    fontSize: 11.5,
    fontWeight: '600',
    color: theme.colors.textTertiary,
    marginTop: 2,
  },
  menuDescription: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    lineHeight: 17,
    marginTop: 4,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F3F6',
    marginVertical: 10,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stockToggleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stockLabel: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  actionPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.partnerPrimaryLight,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  editPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  deletePill: {
    backgroundColor: theme.colors.partnerDangerLight,
    padding: 7,
    borderRadius: 10,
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
  emptyText: {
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
    gap: 6,
    backgroundColor: theme.colors.partnerPrimary,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 28,
    shadowColor: theme.colors.partnerPrimary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.34,
    shadowRadius: 10,
    elevation: 6,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    maxHeight: '90%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D5DBE3',
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: theme.colors.text,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.partnerCanvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14.5,
    color: theme.colors.text,
    fontWeight: '500',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    backgroundColor: theme.colors.partnerCanvas,
  },
  categoryBtnSelected: {
    backgroundColor: theme.colors.partnerPrimaryLight,
    borderColor: theme.colors.partnerPrimary,
  },
  categoryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  categoryBtnTextSelected: {
    color: theme.colors.partnerPrimaryDark,
    fontWeight: '800',
  },
  vegToggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  vegChoice: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  vegChoiceText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    padding: 13,
    borderRadius: 14,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.text,
  },
  switchSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  imagePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.partnerPrimaryLight,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#FDBA8C',
    paddingVertical: 14,
    borderRadius: 14,
  },
  imagePickerBtnText: {
    color: theme.colors.partnerPrimaryDark,
    fontWeight: '800',
    fontSize: 14,
  },
  imagePreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.colors.partnerCanvas,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  imagePreview: {
    width: 64,
    height: 64,
    borderRadius: 10,
  },
  removeImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.partnerDangerLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  removeImageBtnText: {
    color: theme.colors.partnerDanger,
    fontSize: 13,
    fontWeight: '700',
  },
  addonHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },
  addAddonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.partnerPrimaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  addAddonText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  addonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  addonDeleteBtn: {
    width: 38,
    height: 42,
    borderRadius: 10,
    backgroundColor: theme.colors.partnerDangerLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 8,
  },
  cancelBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  submitBtn: {
    flex: 1.6,
    height: 50,
    borderRadius: 14,
    backgroundColor: theme.colors.partnerPrimary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    shadowColor: theme.colors.partnerPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});

export default VendorMenuManagementScreen;
