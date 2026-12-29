import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../utils/theme';

const QUICK_PRESETS = [
  { label: '9 AM – 10 PM', open: '09:00 AM', close: '10:00 PM' },
  { label: '10 AM – 11 PM', open: '10:00 AM', close: '11:00 PM' },
  { label: '11 AM – 11:30 PM', open: '11:00 AM', close: '11:30 PM' },
  { label: '24 Hours', open: '12:00 AM', close: '11:59 PM' },
];

const BusinessHoursModal = ({ visible, onClose, hours, onSave }) => {
  const [open, setOpen] = useState(hours?.open || '10:00 AM');
  const [close, setClose] = useState(hours?.close || '10:00 PM');

  useEffect(() => {
    if (visible) {
      setOpen(hours?.open || '10:00 AM');
      setClose(hours?.close || '10:00 PM');
    }
  }, [visible, hours]);

  const handleSave = () => {
    onSave({ open: open.trim(), close: close.trim() });
    onClose();
  };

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
              <MaterialIcons name="schedule" size={22} color={theme.colors.partnerPrimaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Business Hours</Text>
              <Text style={styles.subtitle}>Set when customers can place orders</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <MaterialIcons name="close" size={22} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>QUICK PRESETS</Text>
          <View style={styles.presetRow}>
            {QUICK_PRESETS.map((preset) => {
              const active = open === preset.open && close === preset.close;
              return (
                <TouchableOpacity
                  key={preset.label}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => {
                    setOpen(preset.open);
                    setClose(preset.close);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.presetText, active && styles.presetTextActive]}>
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.inputRow}>
            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>Opens At</Text>
              <View style={styles.inputBox}>
                <MaterialIcons name="wb-sunny" size={18} color={theme.colors.partnerPending} />
                <TextInput
                  style={styles.input}
                  value={open}
                  onChangeText={setOpen}
                  placeholder="10:00 AM"
                  placeholderTextColor={theme.colors.textTertiary}
                />
              </View>
            </View>

            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>Closes At</Text>
              <View style={styles.inputBox}>
                <MaterialIcons name="nights-stay" size={18} color={theme.colors.partnerInfo} />
                <TextInput
                  style={styles.input}
                  value={close}
                  onChangeText={setClose}
                  placeholder="10:00 PM"
                  placeholderTextColor={theme.colors.textTertiary}
                />
              </View>
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn} activeOpacity={0.8}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSave} style={styles.saveBtn} activeOpacity={0.85}>
              <MaterialIcons name="check" size={18} color="#FFFFFF" />
              <Text style={styles.saveText}>Save Hours</Text>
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
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
    borderTopWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D5DBE3',
    alignSelf: 'center',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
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
    fontSize: 13,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.partnerCanvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.textTertiary,
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
  },
  presetChipActive: {
    backgroundColor: theme.colors.partnerPrimaryLight,
    borderColor: theme.colors.partnerPrimary,
  },
  presetText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  presetTextActive: {
    color: theme.colors.partnerPrimaryDark,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  inputCol: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.partnerCanvas,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.text,
    padding: 0,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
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
  cancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  saveBtn: {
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
  saveText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default BusinessHoursModal;
