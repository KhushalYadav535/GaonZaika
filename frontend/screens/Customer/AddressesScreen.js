import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  StatusBar,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import locationService from '../../services/locationService';
import { theme } from '../../utils/theme';

const LABEL_PRESETS = ['Home', 'Work', 'Other'];

const getAddressMeta = (label = '') => {
  const lower = String(label).toLowerCase();
  if (lower.includes('home')) {
    return { icon: 'home', bg: '#FFF4EB', color: '#FC8019' };
  }
  if (lower.includes('work') || lower.includes('office')) {
    return { icon: 'work', bg: '#EFF6FF', color: '#2563EB' };
  }
  return { icon: 'place', bg: '#F3EFFE', color: '#7C3AED' };
};

const AddressesScreen = ({ navigation }) => {
  const [addresses, setAddresses] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editId, setEditId] = useState(null);
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAddresses();
    loadCurrentLocation();
  }, []);

  const loadAddresses = async () => {
    try {
      const savedAddresses = await locationService.getAddressesFromStorage();
      setAddresses(savedAddresses);
    } catch (error) {
      console.error('Error loading addresses:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCurrentLocation = async () => {
    try {
      const currentLocationAddress = await locationService.getCurrentLocationAsAddress();
      setCurrentLocation(currentLocationAddress);
    } catch (error) {
      console.error('Error loading current location:', error);
    }
  };

  const openAdd = () => {
    setEditId(null);
    setLabel('');
    setAddress('');
    setModalVisible(true);
  };

  const openEdit = (item) => {
    setEditId(item.id);
    setLabel(item.label);
    setAddress(item.address);
    setModalVisible(true);
  };

  const save = async () => {
    if (!label.trim() || !address.trim()) {
      Alert.alert('Error', 'Please fill in both label and address');
      return;
    }

    try {
      let updatedAddresses;

      if (editId) {
        updatedAddresses = addresses.map(a =>
          a.id === editId ? { ...a, label, address } : a
        );
      } else {
        const newAddress = {
          id: Date.now().toString(),
          label,
          address,
          timestamp: new Date().toISOString(),
        };
        updatedAddresses = [...addresses, newAddress];
      }

      setAddresses(updatedAddresses);
      await locationService.updateAddressesInStorage(updatedAddresses);
      setModalVisible(false);

      Alert.alert(
        'Success',
        editId ? 'Address updated successfully' : 'Address added successfully'
      );
    } catch (error) {
      console.error('Error saving address:', error);
      Alert.alert('Error', 'Failed to save address');
    }
  };

  const remove = async (id) => {
    Alert.alert(
      'Delete Address',
      'Are you sure you want to delete this address?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const updatedAddresses = addresses.filter(a => a.id !== id);
              setAddresses(updatedAddresses);
              await locationService.updateAddressesInStorage(updatedAddresses);
              Alert.alert('Success', 'Address deleted successfully');
            } catch (error) {
              console.error('Error deleting address:', error);
              Alert.alert('Error', 'Failed to delete address');
            }
          },
        },
      ]
    );
  };

  const saveCurrentLocation = async () => {
    try {
      const savedAddress = await locationService.saveCurrentLocationAsAddress('Current Location');
      if (savedAddress) {
        await loadAddresses();
        Alert.alert('Success', 'Current location saved as delivery address');
      } else {
        Alert.alert('Error', 'Failed to get current location');
      }
    } catch (error) {
      console.error('Error saving current location:', error);
      Alert.alert('Error', 'Failed to save current location');
    }
  };

  const renderAddress = ({ item, index }) => {
    const meta = getAddressMeta(item.label);
    const isDefault = item.isCurrent || index === 0;

    return (
      <View style={styles.card}>
        <View style={styles.cardTopRow}>
          <View style={[styles.iconTile, { backgroundColor: meta.bg }]}>
            <MaterialIcons name={meta.icon} size={20} color={meta.color} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.addressHeader}>
              <Text style={styles.label} numberOfLines={1}>
                {item.label}
              </Text>
              {isDefault && (
                <View style={styles.defaultBadge}>
                  <Text style={styles.defaultBadgeText}>
                    {item.isCurrent ? 'Current' : 'Default'}
                  </Text>
                </View>
              )}
            </View>
            <Text style={styles.address}>{item.address}</Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            onPress={() => openEdit(item)}
            style={styles.editPill}
            activeOpacity={0.8}
          >
            <MaterialIcons name="edit" size={14} color={theme.colors.primaryDark} />
            <Text style={styles.editPillText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => remove(item.id)}
            style={styles.deletePill}
            activeOpacity={0.8}
          >
            <MaterialIcons name="delete-outline" size={15} color={theme.colors.error} />
            <Text style={styles.deletePillText}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderCurrentLocation = () => {
    if (!currentLocation) return null;

    return (
      <View style={styles.currentLocationCard}>
        <View style={styles.liveIconTile}>
          <MaterialIcons name="my-location" size={20} color={theme.colors.martPrimary} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.addressHeader}>
            <Text style={styles.liveLabel}>{currentLocation.label}</Text>
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText}>Live GPS</Text>
            </View>
          </View>
          <Text style={styles.address} numberOfLines={2}>
            {currentLocation.address}
          </Text>
          <TouchableOpacity
            onPress={saveCurrentLocation}
            style={styles.saveCurrentBtn}
            activeOpacity={0.85}
          >
            <MaterialIcons name="bookmark-add" size={15} color={theme.colors.martPrimary} />
            <Text style={styles.saveCurrentText}>Save this location</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconCircle}>
          <MaterialIcons name="location-off" size={32} color={theme.colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>No saved addresses yet</Text>
        <Text style={styles.emptySubtitle}>
          Add your home or work address for faster checkout next time
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Crisp Light Header */}
      <View style={styles.header}>
        {navigation?.canGoBack?.() ? (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            activeOpacity={0.8}
          >
            <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 38 }} />
        )}
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Saved Addresses</Text>
          <Text style={styles.headerSubtitle}>
            {addresses.length} saved location{addresses.length !== 1 ? 's' : ''}
          </Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={addresses}
          keyExtractor={item => item.id}
          renderItem={renderAddress}
          ListHeaderComponent={renderCurrentLocation}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Floating/Sticky Add Address CTA */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.addButton}
          onPress={openAdd}
          activeOpacity={0.9}
        >
          <MaterialIcons name="add" size={21} color="#FFFFFF" />
          <Text style={styles.addText}>Add New Address</Text>
        </TouchableOpacity>
      </View>

      {/* Light Add/Edit Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>
                {editId ? 'Edit Address' : 'Add New Address'}
              </Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <MaterialIcons name="close" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Quick Tag</Text>
            <View style={styles.presetRow}>
              {LABEL_PRESETS.map((preset) => {
                const active = label.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <TouchableOpacity
                    key={preset}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                    onPress={() => setLabel(preset)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[styles.presetChipText, active && styles.presetChipTextActive]}
                    >
                      {preset}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Label</Text>
            <TextInput
              style={styles.input}
              value={label}
              onChangeText={setLabel}
              placeholder="e.g., Home, Office, Mom's House"
              placeholderTextColor={theme.colors.textTertiary}
            />

            <Text style={styles.fieldLabel}>Complete Address</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={address}
              onChangeText={setAddress}
              placeholder="House no., street, landmark, village/city"
              placeholderTextColor={theme.colors.textTertiary}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.cancelButton}
                activeOpacity={0.85}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={save}
                style={styles.saveModalButton}
                activeOpacity={0.9}
              >
                <Text style={styles.saveModalButtonText}>
                  {editId ? 'Update' : 'Save Address'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F4',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.canvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.text,
  },
  headerSubtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },

  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
    gap: 12,
  },

  currentLocationCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#F4FBF6',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#C8EED4',
    padding: 15,
    marginBottom: 4,
  },
  liveIconTile: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
    flex: 1,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: theme.borderRadius.round,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.martPrimary,
  },
  liveBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: theme.colors.martPrimary,
  },
  saveCurrentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BBE8CA',
    borderRadius: theme.borderRadius.round,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 10,
  },
  saveCurrentText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.martPrimary,
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 15,
    ...theme.shadow.sm,
  },
  cardTopRow: {
    flexDirection: 'row',
    gap: 12,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  label: {
    fontSize: 15.5,
    fontWeight: '800',
    color: theme.colors.text,
    flex: 1,
  },
  defaultBadge: {
    backgroundColor: theme.colors.martPrimaryLight,
    borderRadius: theme.borderRadius.round,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  defaultBadgeText: {
    color: theme.colors.martPrimary,
    fontSize: 11,
    fontWeight: '800',
  },
  address: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    lineHeight: 19,
  },

  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.round,
  },
  editPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.primaryDark,
  },
  deletePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.errorLight,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.round,
  },
  deletePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.error,
  },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 28,
    alignItems: 'center',
    marginTop: 16,
    ...theme.shadow.sm,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: theme.colors.text,
  },
  emptySubtitle: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },

  bottomBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF0F4',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.colors.primary,
    borderRadius: 14,
    paddingVertical: 15,
    shadowColor: '#FC8019',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  addText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DDE1E7',
    marginBottom: 14,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: theme.colors.text,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.canvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 7,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.canvas,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  presetChipActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  presetChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  presetChipTextActive: {
    color: theme.colors.primaryDark,
    fontWeight: '800',
  },
  input: {
    width: '100%',
    backgroundColor: '#F8F9FA',
    borderColor: '#E8EBEF',
    borderWidth: 1.5,
    borderRadius: 14,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14.5,
    color: theme.colors.text,
    fontWeight: '600',
  },
  textArea: {
    minHeight: 84,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  saveModalButton: {
    flex: 1.5,
    backgroundColor: theme.colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveModalButtonText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default AddressesScreen;
