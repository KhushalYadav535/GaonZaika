import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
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
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
};

const COMPLIMENT_CHIPS = [
  'Super Fast Delivery',
  'Delicious Taste',
  'Great Packaging',
  'Hot & Fresh',
  'Value for Money',
  'Good Portions',
];

const OrderRateModal = ({
  visible,
  orderId,
  selectedRating,
  onSelectRating,
  selectedCompliments,
  onToggleCompliment,
  reviewText,
  onChangeReviewText,
  loading,
  onClose,
  onSubmit,
}) => (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    onRequestClose={onClose}
  >
    <View style={s.modalOverlay}>
      <View style={s.rateSheet}>
        <View style={s.sheetHandle} />
        <View style={s.modalTopBar}>
          <Text style={s.modalTitle}>Rate Your Order</Text>
          <TouchableOpacity style={s.modalCloseCircle} onPress={onClose}>
            <MaterialIcons name="close" size={18} color={C.textSec} />
          </TouchableOpacity>
        </View>
        <Text style={s.modalSub}>Order #{orderId}</Text>

        <View style={s.starsRow}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity
              key={star}
              onPress={() => onSelectRating(star)}
              activeOpacity={0.75}
              style={s.starTouch}
            >
              <MaterialIcons
                name={star <= selectedRating ? 'star' : 'star-border'}
                size={40}
                color={star <= selectedRating ? '#F59E0B' : '#CBD5E1'}
              />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={s.sentimentText}>
          {selectedRating === 0 && 'Tap a star to rate food & delivery'}
          {selectedRating === 1 && 'Poor experience'}
          {selectedRating === 2 && 'Needs improvement'}
          {selectedRating === 3 && 'Good taste'}
          {selectedRating === 4 && 'Very delicious!'}
          {selectedRating === 5 && 'Outstanding & fresh!'}
        </Text>

        <Text style={s.complimentsHeading}>What went well?</Text>
        <View style={s.complimentsWrap}>
          {COMPLIMENT_CHIPS.map((chip) => {
            const isSelected = selectedCompliments.has(chip);
            return (
              <TouchableOpacity
                key={chip}
                style={[s.complimentChip, isSelected && s.complimentChipSelected]}
                onPress={() => onToggleCompliment(chip)}
              >
                <Text style={[s.complimentText, isSelected && s.complimentTextSelected]}>
                  {chip}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TextInput
          style={s.modalTextArea}
          placeholder="Leave a helpful note for the restaurant & rider (optional)..."
          placeholderTextColor={C.textMuted}
          value={reviewText}
          onChangeText={onChangeReviewText}
          multiline
          numberOfLines={3}
        />

        <View style={s.modalActionsRow}>
          <TouchableOpacity style={s.modalCancelBtn} onPress={onClose}>
            <Text style={s.modalCancelBtnText}>Skip</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.modalPrimaryBtn, selectedRating === 0 && { opacity: 0.45 }]}
            disabled={selectedRating === 0 || loading}
            onPress={onSubmit}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={s.modalPrimaryBtnText}>Submit Review</Text>
            )}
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
  rateSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    maxHeight: '90%',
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
  modalPrimaryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: C.primary,
  },
  modalPrimaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 10,
  },
  starTouch: {
    padding: 4,
  },
  sentimentText: {
    textAlign: 'center',
    fontSize: 13.5,
    fontWeight: '800',
    color: C.text,
    marginBottom: 16,
  },
  complimentsHeading: {
    fontSize: 12.5,
    fontWeight: '800',
    color: C.text,
    marginBottom: 8,
  },
  complimentsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  complimentChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  complimentChipSelected: {
    backgroundColor: C.primarySoft,
    borderColor: C.primary,
  },
  complimentText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.textSec,
  },
  complimentTextSelected: {
    color: C.primaryDeep,
    fontWeight: '800',
  },
});

export default OrderRateModal;
