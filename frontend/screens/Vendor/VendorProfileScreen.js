import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Modal,
  TextInput,
  StatusBar,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useVendor } from '../../hooks/useVendor';
import BusinessHoursModal from './BusinessHoursModal';
import RestaurantLocationModal from './RestaurantLocationModal';
import apiService from '../../services/apiService';
import pushNotificationApi from '../../services/pushNotificationApi';
import { theme } from '../../utils/theme';

const VendorProfileScreen = ({ navigation }) => {
  const {
    vendorData,
    vendorName,
    vendorEmail,
    vendorPhone,
    restaurant,
    clearVendorData,
    reloadVendorData,
    loading: vendorLoading,
  } = useVendor();

  const [localRestaurant, setLocalRestaurant] = useState(restaurant || {});
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [editRestaurantVisible, setEditRestaurantVisible] = useState(false);
  const [editHoursVisible, setEditHoursVisible] = useState(false);
  const [editLocationVisible, setEditLocationVisible] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [profile, setProfile] = useState({
    name: vendorName || 'Vendor Name',
    email: vendorEmail || 'vendor@example.com',
    phone: vendorPhone || '+91 98765 43210',
  });

  useEffect(() => {
    if (restaurant) {
      setLocalRestaurant(restaurant);
    }
  }, [restaurant]);

  useEffect(() => {
    setProfile({
      name: vendorName || 'Vendor Name',
      email: vendorEmail || 'vendor@example.com',
      phone: vendorPhone || '+91 98765 43210',
    });
  }, [vendorName, vendorEmail, vendorPhone]);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await pushNotificationApi.removePushToken();
          } catch (err) {
            console.error('Error removing push token on logout:', err);
          }
          await clearVendorData();
          navigation.reset({
            index: 0,
            routes: [{ name: 'RoleSelection' }],
          });
        },
      },
    ]);
  };

  const pickRestaurantImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant camera roll permissions to select images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        await uploadRestaurantImage(result.assets[0]);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const uploadRestaurantImage = async (selectedImage) => {
    if (!vendorData?.id) {
      Alert.alert('Error', 'Vendor data not found');
      return;
    }

    setUploadingImage(true);
    try {
      const imageFile = {
        uri: selectedImage.uri,
        type: 'image/jpeg',
        name: `restaurant-${Date.now()}.jpg`,
      };

      const response = await apiService.uploadRestaurantImage(vendorData.id, imageFile);
      if (response.data.success) {
        Alert.alert('Success', 'Restaurant image updated successfully!');
        if (reloadVendorData) reloadVendorData();
      } else {
        Alert.alert('Error', response.data.message || 'Failed to upload image');
      }
    } catch (error) {
      console.error('Error uploading restaurant image:', error);
      Alert.alert('Error', 'Failed to upload image. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };

  const removeRestaurantImage = async () => {
    if (!vendorData?.id) {
      Alert.alert('Error', 'Vendor data not found');
      return;
    }

    Alert.alert('Remove Image', 'Are you sure you want to remove the restaurant image?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setUploadingImage(true);
          try {
            const response = await apiService.deleteRestaurantImage(vendorData.id);
            if (response.data.success) {
              Alert.alert('Success', 'Restaurant image removed successfully!');
              setLocalRestaurant((prev) => ({ ...prev, image: null }));
              if (reloadVendorData) reloadVendorData();
            } else {
              Alert.alert('Error', response.data.message || 'Failed to remove image');
            }
          } catch (error) {
            console.error('Error removing restaurant image:', error);
            Alert.alert('Error', 'Failed to remove image. Please try again.');
          } finally {
            setUploadingImage(false);
          }
        },
      },
    ]);
  };

  const [securityVisible, setSecurityVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const mockNotifications = [
    { id: 1, text: 'Order #1234 has been placed.' },
    { id: 2, text: 'Menu item "Paneer Tikka" is out of stock.' },
    { id: 3, text: 'You received a new review.' },
  ];

  const [helpVisible, setHelpVisible] = useState(false);

  const handleSaveLocation = async (locationData) => {
    try {
      setSavingLocation(true);
      if (!vendorData?.id) {
        Alert.alert('Error', 'Vendor data not found');
        return;
      }

      const response = await apiService.updateVendorRestaurantLocation(vendorData.id, locationData);
      if (response.data.success) {
        Alert.alert('Success', 'Restaurant location updated successfully!');
        setLocalRestaurant((prev) => ({
          ...prev,
          address: { ...(prev?.address || {}), fullAddress: locationData.address },
          location: { coordinates: [locationData.longitude, locationData.latitude] },
        }));
      } else {
        Alert.alert('Error', response.data.message || 'Failed to update location');
      }
    } catch (error) {
      console.error('Error saving location:', error);
      Alert.alert('Error', 'Failed to save location. Please try again.');
    } finally {
      setSavingLocation(false);
    }
  };

  const activeRestaurant = localRestaurant || restaurant || {};

  const renderSettingRow = ({ icon, iconBg, iconColor, label, sub, onPress, isLast, danger }) => (
    <TouchableOpacity
      style={[styles.menuItem, isLast && { borderBottomWidth: 0 }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={[styles.menuIconWrap, { backgroundColor: iconBg }]}>
        <MaterialIcons name={icon} size={20} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.menuText, danger && { color: theme.colors.partnerDanger }]}>
          {label}
        </Text>
        {sub ? <Text style={styles.menuSub} numberOfLines={1}>{sub}</Text> : null}
      </View>
      <MaterialIcons name="chevron-right" size={20} color={theme.colors.textTertiary} />
    </TouchableOpacity>
  );

  if (vendorLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.colors.partnerPrimary} />
          <Text style={styles.loadingText}>Loading partner profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!vendorData) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />
        <View style={styles.centerBox}>
          <Text style={styles.loadingText}>Vendor not authenticated</Text>
        </View>
      </SafeAreaView>
    );
  }

  const addressLabel = activeRestaurant?.address?.fullAddress
    ? activeRestaurant.address.fullAddress
    : activeRestaurant?.address?.street
    ? [
        activeRestaurant.address.street,
        activeRestaurant.address.city,
        activeRestaurant.address.state,
        activeRestaurant.address.pincode,
      ]
        .filter(Boolean)
        .join(', ')
    : 'Location not set yet';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF2E5" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Warm Saffron Header Band + Identity Card */}
        <LinearGradient colors={theme.gradients.partnerHeader} style={styles.topGradient}>
          <View style={styles.identityCard}>
            <View style={styles.identityRow}>
              <View style={styles.avatarContainer}>
                {activeRestaurant?.image ? (
                  <Image
                    source={{ uri: activeRestaurant.image }}
                    style={styles.restaurantImage}
                    contentFit="cover"
                    transition={180}
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <MaterialIcons name="storefront" size={38} color={theme.colors.partnerPrimaryDark} />
                )}
                {uploadingImage && (
                  <View style={styles.uploadingOverlay}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  </View>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <View style={styles.partnerBadge}>
                  <MaterialIcons name="verified" size={12} color={theme.colors.partnerReady} />
                  <Text style={styles.partnerBadgeText}>VERIFIED PARTNER</Text>
                </View>
                <Text style={styles.name} numberOfLines={1}>
                  {activeRestaurant?.name || 'My Restaurant'}
                </Text>
                <Text style={styles.owner} numberOfLines={1}>
                  Owner: {vendorName || 'Partner'}
                </Text>
              </View>
            </View>

            <View style={styles.contactStrip}>
              <View style={styles.contactItem}>
                <MaterialIcons name="mail-outline" size={14} color={theme.colors.textSecondary} />
                <Text style={styles.contactText} numberOfLines={1}>
                  {vendorEmail || 'Not set'}
                </Text>
              </View>
              <View style={styles.contactItem}>
                <MaterialIcons name="phone" size={14} color={theme.colors.textSecondary} />
                <Text style={styles.contactText} numberOfLines={1}>
                  {vendorPhone || 'Not set'}
                </Text>
              </View>
            </View>

            <View style={styles.imageActions}>
              <TouchableOpacity
                style={styles.imageActionButton}
                onPress={pickRestaurantImage}
                disabled={uploadingImage}
                activeOpacity={0.8}
              >
                <MaterialIcons name="photo-camera" size={16} color={theme.colors.partnerPrimaryDark} />
                <Text style={styles.imageActionText}>
                  {activeRestaurant?.image ? 'Change Photo' : 'Add Restaurant Photo'}
                </Text>
              </TouchableOpacity>

              {activeRestaurant?.image && (
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={removeRestaurantImage}
                  disabled={uploadingImage}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="delete-outline" size={16} color={theme.colors.partnerDanger} />
                  <Text style={styles.removeButtonText}>Remove</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </LinearGradient>

        {/* Address Preview Strip */}
        <TouchableOpacity
          style={styles.locationCard}
          onPress={() => setEditLocationVisible(true)}
          activeOpacity={0.82}
        >
          <View style={styles.locIconWrap}>
            <MaterialIcons name="location-on" size={20} color={theme.colors.partnerPrimaryDark} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.locLabel}>Kitchen Address</Text>
            <Text style={styles.locAddress} numberOfLines={2}>
              {addressLabel}
            </Text>
            {activeRestaurant?.location?.coordinates &&
              activeRestaurant.location.coordinates.length === 2 && (
                <Text style={styles.coordinatesText}>
                  {activeRestaurant.location.coordinates[1].toFixed(5)},{' '}
                  {activeRestaurant.location.coordinates[0].toFixed(5)}
                </Text>
              )}
          </View>
          <Text style={styles.editPinText}>{savingLocation ? '...' : 'Edit'}</Text>
        </TouchableOpacity>

        {/* Restaurant Settings */}
        <Text style={styles.sectionTitle}>Restaurant Operations</Text>
        <View style={styles.groupCard}>
          {renderSettingRow({
            icon: 'schedule',
            iconBg: theme.colors.partnerPendingLight,
            iconColor: theme.colors.partnerPending,
            label: 'Business Hours',
            sub:
              activeRestaurant?.hours?.open && activeRestaurant?.hours?.close
                ? `${activeRestaurant.hours.open} – ${activeRestaurant.hours.close}`
                : 'Set opening & closing hours',
            onPress: () => setEditHoursVisible(true),
          })}
          {renderSettingRow({
            icon: 'location-on',
            iconBg: theme.colors.partnerDangerLight,
            iconColor: theme.colors.partnerDanger,
            label: 'Restaurant Location',
            sub: 'Update GPS pin & full address',
            onPress: () => setEditLocationVisible(true),
          })}
          {renderSettingRow({
            icon: 'restaurant-menu',
            iconBg: theme.colors.partnerReadyLight,
            iconColor: theme.colors.partnerReady,
            label: 'Manage Menu',
            sub: 'Prices, photos & stock status',
            onPress: () => navigation.navigate('Menu'),
          })}
          {renderSettingRow({
            icon: 'edit',
            iconBg: theme.colors.partnerPrimaryLight,
            iconColor: theme.colors.partnerPrimaryDark,
            label: 'Edit Restaurant Info',
            sub: 'Name & basic store details',
            onPress: () => setEditRestaurantVisible(true),
            isLast: true,
          })}
        </View>

        {/* Growth & Analytics */}
        <Text style={styles.sectionTitle}>Growth & Performance</Text>
        <View style={styles.groupCard}>
          {renderSettingRow({
            icon: 'insights',
            iconBg: theme.colors.partnerInfoLight,
            iconColor: theme.colors.partnerInfo,
            label: 'Sales Analytics',
            sub: 'Weekly revenue & top dishes',
            onPress: () => navigation.navigate('SalesAnalytics'),
          })}
          {renderSettingRow({
            icon: 'local-offer',
            iconBg: theme.colors.partnerPrimaryLight,
            iconColor: theme.colors.partnerPrimaryDark,
            label: 'Offers & Coupons',
            sub: 'Create discounts for customers',
            onPress: () => navigation.navigate('VendorOffers'),
          })}
          {renderSettingRow({
            icon: 'star',
            iconBg: '#FFF8E6',
            iconColor: theme.colors.gold,
            label: 'Reviews & Ratings',
            sub: 'Read customer feedback',
            onPress: () => navigation.navigate('ReviewsRatings'),
          })}
          {renderSettingRow({
            icon: 'receipt-long',
            iconBg: theme.colors.partnerReadyLight,
            iconColor: theme.colors.partnerReady,
            label: 'Order History',
            sub: 'Live & past orders',
            onPress: () => navigation.navigate('Orders'),
            isLast: true,
          })}
        </View>

        {/* Account & Support */}
        <Text style={styles.sectionTitle}>Account & Support</Text>
        <View style={styles.groupCard}>
          {renderSettingRow({
            icon: 'person',
            iconBg: '#F1F3F6',
            iconColor: theme.colors.textSecondary,
            label: 'Edit Profile',
            sub: 'Owner name, email & phone',
            onPress: () => setEditProfileVisible(true),
          })}
          {renderSettingRow({
            icon: 'notifications',
            iconBg: theme.colors.partnerInfoLight,
            iconColor: theme.colors.partnerInfo,
            label: 'Notifications',
            sub: 'Recent partner alerts',
            onPress: () => setNotificationsVisible(true),
          })}
          {renderSettingRow({
            icon: 'security',
            iconBg: theme.colors.partnerPendingLight,
            iconColor: theme.colors.partnerPending,
            label: 'Security Settings',
            sub: 'Update your password',
            onPress: () => setSecurityVisible(true),
          })}
          {renderSettingRow({
            icon: 'help-outline',
            iconBg: theme.colors.partnerPrimaryLight,
            iconColor: theme.colors.partnerPrimaryDark,
            label: 'Help & Support',
            sub: 'Partner care & FAQs',
            onPress: () => navigation.navigate('Help'),
            isLast: true,
          })}
        </View>

        {/* Soft-Red Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.85}>
          <MaterialIcons name="logout" size={20} color={theme.colors.partnerDanger} />
          <Text style={styles.logoutText}>Logout from Partner App</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={editProfileVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditProfileVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={styles.input}
              value={profile.name}
              onChangeText={(text) => setProfile({ ...profile, name: text })}
              placeholder="Full Name"
              placeholderTextColor={theme.colors.textTertiary}
            />
            <Text style={styles.inputLabel}>Email</Text>
            <TextInput
              style={styles.input}
              value={profile.email}
              onChangeText={(text) => setProfile({ ...profile, email: text })}
              placeholder="Email"
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="email-address"
            />
            <Text style={styles.inputLabel}>Phone</Text>
            <TextInput
              style={styles.input}
              value={profile.phone}
              onChangeText={(text) => setProfile({ ...profile, phone: text })}
              placeholder="Phone"
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="phone-pad"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setEditProfileVisible(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setEditProfileVisible(false)}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit Restaurant Modal */}
      <Modal
        visible={editRestaurantVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditRestaurantVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>Edit Restaurant Info</Text>
            <Text style={styles.inputLabel}>Restaurant Name</Text>
            <TextInput
              style={styles.input}
              value={activeRestaurant?.name || ''}
              onChangeText={(text) =>
                setLocalRestaurant((prev) => ({ ...(prev || {}), name: text }))
              }
              placeholder="Restaurant Name"
              placeholderTextColor={theme.colors.textTertiary}
            />
            <Text style={styles.inputLabel}>Business Hours</Text>
            <TextInput
              style={[styles.input, { color: theme.colors.textSecondary }]}
              value={
                activeRestaurant?.hours?.open && activeRestaurant?.hours?.close
                  ? `${activeRestaurant.hours.open} - ${activeRestaurant.hours.close}`
                  : 'Not set'
              }
              editable={false}
              placeholder="Business Hours"
              placeholderTextColor={theme.colors.textTertiary}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setEditRestaurantVisible(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setEditRestaurantVisible(false)}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Business Hours Modal */}
      <BusinessHoursModal
        visible={editHoursVisible}
        onClose={() => setEditHoursVisible(false)}
        hours={activeRestaurant?.hours || {}}
        onSave={(hours) => setLocalRestaurant((prev) => ({ ...(prev || {}), hours }))}
      />

      {/* Restaurant Location Modal */}
      <RestaurantLocationModal
        visible={editLocationVisible}
        onClose={() => setEditLocationVisible(false)}
        onSave={handleSaveLocation}
        vendorId={vendorData?.id}
      />

      {/* Security Settings Modal */}
      <Modal
        visible={securityVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setSecurityVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>Change Password</Text>
            <Text style={styles.inputLabel}>Current Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Current Password"
              placeholderTextColor={theme.colors.textTertiary}
              secureTextEntry
            />
            <Text style={styles.inputLabel}>New Password</Text>
            <TextInput
              style={styles.input}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="New Password"
              placeholderTextColor={theme.colors.textTertiary}
              secureTextEntry
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => {
                  setSecurityVisible(false);
                  setPassword('');
                  setNewPassword('');
                }}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setSecurityVisible(false);
                  setPassword('');
                  setNewPassword('');
                }}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        visible={notificationsVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setNotificationsVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>Partner Alerts</Text>
            {mockNotifications.map((n) => (
              <View key={n.id} style={styles.notifRow}>
                <View style={styles.notifIcon}>
                  <MaterialIcons
                    name="notifications"
                    size={18}
                    color={theme.colors.partnerPrimaryDark}
                  />
                </View>
                <Text style={styles.notifText}>{n.text}</Text>
              </View>
            ))}
            <TouchableOpacity
              onPress={() => setNotificationsVisible(false)}
              style={[styles.saveBtn, { marginTop: 14, flex: 0 }]}
            >
              <Text style={styles.saveBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Help & Support Modal */}
      <Modal
        visible={helpVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setHelpVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>Help & Support</Text>
            <Text style={styles.helpSub}>For any queries or issues, contact us at:</Text>
            <Text style={styles.helpEmail}>support@gaonzaika.com</Text>
            <Text style={styles.helpFaqTitle}>Quick FAQs</Text>
            <Text style={styles.helpFaq}>• How to add a menu item?</Text>
            <Text style={styles.helpFaq}>• How to check order status?</Text>
            <Text style={styles.helpFaq}>• How to update restaurant info?</Text>
            <TouchableOpacity
              onPress={() => setHelpVisible(false)}
              style={[styles.saveBtn, { marginTop: 18, flex: 0 }]}
            >
              <Text style={styles.saveBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.partnerCanvas,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 12,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  topGradient: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  identityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 18,
    ...theme.shadow.sm,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarContainer: {
    width: 76,
    height: 76,
    borderRadius: 20,
    backgroundColor: theme.colors.partnerPrimaryLight,
    borderWidth: 1,
    borderColor: '#FFD9B8',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  restaurantImage: {
    width: '100%',
    height: '100%',
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  partnerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: theme.colors.partnerReadyLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 5,
  },
  partnerBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: theme.colors.partnerReady,
    letterSpacing: 0.4,
  },
  name: {
    fontSize: 20,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -0.3,
  },
  owner: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.partnerPrimaryDark,
    marginTop: 2,
  },
  contactStrip: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F3F6',
    gap: 5,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  contactText: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    fontWeight: '500',
    flex: 1,
  },
  imageActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  imageActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerPrimaryLight,
    borderWidth: 1,
    borderColor: '#FFD9B8',
  },
  imageActionText: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  removeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerDangerLight,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  removeButtonText: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.partnerDanger,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 14,
    gap: 12,
    ...theme.shadow.sm,
  },
  locIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  locLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: theme.colors.textTertiary,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  locAddress: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.text,
    lineHeight: 18,
  },
  coordinatesText: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  editPinText: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.textTertiary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 8,
  },
  groupCard: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    paddingHorizontal: 14,
    ...theme.shadow.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F6',
    gap: 12,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.text,
  },
  menuSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.partnerDangerLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginHorizontal: 16,
    marginTop: 24,
    height: 52,
    borderRadius: 16,
  },
  logoutText: {
    color: theme.colors.partnerDanger,
    fontSize: 15,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D5DBE3',
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 6,
    marginTop: 6,
  },
  input: {
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    borderRadius: 12,
    paddingHorizontal: 13,
    height: 46,
    fontSize: 14.5,
    color: theme.colors.text,
    marginBottom: 8,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  saveBtn: {
    flex: 1.4,
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerPrimary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F6',
  },
  notifIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifText: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.text,
    fontWeight: '500',
  },
  helpSub: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
  helpEmail: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
    marginBottom: 14,
  },
  helpFaqTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 6,
  },
  helpFaq: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
});

export default VendorProfileScreen;
