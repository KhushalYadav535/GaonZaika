import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../utils/theme';

const C = {
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
  primaryBorder: '#FFD7B5',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  hairline: '#F1F3F6',
};

const STATUS_STEPS = [
  { key: 'placed', label: 'Placed', icon: 'receipt-long' },
  { key: 'confirmed', label: 'Confirmed', icon: 'check-circle' },
  { key: 'preparing', label: 'Preparing', icon: 'restaurant' },
  { key: 'delivery', label: 'On Way', icon: 'electric-moped' },
  { key: 'delivered', label: 'Delivered', icon: 'task-alt' },
];

const getStepIndex = (status) => {
  switch (status) {
    case 'Order Placed':
      return 0;
    case 'Accepted':
      return 1;
    case 'Preparing':
      return 2;
    case 'Out for Delivery':
    case 'Arriving Soon':
      return 3;
    case 'Delivered':
      return 4;
    default:
      return -1;
  }
};

const OrderProgressStepper = ({ status }) => {
  if (status === 'Cancelled' || status === 'Delivered') return null;
  const currentStep = getStepIndex(status);

  return (
    <View style={s.stepperWrap}>
      <View style={s.stepperTrackRow}>
        {STATUS_STEPS.map((step, idx) => {
          const isDone = idx < currentStep;
          const isCurrent = idx === currentStep;
          const isLast = idx === STATUS_STEPS.length - 1;
          return (
            <React.Fragment key={step.key}>
              <View style={s.stepNode}>
                <View
                  style={[
                    s.stepIconCircle,
                    isDone && s.stepIconCircleDone,
                    isCurrent && s.stepIconCircleCurrent,
                  ]}
                >
                  <MaterialIcons
                    name={isDone ? 'check' : step.icon}
                    size={isDone ? 13 : 12}
                    color={isDone || isCurrent ? '#FFFFFF' : C.textMuted}
                  />
                </View>
                <Text
                  style={[
                    s.stepLabel,
                    isDone && s.stepLabelDone,
                    isCurrent && s.stepLabelCurrent,
                  ]}
                  numberOfLines={1}
                >
                  {step.label}
                </Text>
              </View>
              {!isLast && (
                <View
                  style={[
                    s.stepConnector,
                    idx < currentStep && s.stepConnectorDone,
                    idx === currentStep && s.stepConnectorActive,
                  ]}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  stepperWrap: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: C.hairline,
  },
  stepperTrackRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  stepNode: {
    alignItems: 'center',
    width: 48,
  },
  stepIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#ECEEF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIconCircleDone: {
    backgroundColor: C.emerald,
  },
  stepIconCircleCurrent: {
    backgroundColor: C.primary,
    borderWidth: 3,
    borderColor: C.primarySoft,
  },
  stepLabel: {
    fontSize: 9.5,
    color: C.textMuted,
    fontWeight: '700',
    marginTop: 5,
    textAlign: 'center',
  },
  stepLabelDone: {
    color: C.emerald,
    fontWeight: '700',
  },
  stepLabelCurrent: {
    color: C.primaryDeep,
    fontWeight: '900',
  },
  stepConnector: {
    flex: 1,
    height: 2.5,
    backgroundColor: '#ECEEF2',
    marginTop: 12,
    marginHorizontal: -4,
    borderRadius: 2,
  },
  stepConnectorDone: {
    backgroundColor: C.emerald,
  },
  stepConnectorActive: {
    backgroundColor: C.primaryBorder,
  },
});

export default OrderProgressStepper;
