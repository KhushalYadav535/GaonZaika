import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../utils/theme';

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  error: theme?.colors?.error || '#E43B4F',
};

const OrderCancelModal = ({
  visible,
  reason,
  onChangeReason,
  onClose,
  onConfirm,
}) => (
  <Modal
    visible={visible}
    transparent
    animationType="fade"
    onRequestClose={onClose}
  >
    <View style={s.modalOverlay}>
      <View style={s.modalSheet}>
        <View style={s.sheetHandle} />
        <View style={s.modalTopBar}>
          <Text style={s.modalTitle}>Cancel Order</Text>
          <TouchableOpacity style={s.modalCloseCircle} onPress={onClose}>
            <MaterialIcons name="close" size={18} color={C.textSec} />
          </TouchableOpacity>
        </View>
        <Text style={s.modalSub}>
          Please share a brief reason so we can improve your experience:
        </Text>
        <TextInput
          style={s.modalTextArea}
          placeholder="e.g. Changed my mind, ordered by mistake..."
          placeholderTextColor={C.textMuted}
          value={reason}
          onChangeText={onChangeReason}
          multiline
          numberOfLines={3}
        />
        <View style={s.modalActionsRow}>
          <TouchableOpacity style={s.modalCancelBtn} onPress={onClose}>
            <Text style={s.modalCancelBtnText}>Keep Order</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.modalConfirmBtn} onPress={onConfirm}>
            <Text style={s.modalConfirmBtnText}>Cancel Order</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  </Modal>
);

const s = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DDE2EA',
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  modalTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: C.text,
  },
  modalCloseCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSub: {
    fontSize: 12.5,
    color: C.textSec,
    marginBottom: 14,
  },
  modalTextArea: {
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: 14,
    padding: 12,
    fontSize: 13.5,
    color: C.text,
    textAlignVertical: 'top',
    minHeight: 78,
    backgroundColor: C.canvas,
    marginBottom: 16,
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: C.textSec,
  },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: C.error,
  },
  modalConfirmBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default OrderCancelModal;
