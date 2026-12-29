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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import apiService from '../../services/apiService';
import pushNotificationApi from '../../services/pushNotificationApi';
import { removeSecureToken } from '../../services/secureStorage';
import { theme } from '../../utils/theme';

const DeliveryProfileScreen = ({ navigation }) => {
  // Profile state
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [profile, setProfile] = useState({
    name: 'Amit Kumar',
    email: 'amit.kumar@example.com',
    phone: '+91 98765 43210',
    vehicle: 'DL-01-AB-1234',
    address: '',
  });
  const [rating, setRating] = useState(null);
  const [quickStats, setQuickStats] = useState({
    earningsToday: 0,
    completedDeliveries: 0,
  });
  // Vehicle
  const [vehicleVisible, setVehicleVisible] = useState(false);
  const [vehicle, setVehicle] = useState({
    number: 'DL-01-AB-1234',
    type: 'Bike',
  });
  // Service Areas
  const [areasVisible, setAreasVisible] = useState(false);
  // Working Hours
  const [hoursVisible, setHoursVisible] = useState(false);
  const [hours, setHours] = useState({ open: '9:00 AM', close: '9:00 PM' });
  // Notifications
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const mockNotifications = [
    { id: 1, text: 'Order #1234 assigned to you.' },
    { id: 2, text: 'OTP verified for order #1234.' },
    { id: 3, text: 'You earned a 5-star rating!' },
  ];
  // Help
  const [helpVisible, setHelpVisible] = useState(false);

  // Report Issue
  const [issueVisible, setIssueVisible] = useState(false);
  const [issueSubject, setIssueSubject] = useState('');
  const [issueMessage, setIssueMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [notLoggedIn, setNotLoggedIn] = useState(false);
  const nav = useNavigation();
  const [locationLoading, setLocationLoading] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      setNotLoggedIn(false);
      try {
        const data = await AsyncStorage.getItem('deliveryData');
        if (data) {
          const delivery = JSON.parse(data);
          setProfile({
            name: delivery.name || '',
            email: delivery.email || '',
            phone: delivery.phone || '',
            vehicle: delivery.vehicleDetails?.number || '',
            address: delivery.address?.fullAddress || delivery.address?.city || '',
          });
          setVehicle({
            number: delivery.vehicleDetails?.number || '',
            type: delivery.vehicleDetails?.type || '',
          });
          if (delivery.rating) {
            setRating(delivery.rating);
          }
          if (delivery.id) {
            try {
              const statsRes = await apiService.getDeliveryStats(delivery.id);
              if (statsRes.data?.success && statsRes.data?.data) {
                setQuickStats({
                  earningsToday: Math.round(statsRes.data.data.earningsToday || 0),
                  completedDeliveries: statsRes.data.data.completedDeliveries || 0,
                });
              }
            } catch {
              // Ignore stats error on profile summary strip
            }
          }
        } else {
          setNotLoggedIn(true);
          setTimeout(() => {
            nav.reset({ index: 0, routes: [{ name: 'DeliveryAuth' }] });
          }, 2000);
        }
      } catch (e) {
        setNotLoggedIn(true);
        setTimeout(() => {
          nav.reset({ index: 0, routes: [{ name: 'DeliveryAuth' }] });
        }, 2000);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#E6F7ED" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.riderPrimary} />
          <Text style={styles.centeredText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (notLoggedIn) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.colors.riderCanvas} />
        <View style={styles.centered}>
          <MaterialIcons name="error-outline" size={52} color="#FC8019" />
          <Text style={styles.centeredText}>Please login to view your profile.</Text>
        </View>
      </SafeAreaView>
    );
  }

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
          try {
            await removeSecureToken('deliveryToken');
            await AsyncStorage.removeItem('deliveryData');
            console.log('Delivery data cleared on logout');
          } catch (error) {
            console.error('Error clearing delivery data:', error);
          }

          navigation.reset({
            index: 0,
            routes: [{ name: 'RoleSelection' }],
          });
        },
      },
    ]);
  };

  const setLocationHandler = async () => {
    setLocationLoading(true);
    try {
      const data = await AsyncStorage.getItem('deliveryData');
      const delivery = data ? JSON.parse(data) : null;
      if (!delivery?.id) {
        Alert.alert('Error', 'Delivery person ID not found');
        setLocationLoading(false);
        return;
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required to set your location.');
        setLocationLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      const latitude = loc.coords.latitude;
      const longitude = loc.coords.longitude;
      const response = await apiService.updateDeliveryLocation(delivery.id, latitude, longitude);
      if (response.data && response.data.success) {
        const geo = await Location.reverseGeocodeAsync({ latitude, longitude });
        let addressString = '';
        if (geo && geo.length > 0) {
          const addr = geo[0];
          addressString = [
            addr.name,
            addr.street,
            addr.city,
            addr.region,
            addr.postalCode,
            addr.country,
          ]
            .filter(Boolean)
            .join(', ');
        }
        setProfile((prev) => ({ ...prev, address: addressString }));
        Alert.alert('Success', 'Location updated successfully!');
      } else {
        Alert.alert('Error', 'Failed to update location');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update location. Please try again.');
    } finally {
      setLocationLoading(false);
    }
  };

  const navigateStack = (screenName) => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate(screenName);
    } else {
      navigation.navigate(screenName);
    }
  };

  const renderMenuRow = ({ icon, iconBg, iconColor, label, subtitle, onPress, isLast }) => (
    <TouchableOpacity
      style={[styles.menuItem, isLast && { borderBottomWidth: 0 }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={[styles.menuIconWrap, { backgroundColor: iconBg }]}>
        <MaterialIcons name={icon} size={20} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuText}>{label}</Text>
        {subtitle ? <Text style={styles.menuSubtext}>{subtitle}</Text> : null}
      </View>
      <MaterialIcons name="chevron-right" size={22} color="#9CA3AF" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#E6F7ED" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Airy Emerald-Tinted Profile Header */}
        <LinearGradient colors={theme.gradients.riderHeader} style={styles.headerGradient}>
          <View style={styles.avatarRing}>
            <MaterialIcons name="delivery-dining" size={46} color={theme.colors.riderPrimary} />
          </View>
          <Text style={styles.name}>{profile.name || 'Delivery Partner'}</Text>

          {/* Rating + Vehicle / Zone Badges */}
          <View style={styles.badgesWrap}>
            <View style={styles.ratingPill}>
              <MaterialIcons
                name={rating ? 'star' : 'verified'}
                size={14}
                color={rating ? '#D97706' : theme.colors.riderPrimary}
              />
              <Text style={styles.ratingText}>
                {rating ? `${Number(rating).toFixed(1)} Rating` : 'Delivery Partner'}
              </Text>
            </View>

            <View style={styles.vehicleBadge}>
              <MaterialIcons name="two-wheeler" size={14} color="#2563EB" />
              <Text style={styles.vehicleBadgeText}>
                {vehicle.number || 'No Vehicle'}
                {vehicle.type ? ` • ${vehicle.type}` : ''}
              </Text>
            </View>
          </View>

          <Text style={styles.contactLine}>
            {profile.phone} {profile.email ? ` •  ${profile.email}` : ''}
          </Text>
        </LinearGradient>

        <View style={styles.bodyPadding}>
          {/* Quick Earnings Summary Strip */}
          <View style={styles.summaryStrip}>
            <TouchableOpacity
              style={styles.stripItem}
              onPress={() => navigateStack('EarningsHistory')}
              activeOpacity={0.8}
            >
              <Text style={styles.stripLabel}>Today's Earnings</Text>
              <Text style={[styles.stripValue, { color: theme.colors.riderPrimaryDark }]}>
                ₹{quickStats.earningsToday}
              </Text>
            </TouchableOpacity>
            <View style={styles.stripDivider} />
            <TouchableOpacity
              style={styles.stripItem}
              onPress={() => navigateStack('DeliveryHistory')}
              activeOpacity={0.8}
            >
              <Text style={styles.stripLabel}>Completed Trips</Text>
              <Text style={styles.stripValue}>{quickStats.completedDeliveries}</Text>
            </TouchableOpacity>
            <View style={styles.stripDivider} />
            <TouchableOpacity
              style={styles.stripItem}
              onPress={() => setAreasVisible(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.stripLabel}>Zone</Text>
              <Text style={[styles.stripValue, { fontSize: 13.5 }]} numberOfLines={1}>
                {profile.address ? 'GPS Active' : 'Set Zone'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Earnings & Reports */}
          <Text style={styles.sectionTitle}>Earnings & Reports</Text>
          <View style={styles.groupCard}>
            {renderMenuRow({
              icon: 'account-balance-wallet',
              iconBg: '#ECFBF4',
              iconColor: theme.colors.riderPrimary,
              label: 'Earnings History',
              subtitle: 'Daily payouts and trip breakdown',
              onPress: () => navigateStack('EarningsHistory'),
            })}
            {renderMenuRow({
              icon: 'receipt-long',
              iconBg: '#EFF6FF',
              iconColor: '#2563EB',
              label: 'Delivery History',
              subtitle: 'All completed orders',
              onPress: () => navigateStack('DeliveryHistory'),
            })}
            {renderMenuRow({
              icon: 'analytics',
              iconBg: '#FFFBEB',
              iconColor: '#D97706',
              label: 'Performance Report',
              subtitle: 'Ratings, best day & insights',
              onPress: () => navigateStack('PerformanceReport'),
              isLast: true,
            })}
          </View>

          {/* Account Settings */}
          <Text style={styles.sectionTitle}>Account & Shift</Text>
          <View style={styles.groupCard}>
            {renderMenuRow({
              icon: 'person',
              iconBg: '#EFF6FF',
              iconColor: '#2563EB',
              label: 'Edit Profile',
              subtitle: profile.name,
              onPress: () => setEditProfileVisible(true),
            })}
            {renderMenuRow({
              icon: 'directions-bike',
              iconBg: '#FFF4EB',
              iconColor: '#FC8019',
              label: 'Vehicle Details',
              subtitle: vehicle.number || 'Update vehicle info',
              onPress: () => setVehicleVisible(true),
            })}
            {renderMenuRow({
              icon: 'location-on',
              iconBg: '#ECFBF4',
              iconColor: theme.colors.riderPrimary,
              label: 'Service Area',
              subtitle: profile.address || 'Tap to set your GPS zone',
              onPress: () => setAreasVisible(true),
            })}
            {renderMenuRow({
              icon: 'schedule',
              iconBg: '#F3F4F6',
              iconColor: '#4B5563',
              label: 'Working Hours',
              subtitle: `${hours.open} - ${hours.close}`,
              onPress: () => setHoursVisible(true),
              isLast: true,
            })}
          </View>

          {/* Support */}
          <Text style={styles.sectionTitle}>Support</Text>
          <View style={styles.groupCard}>
            {renderMenuRow({
              icon: 'help-outline',
              iconBg: '#EFF6FF',
              iconColor: '#2563EB',
              label: 'Help & Support',
              subtitle: 'FAQs and partner helpline',
              onPress: () => navigation.navigate('Help'),
            })}
            {renderMenuRow({
              icon: 'report-problem',
              iconBg: '#FFF4EB',
              iconColor: '#FC8019',
              label: 'Report Issue',
              subtitle: 'Flag an order or app issue',
              onPress: () => setIssueVisible(true),
              isLast: true,
            })}
          </View>

          {/* Crisp Soft-Red Logout Card */}
          <TouchableOpacity
            style={styles.logoutCard}
            onPress={handleLogout}
            activeOpacity={0.85}
          >
            <View style={styles.logoutIconWrap}>
              <MaterialIcons name="logout" size={20} color="#DC2626" />
            </View>
            <Text style={styles.logoutText}>Logout from Rider Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={editProfileVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditProfileVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <TextInput
              style={styles.input}
              value={profile.name}
              onChangeText={(text) => setProfile({ ...profile, name: text })}
              placeholder="Full Name"
              placeholderTextColor="#9CA3AF"
            />
            <TextInput
              style={styles.input}
              value={profile.email}
              onChangeText={(text) => setProfile({ ...profile, email: text })}
              placeholder="Email"
              placeholderTextColor="#9CA3AF"
              keyboardType="email-address"
            />
            <TextInput
              style={styles.input}
              value={profile.phone}
              onChangeText={(text) => setProfile({ ...profile, phone: text })}
              placeholder="Phone"
              placeholderTextColor="#9CA3AF"
              keyboardType="phone-pad"
            />
            <TextInput
              style={styles.input}
              value={profile.vehicle}
              onChangeText={(text) => setProfile({ ...profile, vehicle: text })}
              placeholder="Vehicle Number"
              placeholderTextColor="#9CA3AF"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setEditProfileVisible(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setEditProfileVisible(false)}
                style={styles.modalPrimaryBtn}
              >
                <Text style={styles.modalPrimaryText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Vehicle Details Modal */}
      <Modal
        visible={vehicleVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setVehicleVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Vehicle Details</Text>
            <TextInput
              style={styles.input}
              value={vehicle.number}
              onChangeText={(text) => setVehicle({ ...vehicle, number: text })}
              placeholder="Vehicle Number"
              placeholderTextColor="#9CA3AF"
            />
            <TextInput
              style={styles.input}
              value={vehicle.type}
              onChangeText={(text) => setVehicle({ ...vehicle, type: text })}
              placeholder="Vehicle Type (e.g. Bike, Scooter)"
              placeholderTextColor="#9CA3AF"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setVehicleVisible(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setVehicleVisible(false)}
                style={styles.modalPrimaryBtn}
              >
                <Text style={styles.modalPrimaryText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Service Areas Modal */}
      <Modal
        visible={areasVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAreasVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Service Area</Text>
            <View style={styles.locationBox}>
              <MaterialIcons name="location-on" size={22} color={theme.colors.riderPrimary} />
              <Text style={styles.locationText}>
                {profile.address ? profile.address : 'No service area set yet'}
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.locationUpdateBtn,
                locationLoading && { opacity: 0.65 },
              ]}
              onPress={setLocationHandler}
              disabled={locationLoading}
            >
              {locationLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <MaterialIcons name="my-location" size={18} color="#FFFFFF" />
              )}
              <Text style={styles.modalPrimaryText}>
                {locationLoading ? 'Updating...' : 'Set My Current Location'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setAreasVisible(false)}
              style={[styles.modalCancelBtn, { marginTop: 10, width: '100%' }]}
            >
              <Text style={styles.modalCancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Working Hours Modal */}
      <Modal
        visible={hoursVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setHoursVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Working Hours</Text>
            <TextInput
              style={styles.input}
              value={hours.open}
              onChangeText={(text) => setHours({ ...hours, open: text })}
              placeholder="Open Time (e.g. 9:00 AM)"
              placeholderTextColor="#9CA3AF"
            />
            <TextInput
              style={styles.input}
              value={hours.close}
              onChangeText={(text) => setHours({ ...hours, close: text })}
              placeholder="Close Time (e.g. 9:00 PM)"
              placeholderTextColor="#9CA3AF"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setHoursVisible(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setHoursVisible(false)}
                style={styles.modalPrimaryBtn}
              >
                <Text style={styles.modalPrimaryText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Help & Support Modal */}
      <Modal
        visible={helpVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setHelpVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Help & Support</Text>
            <Text style={styles.modalBody}>For any queries or issues, contact us at:</Text>
            <Text style={styles.supportEmail}>support@gaonzaika.com</Text>
            <Text style={[styles.modalBody, { fontWeight: '800', marginTop: 6 }]}>FAQs</Text>
            <Text style={styles.faqItem}>• How to accept a delivery?</Text>
            <Text style={styles.faqItem}>• How to mark delivery as complete?</Text>
            <Text style={styles.faqItem}>• How to update service area?</Text>
            <TouchableOpacity
              onPress={() => setHelpVisible(false)}
              style={[styles.modalPrimaryBtn, { width: '100%', marginTop: 16 }]}
            >
              <Text style={styles.modalPrimaryText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Report Issue Modal */}
      <Modal
        visible={issueVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setIssueVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Report Issue</Text>
            <TextInput
              style={styles.input}
              value={issueSubject}
              onChangeText={setIssueSubject}
              placeholder="Subject"
              placeholderTextColor="#9CA3AF"
            />
            <TextInput
              style={[styles.input, { height: 96, textAlignVertical: 'top' }]}
              value={issueMessage}
              onChangeText={setIssueMessage}
              placeholder="Describe the issue..."
              placeholderTextColor="#9CA3AF"
              multiline
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => {
                  setIssueVisible(false);
                  setIssueSubject('');
                  setIssueMessage('');
                }}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setIssueVisible(false);
                  setIssueSubject('');
                  setIssueMessage('');
                }}
                style={styles.modalPrimaryBtn}
              >
                <Text style={styles.modalPrimaryText}>Send</Text>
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
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Notifications</Text>
            {mockNotifications.map((n) => (
              <View key={n.id} style={styles.notifRow}>
                <MaterialIcons name="notifications" size={20} color={theme.colors.riderPrimary} />
                <Text style={styles.notifText}>{n.text}</Text>
              </View>
            ))}
            <TouchableOpacity
              onPress={() => setNotificationsVisible(false)}
              style={[styles.modalPrimaryBtn, { width: '100%', marginTop: 12 }]}
            >
              <Text style={styles.modalPrimaryText}>Close</Text>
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
    backgroundColor: theme.colors.riderCanvas,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  centeredText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4B5563',
    marginTop: 14,
    textAlign: 'center',
  },
  scrollContent: {
    paddingBottom: 28,
  },
  headerGradient: {
    alignItems: 'center',
    paddingTop: 22,
    paddingBottom: 26,
    paddingHorizontal: 16,
  },
  avatarRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#C9F0DA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 4,
  },
  name: {
    fontSize: 23,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C9F0DA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 4,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.riderPrimaryDark,
  },
  vehicleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 4,
  },
  vehicleBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  contactLine: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#4B5563',
    textAlign: 'center',
  },
  bodyPadding: {
    paddingHorizontal: 16,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginBottom: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  stripItem: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  stripLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    marginBottom: 3,
  },
  stripValue: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  stripDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#E6EAEF',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#4B5563',
    letterSpacing: 0.3,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6EAEF',
    paddingHorizontal: 14,
    marginBottom: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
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
    fontWeight: '800',
    color: '#0F172A',
  },
  menuSubtext: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
    marginTop: 1,
  },
  logoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 16,
    marginTop: 4,
    gap: 10,
  },
  logoutIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutText: {
    color: '#DC2626',
    fontSize: 15,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 22,
    width: '100%',
    borderWidth: 1,
    borderColor: '#E6EAEF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 14,
  },
  modalBody: {
    fontSize: 14,
    color: '#4B5563',
    marginBottom: 4,
  },
  supportEmail: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.riderPrimary,
    marginBottom: 8,
  },
  faqItem: {
    fontSize: 13.5,
    color: '#4B5563',
    marginTop: 4,
  },
  input: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 12,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalPrimaryBtn: {
    flex: 1,
    backgroundColor: theme.colors.riderPrimary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '900',
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F3F6',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    color: '#4B5563',
    fontSize: 14.5,
    fontWeight: '800',
  },
  locationBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.riderPrimaryLight,
    borderWidth: 1,
    borderColor: '#C9F0DA',
    borderRadius: 12,
    padding: 12,
    gap: 8,
    marginBottom: 14,
  },
  locationText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
    lineHeight: 19,
  },
  locationUpdateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.riderPrimary,
    paddingVertical: 13,
    borderRadius: 12,
    gap: 8,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  notifText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
});

export default DeliveryProfileScreen;
