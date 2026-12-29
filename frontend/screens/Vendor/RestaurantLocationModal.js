import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import {
  getVendorLocation,
  getCoordinatesFromAddress,
  validateCoordinates,
  formatCoordinates,
} from '../../services/locationService';
import { theme } from '../../utils/theme';

const RestaurantLocationModal = ({ visible, onClose, onSave, vendorId }) => {
  const [loading, setLoading] = useState(false);
  const [locationMethod, setLocationMethod] = useState('gps'); // 'gps', 'manual', 'search'

  // Location data
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [address, setAddress] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');

  // Search
  const [searchAddress, setSearchAddress] = useState('');
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (visible) {
      resetForm();
    }
  }, [visible]);

  const resetForm = () => {
    setLatitude('');
    setLongitude('');
    setAddress('');
    setStreet('');
    setCity('');
    setState('');
    setPincode('');
    setSearchAddress('');
    setLocationMethod('gps');
  };

  const getCurrentLocation = async () => {
    try {
      setLoading(true);
      setLocationMethod('gps');

      const location = await getVendorLocation();

      if (location) {
        setLatitude(location.latitude.toString());
        setLongitude(location.longitude.toString());
        setAddress(location.address);
        parseAddress(location.address);
        Alert.alert('Success', 'Location captured successfully!');
      } else {
        Alert.alert('Error', 'Failed to get current location. Please try again or use manual input.');
      }
    } catch (error) {
      console.error('Error getting current location:', error);
      Alert.alert('Error', 'Failed to get current location. Please check your GPS settings.');
    } finally {
      setLoading(false);
    }
  };

  const searchByAddress = async () => {
    if (!searchAddress.trim()) {
      Alert.alert('Error', 'Please enter an address to search');
      return;
    }

    try {
      setSearching(true);
      setLocationMethod('search');

      const location = await getCoordinatesFromAddress(searchAddress);

      if (location) {
        setLatitude(location.latitude.toString());
        setLongitude(location.longitude.toString());
        setAddress(location.address);
        setSearchAddress(location.address);
        parseAddress(location.address);
        Alert.alert('Success', 'Address found and coordinates set!');
      } else {
        Alert.alert('Error', 'Address not found. Please try a different address.');
      }
    } catch (error) {
      console.error('Error searching address:', error);
      Alert.alert('Error', 'Failed to find address. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const parseAddress = (fullAddress) => {
    const parts = fullAddress.split(',').map((part) => part.trim());

    if (parts.length >= 3) {
      setStreet(parts[0] || '');
      setCity(parts[1] || '');
      setState(parts[2] || '');

      const pincodePart = parts.find((part) => /^\d{6}$/.test(part));
      if (pincodePart) {
        setPincode(pincodePart);
      }
    }
  };

  const validateForm = () => {
    if (!latitude || !longitude) {
      Alert.alert('Error', 'Please set location coordinates');
      return false;
    }

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);

    if (!validateCoordinates(lat, lng)) {
      Alert.alert('Error', 'Please enter valid coordinates');
      return false;
    }

    if (!address.trim()) {
      Alert.alert('Error', 'Please enter restaurant address');
      return false;
    }

    return true;
  };

  const handleSave = () => {
    if (!validateForm()) {
      return;
    }

    const locationData = {
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      address: address.trim(),
      street: street.trim(),
      city: city.trim(),
      state: state.trim(),
      pincode: pincode.trim(),
    };

    onSave(locationData);
    onClose();
  };

  const renderGPSMethod = () => (
    <View style={styles.methodCard}>
      <View style={styles.methodHeader}>
        <View style={styles.methodIconCircle}>
          <MaterialIcons name="gps-fixed" size={20} color={theme.colors.partnerPrimaryDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.methodTitle}>Use Current Location</Text>
          <Text style={styles.methodDescription}>
            Automatically capture your restaurant's live GPS pin
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.actionButton}
        onPress={getCurrentLocation}
        disabled={loading}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <MaterialIcons name="my-location" size={19} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Capture Current GPS</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );

  const renderSearchMethod = () => (
    <View style={styles.methodCard}>
      <View style={styles.methodHeader}>
        <View style={styles.methodIconCircle}>
          <MaterialIcons name="search" size={20} color={theme.colors.partnerPrimaryDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.methodTitle}>Search by Address</Text>
          <Text style={styles.methodDescription}>
            Look up your address and auto-fill coordinates
          </Text>
        </View>
      </View>
      <TextInput
        style={styles.searchInput}
        value={searchAddress}
        onChangeText={setSearchAddress}
        placeholder="Enter restaurant street, landmark, or city..."
        placeholderTextColor={theme.colors.textTertiary}
        multiline
      />
      <TouchableOpacity
        style={styles.actionButton}
        onPress={searchByAddress}
        disabled={searching}
        activeOpacity={0.85}
      >
        {searching ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <MaterialIcons name="search" size={19} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Find Address</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );

  const renderManualMethod = () => (
    <View style={styles.methodCard}>
      <View style={styles.methodHeader}>
        <View style={styles.methodIconCircle}>
          <MaterialIcons name="edit-location" size={20} color={theme.colors.partnerPrimaryDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.methodTitle}>Manual Coordinates</Text>
          <Text style={styles.methodDescription}>
            Enter exact latitude and longitude values
          </Text>
        </View>
      </View>

      <View style={styles.coordinatesContainer}>
        <View style={styles.coordinateInput}>
          <Text style={styles.inputLabel}>Latitude</Text>
          <TextInput
            style={styles.input}
            value={latitude}
            onChangeText={setLatitude}
            placeholder="e.g., 19.0760"
            placeholderTextColor={theme.colors.textTertiary}
            keyboardType="numeric"
          />
        </View>
        <View style={styles.coordinateInput}>
          <Text style={styles.inputLabel}>Longitude</Text>
          <TextInput
            style={styles.input}
            value={longitude}
            onChangeText={setLongitude}
            placeholder="e.g., 72.8777"
            placeholderTextColor={theme.colors.textTertiary}
            keyboardType="numeric"
          />
        </View>
      </View>
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <MaterialIcons name="storefront" size={22} color={theme.colors.partnerPrimaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Restaurant Location</Text>
              <Text style={styles.subtitle}>Helps riders locate your kitchen quickly</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton} activeOpacity={0.75}>
              <MaterialIcons name="close" size={22} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Method Selection */}
            <View style={styles.methodSelection}>
              <TouchableOpacity
                style={[styles.methodTab, locationMethod === 'gps' && styles.activeTab]}
                onPress={() => setLocationMethod('gps')}
                activeOpacity={0.8}
              >
                <MaterialIcons
                  name="gps-fixed"
                  size={17}
                  color={locationMethod === 'gps' ? theme.colors.partnerPrimaryDark : theme.colors.textSecondary}
                />
                <Text style={[styles.methodTabText, locationMethod === 'gps' && styles.activeTabText]}>
                  GPS
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.methodTab, locationMethod === 'search' && styles.activeTab]}
                onPress={() => setLocationMethod('search')}
                activeOpacity={0.8}
              >
                <MaterialIcons
                  name="search"
                  size={17}
                  color={locationMethod === 'search' ? theme.colors.partnerPrimaryDark : theme.colors.textSecondary}
                />
                <Text style={[styles.methodTabText, locationMethod === 'search' && styles.activeTabText]}>
                  Search
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.methodTab, locationMethod === 'manual' && styles.activeTab]}
                onPress={() => setLocationMethod('manual')}
                activeOpacity={0.8}
              >
                <MaterialIcons
                  name="edit-location"
                  size={17}
                  color={locationMethod === 'manual' ? theme.colors.partnerPrimaryDark : theme.colors.textSecondary}
                />
                <Text style={[styles.methodTabText, locationMethod === 'manual' && styles.activeTabText]}>
                  Manual
                </Text>
              </TouchableOpacity>
            </View>

            {/* Method Content */}
            {locationMethod === 'gps' && renderGPSMethod()}
            {locationMethod === 'search' && renderSearchMethod()}
            {locationMethod === 'manual' && renderManualMethod()}

            {/* Address Details */}
            <View style={styles.addressSection}>
              <Text style={styles.sectionTitle}>Restaurant Address</Text>

              <TextInput
                style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
                value={address}
                onChangeText={setAddress}
                placeholder="Full restaurant address"
                placeholderTextColor={theme.colors.textTertiary}
                multiline
              />

              <View style={styles.addressGrid}>
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  value={street}
                  onChangeText={setStreet}
                  placeholder="Street address"
                  placeholderTextColor={theme.colors.textTertiary}
                />
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  value={city}
                  onChangeText={setCity}
                  placeholder="City"
                  placeholderTextColor={theme.colors.textTertiary}
                />
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  value={state}
                  onChangeText={setState}
                  placeholder="State"
                  placeholderTextColor={theme.colors.textTertiary}
                />
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  value={pincode}
                  onChangeText={setPincode}
                  placeholder="Pincode"
                  placeholderTextColor={theme.colors.textTertiary}
                  keyboardType="numeric"
                />
              </View>
            </View>

            {/* Current Coordinates Display */}
            {(latitude || longitude) && (
              <View style={styles.coordinatesDisplay}>
                <Text style={styles.sectionTitle}>Captured Coordinates</Text>
                <View style={styles.coordinatesBox}>
                  <MaterialIcons name="location-on" size={20} color={theme.colors.partnerReady} />
                  <Text style={styles.coordinatesText}>
                    {formatCoordinates(parseFloat(latitude) || 0, parseFloat(longitude) || 0)}
                  </Text>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.actions}>
            <TouchableOpacity onPress={onClose} style={styles.cancelButton} activeOpacity={0.8}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSave} style={styles.saveButton} activeOpacity={0.85}>
              <MaterialIcons name="check" size={18} color="#FFFFFF" />
              <Text style={styles.saveButtonText}>Save Location</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D5DBE3',
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F6',
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: theme.colors.text,
  },
  subtitle: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.partnerCanvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  methodSelection: {
    flexDirection: 'row',
    marginBottom: 16,
    backgroundColor: theme.colors.partnerCanvas,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  methodTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 9,
    gap: 5,
  },
  activeTab: {
    backgroundColor: '#FFFFFF',
    ...theme.shadow.sm,
  },
  methodTabText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  activeTabText: {
    color: theme.colors.partnerPrimaryDark,
    fontWeight: '800',
  },
  methodCard: {
    backgroundColor: theme.colors.partnerCanvas,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 14,
    marginBottom: 16,
  },
  methodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  methodIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  methodTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
  },
  methodDescription: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.partnerPrimary,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 12,
    gap: 7,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    fontSize: 14,
    color: theme.colors.text,
    minHeight: 56,
    textAlignVertical: 'top',
  },
  coordinatesContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  coordinateInput: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 5,
  },
  addressSection: {
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 10,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 10,
    fontSize: 14,
    fontWeight: '500',
    color: theme.colors.text,
  },
  addressGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  halfInput: {
    width: '48.5%',
  },
  coordinatesDisplay: {
    marginTop: 8,
    marginBottom: 16,
  },
  coordinatesBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.partnerReadyLight,
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C6F0D6',
    gap: 8,
  },
  coordinatesText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.partnerReady,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 30 : 20,
    borderTopWidth: 1,
    borderTopColor: '#F1F3F6',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: theme.colors.textSecondary,
    fontWeight: '700',
    fontSize: 15,
  },
  saveButton: {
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
  saveButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
});

export default RestaurantLocationModal;
