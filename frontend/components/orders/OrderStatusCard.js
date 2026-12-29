import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { MotiView } from 'moti';
import { theme } from '../../utils/theme';
import { getRestaurantImageUrl } from '../../utils/imageUtils';
import MapTrackerWebView from '../MapTrackerWebView';
import OrderProgressStepper from './OrderProgressStepper';

const C = {
  canvas: theme?.colors?.canvas || '#F6F7F9',
  card: '#FFFFFF',
  cardBorder: theme?.colors?.cardBorder || '#ECEEF2',
  hairline: '#F1F3F6',
  text: theme?.colors?.text || '#0F172A',
  textSec: theme?.colors?.textSecondary || '#5B6270',
  textMuted: theme?.colors?.textTertiary || '#8E96A4',
  primary: theme?.colors?.primary || '#FC8019',
  primaryDeep: theme?.colors?.primaryDark || '#E26D07',
  primarySoft: theme?.colors?.primaryLight || '#FFF4EB',
  primaryBorder: '#FFD7B5',
  emerald: theme?.colors?.martPrimary || '#0C831F',
  emeraldSoft: theme?.colors?.martPrimaryLight || '#ECFBF4',
  emeraldBorder: '#C6F0D6',
  error: theme?.colors?.error || '#E43B4F',
  errorSoft: theme?.colors?.errorLight || '#FEF2F2',
  gold: theme?.colors?.gold || '#D97706',
  goldSoft: theme?.colors?.goldLight || '#FFF8E6',
  goldBorder: '#FDE68A',
  info: theme?.colors?.info || '#2563EB',
  infoSoft: theme?.colors?.infoLight || '#EFF6FF',
};

const getStatusMeta = (status, orderType) => {
  const isGrocery = orderType === 'grocery';
  switch (status) {
    case 'Order Placed':
      return {
        label: 'Order Placed',
        headline: 'Waiting for confirmation',
        eta: 'Est. 25–35 mins',
        color: C.gold,
        bg: C.goldSoft,
        border: C.goldBorder,
        icon: 'receipt-long',
      };
    case 'Accepted':
      return {
        label: 'Confirmed',
        headline: isGrocery ? 'Store confirmed your list' : 'Kitchen accepted your order',
        eta: 'Est. 20–30 mins',
        color: C.info,
        bg: C.infoSoft,
        border: '#BFDBFE',
        icon: 'check-circle',
      };
    case 'Preparing':
      return {
        label: isGrocery ? 'Packing' : 'Preparing',
        headline: isGrocery ? 'Packing fresh groceries' : 'Chef is preparing your meal',
        eta: 'Est. 15–25 mins',
        color: C.primaryDeep,
        bg: C.primarySoft,
        border: C.primaryBorder,
        icon: 'restaurant',
      };
    case 'Out for Delivery':
      return {
        label: 'On The Way',
        headline: 'Rider is heading to you',
        eta: 'Live GPS tracking',
        color: C.emerald,
        bg: C.emeraldSoft,
        border: C.emeraldBorder,
        icon: 'electric-moped',
      };
    case 'Arriving Soon':
      return {
        label: 'Arriving Soon',
        headline: 'Rider is almost at your door',
        eta: '2–5 mins away',
        color: C.primaryDeep,
        bg: C.primarySoft,
        border: C.primaryBorder,
        icon: 'notifications-active',
      };
    case 'Delivered':
      return {
        label: 'Delivered',
        headline: 'Delivered',
        eta: '',
        color: C.emerald,
        bg: C.emeraldSoft,
        border: C.emeraldBorder,
        icon: 'task-alt',
      };
    case 'Cancelled':
      return {
        label: 'Cancelled',
        headline: 'Cancelled',
        eta: '',
        color: C.error,
        bg: C.errorSoft,
        border: '#FECACA',
        icon: 'cancel',
      };
    default:
      return {
        label: status,
        headline: status,
        eta: '',
        color: C.textSec,
        bg: C.canvas,
        border: C.cardBorder,
        icon: 'receipt',
      };
  }
};

const OrderStatusCard = ({
  item,
  index,
  isExpanded,
  isImageFailed,
  restaurantCoords,
  customerCoords,
  driverCoords,
  onToggleExpand,
  onImageError,
  onCancelOrder,
  onReorder,
  onRateOrder,
}) => {
  const orderKey = String(item.id || item._id);
  const isDelivered = item.status === 'Delivered';
  const isCancelled = item.status === 'Cancelled';
  const isActive = !isDelivered && !isCancelled;
  const statusMeta = getStatusMeta(item.status, item.orderType);

  const restaurantName =
    item.orderType === 'grocery'
      ? 'Gaon Mart'
      : item.restaurantName || item.restaurantId?.name || 'Restaurant';

  const restaurantAddress =
    typeof item.restaurantId?.address === 'object'
      ? item.restaurantId?.address?.fullAddress || item.restaurantId?.address?.street || 'Local Area'
      : item.restaurantId?.address || 'Local Area';

  const rawRestImg =
    item.orderType !== 'grocery' && item.restaurantId?.image
      ? getRestaurantImageUrl(item.restaurantId.image)
      : null;
  const showThumb = Boolean(rawRestImg) && !isImageFailed;

  const formattedDate = item.timestamp
    ? new Date(item.timestamp).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }) +
      ' • ' +
      new Date(item.timestamp).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Recent Order';

  const orderNumber = item.orderId || (item._id ? item._id.slice(-6).toUpperCase() : '0000');

  return (
    <MotiView
      from={{ opacity: 0, translateY: 12 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: 'timing', duration: 240, delay: Math.min(index * 45, 220) }}
      style={[s.orderCard, isActive && s.orderCardActive]}
    >
      {/* Active Order Prominent ETA / Live Status Strip */}
      {isActive && (
        <View
          style={[
            s.activeEtaBanner,
            { backgroundColor: statusMeta.bg, borderColor: statusMeta.border },
          ]}
        >
          <View style={s.activeEtaLeft}>
            <View style={[s.activeEtaDot, { backgroundColor: statusMeta.color }]} />
            <Text style={[s.activeEtaHeadline, { color: statusMeta.color }]} numberOfLines={1}>
              {statusMeta.headline}
            </Text>
          </View>
          {!!statusMeta.eta && (
            <View style={s.etaChipWhite}>
              <Text style={[s.etaChipText, { color: statusMeta.color }]}>{statusMeta.eta}</Text>
            </View>
          )}
        </View>
      )}

      {/* Restaurant Header Row */}
      <View style={s.cardHeader}>
        <View
          style={[
            s.restThumbBox,
            item.orderType === 'grocery' && { backgroundColor: C.emeraldSoft },
          ]}
        >
          {showThumb ? (
            <Image
              source={{ uri: rawRestImg }}
              style={s.restThumbImg}
              contentFit="cover"
              transition={180}
              cachePolicy="memory-disk"
              onError={() => onImageError(orderKey)}
            />
          ) : (
            <MaterialIcons
              name={item.orderType === 'grocery' ? 'storefront' : 'restaurant'}
              size={21}
              color={item.orderType === 'grocery' ? C.emerald : C.primary}
            />
          )}
        </View>

        <View style={s.restInfoCol}>
          <Text style={s.restName} numberOfLines={1}>
            {restaurantName}
          </Text>
          <Text style={s.orderMetaText} numberOfLines={1}>
            #{orderNumber} • {restaurantAddress}
          </Text>
        </View>

        <View
          style={[
            s.statusPill,
            { backgroundColor: statusMeta.bg, borderColor: statusMeta.border },
          ]}
        >
          <MaterialIcons name={statusMeta.icon} size={12.5} color={statusMeta.color} />
          <Text style={[s.statusPillText, { color: statusMeta.color }]}>{statusMeta.label}</Text>
        </View>
      </View>

      {/* 5-Step Milestone Timeline for active orders */}
      <OrderProgressStepper status={item.status} />

      {/* Live Map Tracker (framed cleanly inside rounded 16px card) */}
      {['Out for Delivery', 'Arriving Soon'].includes(item.status) && (
        <View style={s.mapWrapper}>
          <MapTrackerWebView
            status={item.status}
            restaurantCoords={restaurantCoords}
            customerCoords={customerCoords}
            driverCoords={driverCoords}
          />
        </View>
      )}

      {/* Delivery Partner Card (soft emerald with 1-tap Call) */}
      {item.deliveryPersonId && isActive && (
        <View style={s.riderCard}>
          <View style={s.riderAvatar}>
            <MaterialIcons name="sports-motorsports" size={20} color={C.emerald} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.riderName} numberOfLines={1}>
              {item.deliveryPersonId.name || 'Delivery Partner'}
            </Text>
            <Text style={s.riderRole}>Your Gaon Zaika delivery hero</Text>
          </View>
          <TouchableOpacity
            style={s.callBtn}
            activeOpacity={0.85}
            onPress={() => {
              const ph = item.deliveryPersonId.phone;
              if (ph) Alert.alert('Contact Rider', `Calling ${ph}...`);
              else Alert.alert('Notice', 'Rider contact info is currently unavailable.');
            }}
          >
            <MaterialIcons name="phone" size={15} color="#FFFFFF" />
            <Text style={s.callBtnText}>Call</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Itemized Veg / Non-Veg Rows */}
      <View style={s.itemsSection}>
        {(item.items || []).map((dish, i) => {
          const isVeg = dish.isVeg !== false;
          return (
            <View key={i} style={s.dishRow}>
              <View style={s.dishLeft}>
                <View style={[s.vegSquare, { borderColor: isVeg ? C.emerald : C.error }]}>
                  <View style={[s.vegCircle, { backgroundColor: isVeg ? C.emerald : C.error }]} />
                </View>
                <Text style={s.dishName} numberOfLines={1}>
                  <Text style={s.dishQty}>{dish.quantity || 1} × </Text>
                  {dish.name}
                </Text>
              </View>
              <Text style={s.dishPrice}>₹{(dish.price || 0) * (dish.quantity || 1)}</Text>
            </View>
          );
        })}
      </View>

      {/* Cancellation Reason */}
      {isCancelled && item.cancellationReason && (
        <View style={s.cancelledBox}>
          <MaterialIcons name="info-outline" size={14} color={C.error} />
          <Text style={s.cancelledReasonText}>Reason: {item.cancellationReason}</Text>
        </View>
      )}

      {/* Footer: Date + Expandable Receipt + Total */}
      <View style={s.cardFooter}>
        <View style={{ flex: 1 }}>
          <Text style={s.footerDate}>{formattedDate}</Text>
          <TouchableOpacity
            style={s.billDetailsToggle}
            activeOpacity={0.75}
            onPress={() => onToggleExpand(item.id || item._id)}
          >
            <Text style={s.billDetailsToggleText}>
              {isExpanded ? 'Hide receipt' : 'View receipt'}
            </Text>
            <MaterialIcons
              name={isExpanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
              size={15}
              color={C.primaryDeep}
            />
          </TouchableOpacity>
        </View>

        <View style={s.footerRight}>
          <Text style={s.footerTotalLabel}>Total Paid</Text>
          <Text style={s.footerTotalAmount}>₹{item.totalAmount || item.subtotal || 0}</Text>
        </View>
      </View>

      {/* Expandable Receipt Summary */}
      {isExpanded && (
        <MotiView
          from={{ opacity: 0, translateY: -4 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 180 }}
          style={s.billBreakdownBox}
        >
          <View style={s.billBreakdownRow}>
            <Text style={s.billLabel}>Item Total</Text>
            <Text style={s.billVal}>₹{item.subtotal || item.totalAmount || 0}</Text>
          </View>
          {item.deliveryFee !== undefined && (
            <View style={s.billBreakdownRow}>
              <Text style={s.billLabel}>Delivery Fee</Text>
              <Text
                style={[
                  s.billVal,
                  item.deliveryFee === 0 && { color: C.emerald, fontWeight: '800' },
                ]}
              >
                {item.deliveryFee === 0 ? 'FREE' : `₹${item.deliveryFee}`}
              </Text>
            </View>
          )}
          {item.couponDiscount > 0 && (
            <View style={s.billBreakdownRow}>
              <Text style={[s.billLabel, { color: C.emerald, fontWeight: '600' }]}>
                Discount ({item.couponCode || 'Coupon'})
              </Text>
              <Text style={[s.billVal, { color: C.emerald, fontWeight: '800' }]}>
                -₹{item.couponDiscount}
              </Text>
            </View>
          )}
          {item.paymentMethod && (
            <View style={s.billBreakdownRow}>
              <Text style={s.billLabel}>Payment Mode</Text>
              <Text style={s.billVal}>{item.paymentMethod}</Text>
            </View>
          )}
        </MotiView>
      )}

      {/* Action Buttons Row */}
      <View style={s.cardActionsRow}>
        {['Order Placed', 'Accepted', 'Preparing'].includes(item.status) && (
          <TouchableOpacity
            style={s.cancelBtn}
            activeOpacity={0.85}
            onPress={() => onCancelOrder(item.id || item._id)}
          >
            <MaterialIcons name="close" size={15} color={C.error} />
            <Text style={s.cancelBtnText}>Cancel Order</Text>
          </TouchableOpacity>
        )}

        {isDelivered && (
          <>
            <TouchableOpacity
              style={s.reorderActionBtn}
              activeOpacity={0.88}
              onPress={() => onReorder(item)}
            >
              <MaterialIcons name="replay" size={15} color="#FFFFFF" />
              <Text style={s.reorderActionText}>Reorder</Text>
            </TouchableOpacity>

            {item.rating ? (
              <View style={s.ratedBadgePill}>
                <MaterialIcons name="star" size={14} color={C.gold} />
                <Text style={s.ratedBadgeText}>{item.rating}.0 Rated</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={s.rateActionBtn}
                activeOpacity={0.88}
                onPress={() => onRateOrder(item)}
              >
                <MaterialIcons name="star-outline" size={15} color={C.primaryDeep} />
                <Text style={s.rateActionText}>Rate Order</Text>
              </TouchableOpacity>
            )}
          </>
        )}

        <TouchableOpacity
          style={s.helpActionBtn}
          activeOpacity={0.85}
          onPress={() => {
            Alert.alert(
              'Customer Support',
              `Need help with Order #${orderNumber}?\n\nOur team is available 24/7 to resolve any delivery or payment inquiries.`,
              [{ text: 'OK' }]
            );
          }}
        >
          <MaterialIcons name="support-agent" size={15} color={C.textSec} />
          <Text style={s.helpActionText}>Help</Text>
        </TouchableOpacity>
      </View>
    </MotiView>
  );
};

const s = StyleSheet.create({
  orderCard: {
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: C.cardBorder,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  orderCardActive: {
    borderColor: C.primaryBorder,
    shadowOpacity: 0.08,
    elevation: 3,
  },
  activeEtaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    gap: 8,
  },
  activeEtaLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 },
  activeEtaDot: { width: 7, height: 7, borderRadius: 3.5 },
  activeEtaHeadline: { fontSize: 12.5, fontWeight: '800', flexShrink: 1 },
  etaChipWhite: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  etaChipText: { fontSize: 10.5, fontWeight: '800' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  restThumbBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  restThumbImg: { width: '100%', height: '100%' },
  restInfoCol: { flex: 1 },
  restName: { fontSize: 15.5, fontWeight: '800', color: C.text },
  orderMetaText: { fontSize: 11.5, color: C.textSec, marginTop: 2 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusPillText: { fontSize: 10.5, fontWeight: '800' },
  mapWrapper: {
    height: 192,
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 14,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  riderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.emeraldSoft,
    borderWidth: 1,
    borderColor: C.emeraldBorder,
    borderRadius: 14,
    padding: 11,
    marginTop: 12,
    gap: 10,
  },
  riderAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.emeraldBorder,
  },
  riderName: { fontSize: 13.5, fontWeight: '800', color: '#065F16' },
  riderRole: { fontSize: 11, color: '#15803D', marginTop: 1 },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.emerald,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 18,
  },
  callBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  itemsSection: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.hairline,
  },
  dishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  dishLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 },
  vegSquare: {
    width: 13.5,
    height: 13.5,
    borderWidth: 1.3,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    backgroundColor: '#FFFFFF',
  },
  vegCircle: { width: 5.5, height: 5.5, borderRadius: 3 },
  dishName: { fontSize: 13, color: C.text, fontWeight: '600', flexShrink: 1 },
  dishQty: { fontWeight: '800', color: C.text },
  dishPrice: { fontSize: 13, fontWeight: '700', color: C.text },
  cancelledBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.errorSoft,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  cancelledReasonText: { fontSize: 12, color: C.error, fontWeight: '600', flex: 1 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.hairline,
  },
  footerDate: { fontSize: 11.5, color: C.textMuted, fontWeight: '500' },
  billDetailsToggle: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 3 },
  billDetailsToggleText: { fontSize: 11.5, fontWeight: '800', color: C.primaryDeep },
  footerRight: { alignItems: 'flex-end' },
  footerTotalLabel: { fontSize: 10.5, color: C.textMuted, fontWeight: '600' },
  footerTotalAmount: { fontSize: 16.5, fontWeight: '900', color: C.text },
  billBreakdownBox: {
    backgroundColor: C.canvas,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  billBreakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  billLabel: { fontSize: 12, color: C.textSec, fontWeight: '500' },
  billVal: { fontSize: 12, fontWeight: '700', color: C.text },
  cardActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  reorderActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primary,
    paddingVertical: 10.5,
    borderRadius: 14,
    gap: 5,
  },
  reorderActionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  rateActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.3,
    borderColor: C.primaryBorder,
    paddingVertical: 10,
    borderRadius: 14,
    gap: 5,
  },
  rateActionText: { color: C.primaryDeep, fontSize: 13, fontWeight: '800' },
  ratedBadgePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.goldSoft,
    borderWidth: 1,
    borderColor: C.goldBorder,
    paddingVertical: 10,
    borderRadius: 14,
    gap: 4,
  },
  ratedBadgeText: { fontSize: 12.5, fontWeight: '800', color: '#92400E' },
  cancelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.errorSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 10,
    borderRadius: 14,
    gap: 5,
  },
  cancelBtnText: { color: C.error, fontSize: 12.5, fontWeight: '800' },
  helpActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.cardBorder,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 14,
    gap: 4,
  },
  helpActionText: { fontSize: 12, fontWeight: '700', color: C.textSec },
});

export default OrderStatusCard;
