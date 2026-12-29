import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../utils/theme';

const initialMethods = [
  { id: '1', type: 'Card', details: '**** 1234' },
  { id: '2', type: 'UPI', details: 'user@upi' },
];

const METHOD_TYPES = ['UPI', 'Card', 'Wallet'];

const UPI_APPS = [
  { id: 'gpay', name: 'Google Pay', short: 'G', bg: '#EFF6FF', color: '#2563EB' },
  { id: 'phonepe', name: 'PhonePe', short: 'Pe', bg: '#F3EFFE', color: '#6D28D9' },
  { id: 'paytm', name: 'Paytm UPI', short: 'Py', bg: '#ECFEFF', color: '#0284C7' },
];

const getMethodMeta = (type = '') => {
  const lower = String(type).toLowerCase();
  if (lower.includes('upi')) {
    return { icon: 'qr-code-2', bg: '#EFF6FF', color: '#2563EB' };
  }
  if (lower.includes('wallet')) {
    return { icon: 'account-balance-wallet', bg: '#FFF4EB', color: '#FC8019' };
  }
  return { icon: 'credit-card', bg: '#F3EFFE', color: '#7C3AED' };
};

const PaymentMethodsScreen = ({ navigation }) => {
  const [methods, setMethods] = useState(initialMethods);
  const [modalVisible, setModalVisible] = useState(false);
  const [type, setType] = useState('UPI');
  const [details, setDetails] = useState('');

  const openAdd = (presetType = 'UPI') => {
    setType(presetType);
    setDetails('');
    setModalVisible(true);
  };

  const save = () => {
    if (!type.trim() || !details.trim()) return;
    setMethods([...methods, { id: Date.now().toString(), type: type.trim(), details: details.trim() }]);
    setModalVisible(false);
  };

  const remove = (id) => setMethods(methods.filter(m => m.id !== id));

  const upiMethods = methods.filter(m => String(m.type).toLowerCase().includes('upi'));
  const cardMethods = methods.filter(m => String(m.type).toLowerCase().includes('card'));
  const otherMethods = methods.filter(
    m =>
      !String(m.type).toLowerCase().includes('upi') &&
      !String(m.type).toLowerCase().includes('card')
  );

  const renderSavedRow = (item, isLast) => {
    const meta = getMethodMeta(item.type);
    return (
      <View key={item.id} style={[styles.row, !isLast && styles.rowBorder]}>
        <View style={[styles.iconTile, { backgroundColor: meta.bg }]}>
          <MaterialIcons name={meta.icon} size={20} color={meta.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>{item.type}</Text>
          <Text style={styles.rowSub}>{item.details}</Text>
        </View>
        <TouchableOpacity
          onPress={() => remove(item.id)}
          style={styles.removeBtn}
          activeOpacity={0.8}
        >
          <MaterialIcons name="delete-outline" size={18} color={theme.colors.error} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Crisp White Header */}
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
          <Text style={styles.headerTitle}>Payment Methods</Text>
          <Text style={styles.headerSubtitle}>Safe & seamless checkout</Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Pay on Delivery (Primary Active) */}
        <Text style={styles.sectionLabel}>Pay on Delivery</Text>
        <View style={[styles.groupCard, styles.codCard]}>
          <View style={styles.row}>
            <View style={[styles.iconTile, { backgroundColor: theme.colors.martPrimaryLight }]}>
              <MaterialIcons name="payments" size={22} color={theme.colors.martPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.titleBadgeRow}>
                <Text style={styles.rowTitle}>Cash on Delivery</Text>
                <View style={styles.activeBadge}>
                  <View style={styles.activeDot} />
                  <Text style={styles.activeBadgeText}>Active</Text>
                </View>
              </View>
              <Text style={styles.rowSub}>Pay cash directly when your order arrives</Text>
            </View>
            <MaterialIcons name="check-circle" size={22} color={theme.colors.martPrimary} />
          </View>
        </View>

        {/* UPI Section */}
        <Text style={styles.sectionLabel}>UPI</Text>
        <View style={styles.groupCard}>
          <View style={styles.upiAppsRow}>
            {UPI_APPS.map((app) => (
              <TouchableOpacity
                key={app.id}
                style={styles.upiAppTile}
                onPress={() => openAdd('UPI')}
                activeOpacity={0.8}
              >
                <View style={[styles.upiAppCircle, { backgroundColor: app.bg }]}>
                  <Text style={[styles.upiAppShort, { color: app.color }]}>{app.short}</Text>
                </View>
                <Text style={styles.upiAppName} numberOfLines={1}>
                  {app.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {upiMethods.length > 0 && (
            <View style={styles.innerDivider} />
          )}
          {upiMethods.map((item, idx) => renderSavedRow(item, idx === upiMethods.length - 1))}
        </View>

        {/* Credit & Debit Cards */}
        <Text style={styles.sectionLabel}>Cards</Text>
        <View style={styles.groupCard}>
          {cardMethods.length > 0 ? (
            cardMethods.map((item, idx) => renderSavedRow(item, idx === cardMethods.length - 1))
          ) : (
            <TouchableOpacity
              style={styles.row}
              onPress={() => openAdd('Card')}
              activeOpacity={0.8}
            >
              <View style={[styles.iconTile, { backgroundColor: '#F3EFFE' }]}>
                <MaterialIcons name="credit-card" size={20} color="#7C3AED" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>Add Credit / Debit Card</Text>
                <Text style={styles.rowSub}>Visa, Mastercard, RuPay</Text>
              </View>
              <MaterialIcons name="add-circle-outline" size={20} color={theme.colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Wallets & Others */}
        <Text style={styles.sectionLabel}>Wallets</Text>
        <View style={styles.groupCard}>
          <View style={[styles.row, otherMethods.length > 0 && styles.rowBorder]}>
            <View style={[styles.iconTile, { backgroundColor: theme.colors.primaryLight }]}>
              <MaterialIcons name="account-balance-wallet" size={20} color={theme.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Gaon Zaika Wallet</Text>
              <Text style={styles.rowSub}>Instant refunds & cashback</Text>
            </View>
            <View style={styles.soonPill}>
              <Text style={styles.soonPillText}>Soon</Text>
            </View>
          </View>
          {otherMethods.map((item, idx) => renderSavedRow(item, idx === otherMethods.length - 1))}
        </View>

        {/* Security Note */}
        <View style={styles.trustNote}>
          <MaterialIcons name="verified-user" size={16} color={theme.colors.martPrimary} />
          <Text style={styles.trustNoteText}>
            Cash on Delivery is live right now for all orders. Saved digital methods prepare you for upcoming instant checkout.
          </Text>
        </View>
      </ScrollView>

      {/* Bottom CTA */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => openAdd('UPI')}
          activeOpacity={0.9}
        >
          <MaterialIcons name="add" size={21} color="#FFFFFF" />
          <Text style={styles.addText}>Add Payment Method</Text>
        </TouchableOpacity>
      </View>

      {/* Light Add Modal */}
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
              <Text style={styles.modalTitle}>Add Payment Method</Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <MaterialIcons name="close" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Method Type</Text>
            <View style={styles.typeChipsRow}>
              {METHOD_TYPES.map((itemType) => {
                const active = type === itemType;
                return (
                  <TouchableOpacity
                    key={itemType}
                    style={[styles.typeChip, active && styles.typeChipActive]}
                    onPress={() => setType(itemType)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                      {itemType}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Details</Text>
            <TextInput
              style={styles.input}
              value={details}
              onChangeText={setDetails}
              placeholder={
                type === 'UPI'
                  ? 'e.g., name@okaxis'
                  : type === 'Card'
                  ? 'e.g., **** 1234'
                  : 'Wallet ID or label'
              }
              placeholderTextColor={theme.colors.textTertiary}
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
                style={[styles.saveButton, !details.trim() && { opacity: 0.6 }]}
                disabled={!details.trim()}
                activeOpacity={0.9}
              >
                <Text style={styles.saveButtonText}>Save Method</Text>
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

  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 12,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 4,
    ...theme.shadow.sm,
  },
  codCard: {
    borderColor: '#C8EED4',
    backgroundColor: '#FAFEFB',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.text,
  },
  rowSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.martPrimaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.round,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.martPrimary,
  },
  activeBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: theme.colors.martPrimary,
  },
  soonPill: {
    backgroundColor: theme.colors.canvas,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.round,
  },
  soonPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textTertiary,
  },
  removeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.errorLight,
    justifyContent: 'center',
    alignItems: 'center',
  },

  upiAppsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 14,
  },
  upiAppTile: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  upiAppCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  upiAppShort: {
    fontSize: 14,
    fontWeight: '900',
  },
  upiAppName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.text,
  },
  innerDivider: {
    height: 1,
    backgroundColor: '#F1F3F6',
  },

  trustNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 13,
    marginTop: 18,
  },
  trustNoteText: {
    flex: 1,
    fontSize: 12,
    color: theme.colors.textSecondary,
    lineHeight: 18,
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
  typeChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  typeChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
    borderWidth: 1.5,
    borderColor: '#ECEEF2',
    alignItems: 'center',
  },
  typeChipActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  typeChipText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  typeChipTextActive: {
    color: theme.colors.primaryDark,
    fontWeight: '800',
  },
  input: {
    width: '100%',
    backgroundColor: '#F8F9FA',
    borderColor: '#E8EBEF',
    borderWidth: 1.5,
    borderRadius: 14,
    marginBottom: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14.5,
    color: theme.colors.text,
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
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
  saveButton: {
    flex: 1.5,
    backgroundColor: theme.colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default PaymentMethodsScreen;
