import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import locationService from '../services/locationService';
import { theme } from '../utils/theme';

const { width, height } = Dimensions.get('window');
const BRAND = theme?.colors?.primary || '#FC8019';

const PRESET_CITIES = [
  { name: 'Bhopal', locality: 'MP Nagar', lat: 23.2324, lng: 77.4344 },
  { name: 'Indore', locality: 'Vijay Nagar', lat: 22.7533, lng: 75.8937 },
  { name: 'Delhi NCR', locality: 'Connaught Place', lat: 28.6315, lng: 77.2167 },
  { name: 'Mumbai', locality: 'Bandra West', lat: 19.0596, lng: 72.8295 },
  { name: 'Bengaluru', locality: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
  { name: 'Lucknow', locality: 'Hazratganj', lat: 26.8467, lng: 80.9462 },
  { name: 'Jaipur', locality: 'C-Scheme', lat: 26.9124, lng: 75.7873 },
  { name: 'Hyderabad', locality: 'Hitec City', lat: 17.4474, lng: 78.3762 },
];

const RADIUS_OPTIONS = [5, 10, 15, 25, 50];

const LocationSettingsModal = ({ visible, onClose, onLocationSet }) => {
  const [address, setAddress] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [searchRadius, setSearchRadius] = useState(10);
  const [savedAddresses, setSavedAddresses] = useState([]);

  useEffect(() => {
    if (visible) {
      loadInitialData();
    }
  }, [visible]);

  const loadInitialData = async () => {
    try {
      // 1. Check saved delivery location
      const savedLoc = await locationService.getSavedDeliveryLocation();
      if (savedLoc) {
        setCurrentLocation({ latitude: savedLoc.latitude, longitude: savedLoc.longitude });
        setAddress(savedLoc.address || '');
        setLocality(savedLoc.locality || '');
        setCity(savedLoc.city || '');
        if (savedLoc.searchRadius) setSearchRadius(savedLoc.searchRadius);
      } else {
        const loc = locationService.getCachedLocation();
        if (loc) {
          setCurrentLocation(loc);
          resolveAddress(loc.latitude, loc.longitude);
        }
      }

      // 2. Load customer addresses
      const addresses = await locationService.getAddressesFromStorage();
      if (Array.isArray(addresses)) {
        setSavedAddresses(addresses);
      }
    } catch (error) {
      console.error('Error loading location data:', error);
    }
  };

  const resolveAddress = async (lat, lng) => {
    try {
      const detailed = await locationService.getDetailedAddressFromLocation(lat, lng);
      if (detailed) {
        setLocality(detailed.locality);
        setCity(detailed.city);
        setAddress(detailed.fullAddress);
        return detailed;
      }
      const rawAddress = await locationService.getAddressFromLocation(lat, lng);
      if (rawAddress) {
        setAddress(rawAddress);
        setLocality(rawAddress.split(',')[0] || 'Current Location');
      }
    } catch (e) {
      console.error('Address resolution error:', e);
    }
    return null;
  };

  const getCurrentGPSLocation = async () => {
    try {
      setLoading(true);
      const location = await locationService.getCurrentLocation();
      if (location) {
        setCurrentLocation(location);
        const resolved = await resolveAddress(location.latitude, location.longitude);
        const locName = resolved?.locality || 'Current Location';
        Alert.alert('Location Found', `📍 Detected: ${locName}`);
      }
    } catch (error) {
      console.error('Error getting current location:', error);
      Alert.alert('Location Error', 'Unable to detect your GPS position. Please enter address manually.');
    } finally {
      setLoading(false);
    }
  };

  const searchByAddress = async () => {
    if (!address.trim()) {
      Alert.alert('Enter Address', 'Please type an area or city name');
      return;
    }

    try {
      setLoading(true);
      const location = await locationService.getLocationFromAddress(address);
      if (location) {
        setCurrentLocation(location);
        const detailed = await resolveAddress(location.latitude, location.longitude);
        Alert.alert('Location Found', `Found: ${detailed?.locality || address}`);
      } else {
        Alert.alert('Not Found', 'Could not locate this address. Try selecting a nearby city.');
      }
    } catch (error) {
      console.error('Error searching address:', error);
      Alert.alert('Search Error', 'Failed to search address. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const selectPresetCity = (cityObj) => {
    setCurrentLocation({ latitude: cityObj.lat, longitude: cityObj.lng });
    setLocality(cityObj.locality);
    setCity(cityObj.name);
    setAddress(`${cityObj.locality}, ${cityObj.name}`);
  };

  const selectSavedAddress = (item) => {
    if (item.lat && item.lng) {
      setCurrentLocation({ latitude: item.lat, longitude: item.lng });
    }
    setLocality(item.label || item.address?.split(',')[0] || 'Saved Address');
    setAddress(item.address || '');
  };

  const saveAndApplyLocation = async () => {
    if (!currentLocation) {
      Alert.alert('Set Location', 'Please select a city or use current GPS location first.');
      return;
    }

    const radius = parseFloat(searchRadius);
    if (isNaN(radius) || radius < 1 || radius > 100) {
      Alert.alert('Invalid Radius', 'Please enter a search radius between 1 and 100 km.');
      return;
    }

    const formattedLocality = locality || address.split(',')[0] || 'Selected Location';
    const payload = {
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
      address: address || formattedLocality,
      locality: formattedLocality,
      city: city || '',
      searchRadius: radius,
    };

    // Save to AsyncStorage
    await locationService.saveDeliveryLocation(payload);

    // Pass to parent
    if (onLocationSet) {
      onLocationSet(payload);
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={st.overlay}>
        <View style={st.sheetContent}>
          {/* Header */}
          <View style={st.header}>
            <View style={st.dragIndicator} />
            <View style={st.headerRow}>
              <View>
                <Text style={st.headerTitle}>Select Delivery Location</Text>
                <Text style={st.headerSubtitle}>Discover delicious Zaika around you</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={st.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <MaterialIcons name="close" size={22} color="#02060C" />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={st.scrollBody} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
            {/* 1. GPS Button */}
            <TouchableOpacity
              onPress={getCurrentGPSLocation}
              style={st.gpsCard}
              activeOpacity={0.88}
              disabled={loading}
            >
              <LinearGradient colors={['#FFF4EB', '#FFEAD9']} style={st.gpsIconBox}>
                {loading ? (
                  <ActivityIndicator size="small" color={BRAND} />
                ) : (
                  <MaterialIcons name="my-location" size={22} color={BRAND} />
                )}
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={st.gpsTitle}>Use Current Location</Text>
                <Text style={st.gpsSub}>Using device GPS for pinpoint accuracy</Text>
              </View>
              <MaterialIcons name="arrow-forward-ios" size={14} color="#93959F" />
            </TouchableOpacity>

            {/* 2. Search Box */}
            <View style={st.searchBoxContainer}>
              <MaterialIcons name="search" size={20} color={BRAND} style={{ marginLeft: 12 }} />
              <TextInput
                style={st.searchInput}
                value={address}
                onChangeText={setAddress}
                placeholder="Search area, landmark or colony..."
                placeholderTextColor="#93959F"
                returnKeyType="search"
                onSubmitEditing={searchByAddress}
              />
              {address.length > 0 ? (
                <TouchableOpacity onPress={() => setAddress('')} style={{ padding: 8 }}>
                  <MaterialIcons name="close" size={18} color="#686B78" />
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={searchByAddress} style={st.searchSubmitBtn} activeOpacity={0.85}>
                <Text style={st.searchSubmitText}>Find</Text>
              </TouchableOpacity>
            </View>

            {/* 3. Selected Location Badge */}
            {currentLocation && (
              <View style={st.selectedPillCard}>
                <View style={st.selectedDot} />
                <View style={{ flex: 1 }}>
                  <Text style={st.selectedTitle}>Selected: {locality || 'Delivery Point'}</Text>
                  <Text style={st.selectedAddress} numberOfLines={2}>{address || locality || 'Current Location'}</Text>
                </View>
              </View>
            )}

            {/* 4. Saved Addresses (if any) */}
            {savedAddresses.length > 0 && (
              <View style={st.sectionWrap}>
                <Text style={st.sectionTitle}>SAVED ADDRESSES</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
                  {savedAddresses.map((sa, idx) => (
                    <TouchableOpacity
                      key={sa.id || idx}
                      style={st.savedAddressCard}
                      onPress={() => selectSavedAddress(sa)}
                      activeOpacity={0.85}
                    >
                      <MaterialIcons
                        name={sa.label?.toLowerCase() === 'home' ? 'home' : sa.label?.toLowerCase() === 'work' ? 'business' : 'place'}
                        size={18}
                        color={BRAND}
                      />
                      <View>
                        <Text style={st.savedAddressLabel}>{sa.label || 'Saved'}</Text>
                        <Text style={st.savedAddressText} numberOfLines={1}>{sa.address || 'Tap to select'}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* 5. Quick Cities */}
            <View style={st.sectionWrap}>
              <Text style={st.sectionTitle}>POPULAR CITIES & AREAS</Text>
              <View style={st.cityGrid}>
                {PRESET_CITIES.map((c, i) => {
                  const isSelected = city === c.name || locality === c.locality;
                  return (
                    <TouchableOpacity
                      key={i}
                      style={[st.cityChip, isSelected && st.cityChipActive]}
                      onPress={() => selectPresetCity(c)}
                      activeOpacity={0.8}
                    >
                      <Text style={[st.cityChipName, isSelected && st.cityChipNameActive]}>{c.name}</Text>
                      <Text style={[st.cityChipLoc, isSelected && st.cityChipLocActive]}>{c.locality}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 6. Search Radius */}
            <View style={st.sectionWrap}>
              <View style={st.radiusHeaderRow}>
                <Text style={st.sectionTitle}>SEARCH RADIUS</Text>
                <Text style={st.radiusValueText}>{searchRadius} km</Text>
              </View>
              <Text style={st.radiusHint}>Show restaurants within this distance from delivery location</Text>
              <View style={st.radiusChipsRow}>
                {RADIUS_OPTIONS.map(r => {
                  const active = searchRadius === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      style={[st.radiusChip, active && st.radiusChipActive]}
                      onPress={() => setSearchRadius(r)}
                      activeOpacity={0.85}
                    >
                      <Text style={[st.radiusChipText, active && st.radiusChipTextActive]}>{r} km</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          {/* Footer Action */}
          <View style={st.footer}>
            <TouchableOpacity style={st.saveBtn} onPress={saveAndApplyLocation} activeOpacity={0.9}>
              <LinearGradient
                colors={['#FF5200', '#FC8019']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={st.saveBtnGradient}
              >
                <MaterialIcons name="check-circle" size={20} color="#FFFFFF" />
                <Text style={st.saveBtnText}>Confirm & View Restaurants</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const st = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 12, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: height * 0.88,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F5',
  },
  dragIndicator: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#02060C',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#686B78',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F2F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollBody: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },

  // GPS Card
  gpsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FFE4D1',
    borderRadius: 18,
    padding: 12,
    gap: 12,
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 16,
  },
  gpsIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gpsTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: BRAND,
  },
  gpsSub: {
    fontSize: 11,
    color: '#686B78',
    marginTop: 2,
  },

  // Search Box
  searchBoxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    height: 48,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 10,
    fontSize: 13,
    color: '#02060C',
    fontWeight: '600',
  },
  searchSubmitBtn: {
    backgroundColor: BRAND,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  searchSubmitText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },

  // Selected Location Pill Card
  selectedPillCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
  },
  selectedDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0F8A3C',
    marginTop: 4,
  },
  selectedTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F8A3C',
  },
  selectedAddress: {
    fontSize: 11,
    color: '#4B5563',
    marginTop: 2,
    lineHeight: 15,
  },

  // Sections
  sectionWrap: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#9CA3AF',
    letterSpacing: 1,
    marginBottom: 8,
  },
  savedAddressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    maxWidth: width * 0.65,
  },
  savedAddressLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#02060C',
  },
  savedAddressText: {
    fontSize: 10,
    color: '#686B78',
    marginTop: 1,
  },

  // City Grid
  cityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cityChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  cityChipActive: {
    backgroundColor: '#FFF4EB',
    borderColor: BRAND,
  },
  cityChipName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1F2937',
  },
  cityChipNameActive: {
    color: BRAND,
  },
  cityChipLoc: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 1,
  },
  cityChipLocActive: {
    color: BRAND,
    fontWeight: '700',
  },

  // Radius Section
  radiusHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  radiusValueText: {
    fontSize: 12,
    fontWeight: '900',
    color: BRAND,
  },
  radiusHint: {
    fontSize: 11,
    color: '#686B78',
    marginBottom: 10,
  },
  radiusChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  radiusChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  radiusChipActive: {
    backgroundColor: BRAND,
    borderColor: BRAND,
  },
  radiusChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#374151',
  },
  radiusChipTextActive: {
    color: '#FFFFFF',
  },

  // Footer
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 30 : 16,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F5',
    backgroundColor: '#FFFFFF',
  },
  saveBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
});

export default LocationSettingsModal;