import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { apiService } from '../../services/apiService';
import { showToast } from '../ToastProvider';

/**
 * Light-theme Coming Soon / Paused / Outside-Zone Waitlist banner.
 * Renders null whenever the active service (Food or Gaon Mart) is live or zone data isn't loaded.
 */
const ZoneServiceBanner = ({ zoneCheck, activeTab = 'food', onChangeLocation }) => {
  const [joining, setJoining] = useState(false);
  const [joinedZoneId, setJoinedZoneId] = useState(null);

  if (!zoneCheck) return null;

  const isMart = activeTab === 'mart';
  const serviceInfo = zoneCheck.services ? zoneCheck.services[isMart ? 'mart' : 'food'] : null;

  // If the currently selected tab is LIVE, don't show any warning banner
  if (serviceInfo ? serviceInfo.serviceable : zoneCheck.serviceable) {
    return null;
  }

  const state = serviceInfo?.state || zoneCheck.state || 'outside_zone';
  const targetZoneId = serviceInfo?.zoneId || zoneCheck.zone?._id || null;
  const targetZoneName = serviceInfo?.zoneName || zoneCheck.zone?.name || 'your area';
  const alreadyJoined = Boolean(targetZoneId && joinedZoneId === String(targetZoneId));
  const serviceLabel = isMart ? 'Gaon Mart' : 'Food Delivery';

  const handleJoinWaitlist = async () => {
    if (!targetZoneId || joining || alreadyJoined) return;
    setJoining(true);
    try {
      const res = await apiService.joinZoneWaitlist(targetZoneId);
      if (res.data?.success) {
        setJoinedZoneId(String(targetZoneId));
        showToast(res.data.message || `Added to ${targetZoneName} waitlist!`, 'success');
      } else {
        showToast(res.data?.message || 'Could not join waitlist right now.', 'warning');
      }
    } catch {
      showToast('Unable to join waitlist right now. Please try again.', 'error');
    } finally {
      setJoining(false);
    }
  };

  const palette =
    state === 'paused'
      ? { bg: '#FEF2F2', border: '#FECACA', iconBg: '#FEE2E2', accent: '#DC2626', icon: 'pause-circle-filled' }
      : state === 'coming_soon'
        ? { bg: '#FFFBEB', border: '#FDE68A', iconBg: '#FEF3C7', accent: '#D97706', icon: 'rocket-launch' }
        : { bg: '#EFF6FF', border: '#BFDBFE', iconBg: '#DBEAFE', accent: '#2563EB', icon: 'location-off' };

  const title =
    state === 'paused'
      ? `${serviceLabel} temporarily paused`
      : state === 'coming_soon'
        ? `${serviceLabel} coming soon to ${targetZoneName}`
        : `${serviceLabel} not live at this pin yet`;

  const subtitle =
    state === 'paused'
      ? zoneCheck.message || `We'll resume deliveries in ${targetZoneName} shortly.`
      : state === 'coming_soon'
        ? `We're onboarding local ${isMart ? 'stores' : 'kitchens'} & riders nearby. Join the waitlist to unlock launch offers!`
        : zoneCheck.nearestLiveZone
          ? `Nearest live area is ${zoneCheck.nearestLiveZone.name} (${zoneCheck.nearestLiveZone.distanceKm} km away).`
          : 'Try picking a nearby town or join the waitlist when available.';

  return (
    <View style={[s.card, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <View style={s.topRow}>
        <View style={[s.iconCircle, { backgroundColor: palette.iconBg }]}>
          <MaterialIcons name={palette.icon} size={20} color={palette.accent} />
        </View>
        <View style={s.textWrap}>
          <Text style={s.title}>{title}</Text>
          <Text style={s.subtitle}>{subtitle}</Text>
        </View>
      </View>

      <View style={s.actions}>
        {state === 'coming_soon' && targetZoneId ? (
          <TouchableOpacity
            style={[
              s.primaryBtn,
              { backgroundColor: alreadyJoined ? '#0C831F' : palette.accent },
            ]}
            activeOpacity={0.85}
            disabled={joining || alreadyJoined}
            onPress={handleJoinWaitlist}
          >
            {joining ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <MaterialIcons
                  name={alreadyJoined ? 'check-circle' : 'notifications-active'}
                  size={15}
                  color="#FFFFFF"
                />
                <Text style={s.primaryBtnText}>
                  {alreadyJoined ? 'Joined Waitlist' : 'Join Waitlist'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}

        {onChangeLocation ? (
          <TouchableOpacity style={s.secondaryBtn} activeOpacity={0.85} onPress={onChangeLocation}>
            <MaterialIcons name="edit-location-alt" size={14} color="#0F172A" />
            <Text style={s.secondaryBtnText}>Change Area</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  card: {
    marginHorizontal: 14,
    marginTop: 10,
    marginBottom: 4,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 16.5,
    color: '#4B5563',
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7.5,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  secondaryBtnText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default ZoneServiceBanner;
