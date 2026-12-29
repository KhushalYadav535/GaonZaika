import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
  Modal,
  TextInput,
  ScrollView,
  Switch,
  ActivityIndicator,
  StatusBar,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useVendor } from '../../hooks/useVendor';
import apiService from '../../services/apiService';
import { theme } from '../../utils/theme';

const VendorOffersScreen = ({ navigation }) => {
  const { vendorId } = useVendor();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('percentage');
  const [value, setValue] = useState('');
  const [minOrder, setMinOrder] = useState('0');
  const [validFrom, setValidFrom] = useState('');
  const [validTo, setValidTo] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [customLabel, setCustomLabel] = useState('');

  useEffect(() => {
    if (vendorId) loadOffers();
  }, [vendorId]);

  const loadOffers = async () => {
    setLoading(true);
    try {
      const res = await apiService.getVendorOffers(vendorId);
      if (res.data.success) setOffers(res.data.data);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to load offers');
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => {
    setEditingOffer(null);
    setTitle('');
    setDescription('');
    setType('percentage');
    setValue('');
    setMinOrder('0');
    const today = new Date().toISOString().split('T')[0];
    const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    setValidFrom(today);
    setValidTo(nextMonth);
    setIsActive(true);
    setCustomLabel('');
    setModalVisible(true);
  };

  const openEdit = (offer) => {
    setEditingOffer(offer);
    setTitle(offer.title);
    setDescription(offer.description);
    setType(offer.type);
    setValue(offer.value ? offer.value.toString() : '');
    setMinOrder(offer.minOrder ? offer.minOrder.toString() : '0');
    setValidFrom(offer.validFrom ? offer.validFrom.split('T')[0] : '');
    setValidTo(offer.validTo ? offer.validTo.split('T')[0] : '');
    setIsActive(offer.isActive);
    setCustomLabel(offer.customLabel || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!title || !description || !validFrom || !validTo) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    const payload = {
      title,
      description,
      type,
      value: Number(value) || 0,
      minOrder: Number(minOrder) || 0,
      validFrom,
      validTo,
      isActive,
      customLabel,
      backgroundColor: '#FC8019',
    };

    try {
      if (editingOffer) {
        await apiService.updateVendorOffer(vendorId, editingOffer._id, payload);
        Alert.alert('Success', 'Offer updated successfully');
      } else {
        await apiService.createVendorOffer(vendorId, payload);
        Alert.alert('Success', 'Offer created successfully');
      }
      setModalVisible(false);
      loadOffers();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to save offer');
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Offer', 'Are you sure you want to delete this offer?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiService.deleteVendorOffer(vendorId, id);
            loadOffers();
          } catch (err) {
            Alert.alert('Error', 'Failed to delete');
          }
        },
      },
    ]);
  };

  const renderOfferTypeOptions = () => (
    <View style={styles.typeContainer}>
      {['percentage', 'flat', 'free_delivery', 'bogo', 'buy_2_get_1', 'free_item', 'custom'].map(
        (t) => (
          <TouchableOpacity
            key={t}
            style={[styles.typeOption, type === t && styles.typeOptionActive]}
            onPress={() => setType(t)}
            activeOpacity={0.8}
          >
            <Text style={[styles.typeText, type === t && styles.typeTextActive]}>
              {t.replace(/_/g, ' ').toUpperCase()}
            </Text>
          </TouchableOpacity>
        )
      )}
    </View>
  );

  const renderOffer = ({ item }) => {
    const label =
      item.type === 'custom'
        ? item.customLabel || 'CUSTOM'
        : (item.type || '').replace(/_/g, ' ').toUpperCase();

    return (
      <View style={[styles.offerCard, !item.isActive && styles.offerCardInactive]}>
        <View style={styles.couponTop}>
          <View style={styles.couponIcon}>
            <MaterialIcons
              name="local-offer"
              size={22}
              color={item.isActive ? theme.colors.partnerPrimaryDark : theme.colors.textTertiary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              <Text style={styles.offerTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <View
                style={[
                  styles.statusBadge,
                  item.isActive ? styles.statusActive : styles.statusInactive,
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: item.isActive ? theme.colors.partnerReady : theme.colors.textSecondary },
                  ]}
                >
                  {item.isActive ? 'ACTIVE' : 'PAUSED'}
                </Text>
              </View>
            </View>
            <Text style={styles.offerDesc} numberOfLines={2}>
              {item.description}
            </Text>
            <View style={styles.metaChipRow}>
              <View style={styles.typeBadge}>
                <Text style={styles.typeBadgeText}>{label}</Text>
              </View>
              {item.minOrder > 0 && (
                <Text style={styles.minOrderText}>Min ₹{item.minOrder}</Text>
              )}
            </View>
          </View>
        </View>

        <View style={styles.dashedDivider} />

        <View style={styles.offerFooter}>
          <View style={styles.dateRow}>
            <MaterialIcons name="event" size={14} color={theme.colors.textTertiary} />
            <Text style={styles.offerDate}>
              Valid till {new Date(item.validTo).toLocaleDateString()}
            </Text>
          </View>
          <View style={styles.actionRow}>
            <TouchableOpacity
              onPress={() => openEdit(item)}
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
              <MaterialIcons name="delete-outline" size={16} color={theme.colors.partnerDanger} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.75}
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Offers & Coupons</Text>
          <Text style={styles.headerSub}>{offers.length} promotions configured</Text>
        </View>
        <TouchableOpacity onPress={openCreate} style={styles.addButton} activeOpacity={0.85}>
          <MaterialIcons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addButtonText}>New</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.colors.partnerPrimary} />
          <Text style={styles.loadingText}>Loading offers...</Text>
        </View>
      ) : (
        <FlatList
          data={offers}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          renderItem={renderOffer}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <MaterialIcons name="local-offer" size={34} color={theme.colors.partnerPrimaryDark} />
              </View>
              <Text style={styles.emptyTitle}>No active offers yet</Text>
              <Text style={styles.emptySub}>
                Create discounts or free-delivery coupons to boost kitchen orders.
              </Text>
              <TouchableOpacity onPress={openCreate} style={styles.emptyBtn} activeOpacity={0.85}>
                <Text style={styles.emptyBtnText}>+ Create First Offer</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* Create / Edit Bottom Sheet Modal */}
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
              <Text style={styles.modalTitle}>{editingOffer ? 'Edit Offer' : 'Create New Offer'}</Text>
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
              contentContainerStyle={{ paddingBottom: 16 }}
            >
              <Text style={styles.label}>Title</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. 20% Off Weekend Feast"
                placeholderTextColor={theme.colors.textTertiary}
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={styles.input}
                value={description}
                onChangeText={setDescription}
                placeholder="e.g. On orders above ₹200"
                placeholderTextColor={theme.colors.textTertiary}
              />

              <Text style={styles.label}>Offer Type</Text>
              {renderOfferTypeOptions()}

              {type === 'custom' && (
                <>
                  <Text style={styles.label}>Custom Badge Text</Text>
                  <TextInput
                    style={styles.input}
                    value={customLabel}
                    onChangeText={setCustomLabel}
                    placeholder="e.g. FREE COKE"
                    placeholderTextColor={theme.colors.textTertiary}
                    maxLength={10}
                  />
                </>
              )}

              {type !== 'free_delivery' &&
                type !== 'bogo' &&
                type !== 'buy_2_get_1' &&
                type !== 'free_item' &&
                type !== 'custom' && (
                  <>
                    <Text style={styles.label}>
                      {type === 'percentage' ? 'Discount %' : 'Flat Amount (₹)'}
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={value}
                      onChangeText={setValue}
                      keyboardType="numeric"
                      placeholder={type === 'percentage' ? '20' : '50'}
                      placeholderTextColor={theme.colors.textTertiary}
                    />
                  </>
                )}

              <Text style={styles.label}>Minimum Order (₹)</Text>
              <TextInput
                style={styles.input}
                value={minOrder}
                onChangeText={setMinOrder}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={theme.colors.textTertiary}
              />

              <View style={styles.dateGrid}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Valid From</Text>
                  <TextInput
                    style={styles.input}
                    value={validFrom}
                    onChangeText={setValidFrom}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.colors.textTertiary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Valid To</Text>
                  <TextInput
                    style={styles.input}
                    value={validTo}
                    onChangeText={setValidTo}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.colors.textTertiary}
                  />
                </View>
              </View>

              <View style={styles.switchRow}>
                <View>
                  <Text style={styles.switchTitle}>Offer Active</Text>
                  <Text style={styles.switchSub}>Show this coupon to customers</Text>
                </View>
                <Switch
                  value={isActive}
                  onValueChange={setIsActive}
                  trackColor={{ false: '#D5DBE3', true: '#BBF7D0' }}
                  thumbColor={isActive ? theme.colors.partnerReady : '#FFFFFF'}
                />
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.85}>
                <MaterialIcons name="check" size={19} color="#FFFFFF" />
                <Text style={styles.saveBtnText}>
                  {editingOffer ? 'Update Offer' : 'Publish Offer'}
                </Text>
              </TouchableOpacity>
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
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.partnerBorder,
    gap: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerCanvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: theme.colors.text,
  },
  headerSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.partnerPrimary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  offerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#FDBA8C',
    padding: 16,
    marginBottom: 14,
    ...theme.shadow.sm,
  },
  offerCardInactive: {
    borderColor: '#D5DBE3',
    opacity: 0.78,
  },
  couponTop: {
    flexDirection: 'row',
    gap: 12,
  },
  couponIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  offerTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.text,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusActive: {
    backgroundColor: theme.colors.partnerReadyLight,
  },
  statusInactive: {
    backgroundColor: '#F1F3F6',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  offerDesc: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  metaChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typeBadge: {
    backgroundColor: theme.colors.partnerPrimaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  minOrderText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  dashedDivider: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.partnerBorder,
    marginVertical: 12,
  },
  offerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  offerDate: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.partnerPrimaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  editPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  deletePill: {
    backgroundColor: theme.colors.partnerDangerLight,
    padding: 6,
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
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  emptyBtn: {
    backgroundColor: theme.colors.partnerPrimary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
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
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    maxHeight: '88%',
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
    marginBottom: 10,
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
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 6,
    marginTop: 12,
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
  typeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeOption: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    backgroundColor: theme.colors.partnerCanvas,
  },
  typeOptionActive: {
    borderColor: theme.colors.partnerPrimary,
    backgroundColor: theme.colors.partnerPrimaryLight,
  },
  typeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  typeTextActive: {
    color: theme.colors.partnerPrimaryDark,
    fontWeight: '800',
  },
  dateGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    backgroundColor: theme.colors.partnerCanvas,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.text,
  },
  switchSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  saveBtn: {
    backgroundColor: theme.colors.partnerPrimary,
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 20,
    marginBottom: 10,
    shadowColor: theme.colors.partnerPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
});

export default VendorOffersScreen;
