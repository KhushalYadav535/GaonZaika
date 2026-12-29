/**
 * Hyperlocal Zone Service (Pure, Zero-DB Functions)
 *
 * Mirrors Zomato / Swiggy / Toing zone operations:
 *  - Distance & geofence matching (polygon-first, circular Haversine fallback)
 *  - Zone-first rider ranking for order dispatch
 *  - Launch readiness checklist before taking a zone LIVE
 */

const EARTH_RADIUS_KM = 6371;

const toRad = (deg) => (deg * Math.PI) / 180;

const hasValidCoords = (lat, lng) =>
  Number.isFinite(Number(lat)) &&
  Number.isFinite(Number(lng)) &&
  Number(lat) >= -90 && Number(lat) <= 90 &&
  Number(lng) >= -180 && Number(lng) <= 180 &&
  !(Number(lat) === 0 && Number(lng) === 0);

/**
 * Extract { lat, lng } from GeoJSON { coordinates: [lng, lat] } or { lat, lng }.
 */
const extractLatLng = (geoOrObj) => {
  if (!geoOrObj) return null;
  if (Array.isArray(geoOrObj.coordinates) && geoOrObj.coordinates.length === 2) {
    const [lng, lat] = geoOrObj.coordinates;
    return hasValidCoords(lat, lng) ? { lat: Number(lat), lng: Number(lng) } : null;
  }
  const lat = geoOrObj.lat ?? geoOrObj.latitude;
  const lng = geoOrObj.lng ?? geoOrObj.longitude;
  return hasValidCoords(lat, lng) ? { lat: Number(lat), lng: Number(lng) } : null;
};

/**
 * Haversine great-circle distance between two points in km.
 */
const haversineDistanceKm = (lat1, lng1, lat2, lng2) => {
  if (!hasValidCoords(lat1, lng1) || !hasValidCoords(lat2, lng2)) return Infinity;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
};

/**
 * Ray-casting point-in-polygon check. Ring vertices are [lng, lat] pairs.
 */
const isPointInPolygon = (lat, lng, ring) => {
  if (!Array.isArray(ring) || ring.length < 3 || !hasValidCoords(lat, lng)) return false;
  const x = Number(lng);
  const y = Number(lat);
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = Number(ring[i][0]);
    const yi = Number(ring[i][1]);
    const xj = Number(ring[j][0]);
    const yj = Number(ring[j][1]);
    const intersect =
      yi > y !== yj > y &&
      x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
};

/**
 * Return the effective circular delivery radius for a specific service ('food' | 'mart') or overall max.
 */
const getEffectiveRadiusKm = (zone, service = null) => {
  const base = Number(zone?.radiusKm) || 0;
  const s = zone?.settings || {};
  const foodR = Number(s.foodRadiusKm) > 0 ? Number(s.foodRadiusKm) : base;
  const martR = Number(s.martRadiusKm) > 0 ? Number(s.martRadiusKm) : base;
  if (service === 'food') return foodR;
  if (service === 'mart' || service === 'grocery') return martR;
  return Math.max(foodR, martR, base);
};

const isServiceEnabledInZone = (zone, service) => {
  const s = zone?.settings || {};
  if (service === 'food') return s.foodEnabled !== false;
  if (service === 'mart' || service === 'grocery') return s.martEnabled !== false;
  return s.foodEnabled !== false || s.martEnabled !== false;
};

/**
 * Check whether (lat, lng) falls inside a Zone (uses polygon if defined, else service-specific radiusKm).
 */
const isPointInZone = (lat, lng, zone, service = null) => {
  if (!zone || !hasValidCoords(lat, lng)) return { inside: false, distanceKm: Infinity, radiusKm: 0 };
  const center = extractLatLng(zone.center);
  const distanceKm = center ? haversineDistanceKm(lat, lng, center.lat, center.lng) : Infinity;
  const radiusKm = getEffectiveRadiusKm(zone, service);

  const ring = zone.polygon?.coordinates?.[0];
  if (Array.isArray(ring) && ring.length >= 3) {
    return { inside: isPointInPolygon(lat, lng, ring), distanceKm, radiusKm };
  }

  return { inside: distanceKm <= radiusKm, distanceKm, radiusKm };
};

/**
 * Find the best matching zone covering (lat, lng).
 * Prefers live zones when multiple overlap, then shortest distance to center.
 * When `service` is 'food' or 'mart', enforces that service's enable flag & radius.
 */
const findMatchingZone = (lat, lng, zones = [], { liveOnly = false, service = null } = {}) => {
  if (!hasValidCoords(lat, lng) || !Array.isArray(zones)) return null;
  const candidates = [];

  for (const zone of zones) {
    if (!zone || zone.isActive === false) continue;
    if (liveOnly && zone.status !== 'live') continue;
    if (liveOnly && service && !isServiceEnabledInZone(zone, service)) continue;
    const { inside, distanceKm, radiusKm } = isPointInZone(lat, lng, zone, service);
    if (inside) {
      candidates.push({ zone, distanceKm, radiusKm });
    }
  }

  if (candidates.length === 0) return null;

  const statusRank = { live: 0, coming_soon: 1, paused: 2, draft: 3 };
  candidates.sort((a, b) => {
    const rankDiff = (statusRank[a.zone.status] ?? 9) - (statusRank[b.zone.status] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return a.distanceKm - b.distanceKm;
  });

  return candidates[0];
};

/**
 * Evaluate independent Food Delivery & Gaon Mart serviceability at (lat, lng).
 */
const evaluateServiceability = (lat, lng, zones = []) => {
  const buildForService = (service) => {
    const liveMatch = findMatchingZone(lat, lng, zones, { liveOnly: true, service });
    if (liveMatch) {
      const s = liveMatch.zone.settings || {};
      return {
        serviceable: true,
        state: 'live',
        distanceKm: liveMatch.distanceKm,
        radiusKm: liveMatch.radiusKm,
        zoneId: String(liveMatch.zone._id),
        zoneName: liveMatch.zone.name,
        deliveryFee: s.baseDeliveryFee ?? 20,
        eta: `${s.estimatedMinMins ?? 25}–${s.estimatedMaxMins ?? 40} mins`,
      };
    }

    const anyMatch = findMatchingZone(lat, lng, zones, { liveOnly: false, service });
    if (anyMatch && anyMatch.zone.status === 'paused') {
      return {
        serviceable: false,
        state: 'paused',
        distanceKm: anyMatch.distanceKm,
        radiusKm: anyMatch.radiusKm,
        zoneId: String(anyMatch.zone._id),
        zoneName: anyMatch.zone.name,
      };
    }

    const nearestComingSoon =
      anyMatch && anyMatch.zone.status === 'coming_soon'
        ? anyMatch
        : findNearestZone(lat, lng, zones, ['coming_soon']);
    if (nearestComingSoon) {
      return {
        serviceable: false,
        state: 'coming_soon',
        distanceKm: nearestComingSoon.distanceKm,
        zoneId: String(nearestComingSoon.zone._id),
        zoneName: nearestComingSoon.zone.name,
        waitlistCount: nearestComingSoon.zone.waitlistCount || 0,
      };
    }

    return {
      serviceable: false,
      state: 'outside_zone',
      distanceKm: null,
      zoneId: null,
      zoneName: null,
    };
  };

  return {
    food: buildForService('food'),
    mart: buildForService('mart'),
  };
};

/**
 * Find nearest zone regardless of radius (used to show Coming Soon / waitlist distance).
 */
const findNearestZone = (lat, lng, zones = [], allowedStatuses = ['coming_soon', 'live']) => {
  if (!hasValidCoords(lat, lng) || !Array.isArray(zones)) return null;
  let best = null;
  for (const zone of zones) {
    if (!zone || zone.isActive === false) continue;
    if (allowedStatuses.length > 0 && !allowedStatuses.includes(zone.status)) continue;
    const center = extractLatLng(zone.center);
    if (!center) continue;
    const distanceKm = haversineDistanceKm(lat, lng, center.lat, center.lng);
    if (!best || distanceKm < best.distanceKm) {
      best = { zone, distanceKm };
    }
  }
  return best;
};

/**
 * Rank riders for an order using Zomato/Swiggy zone-first priority:
 *  Tier 0: Same zone + online + available
 *  Tier 1: Same zone + active/available (even if offline)
 *  Tier 2: Cross-zone fallback + online + available (by GPS distance)
 *  Tier 3: Other active riders (by GPS distance)
 */
const rankRidersForOrder = ({ orderCoords = null, orderZoneId = null, riders = [] }) => {
  const targetZone = orderZoneId ? String(orderZoneId) : null;
  const targetPoint = extractLatLng(orderCoords);

  return riders
    .filter((r) => r && r.isActive !== false)
    .map((rider) => {
      const riderZone = rider.zoneId?._id
        ? String(rider.zoneId._id)
        : rider.zoneId
          ? String(rider.zoneId)
          : null;
      const inSameZone = Boolean(targetZone && riderZone && targetZone === riderZone);
      const isOnline = Boolean(rider.isOnline);
      const isAvailable = rider.isAvailable !== false;
      const riderPoint = extractLatLng(rider.currentLocation);
      const distanceKm =
        targetPoint && riderPoint
          ? haversineDistanceKm(targetPoint.lat, targetPoint.lng, riderPoint.lat, riderPoint.lng)
          : null;

      let tier = 3;
      if (inSameZone && isOnline && isAvailable) tier = 0;
      else if (inSameZone && isAvailable) tier = 1;
      else if (isOnline && isAvailable) tier = 2;

      return {
        rider,
        inSameZone,
        isOnline,
        isAvailable,
        distanceKm,
        tier,
        badge: inSameZone
          ? isOnline
            ? 'Same Zone • Online'
            : 'Same Zone'
          : isOnline
            ? 'Other Zone • Online'
            : 'Other Zone',
      };
    })
    .sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      const distA = a.distanceKm === null ? Infinity : a.distanceKm;
      const distB = b.distanceKm === null ? Infinity : b.distanceKm;
      return distA - distB;
    });
};

/**
 * Compute Zomato/Swiggy city-launch readiness checklist for a zone.
 */
const computeLaunchReadiness = (zone, { restaurants = [], riders = [] } = {}) => {
  const settings = zone?.settings || {};
  const targetRestaurants = Math.max(1, Number(settings.targetRestaurants) || 3);
  const targetRiders = Math.max(1, Number(settings.targetRiders) || 2);

  const centerOk = Boolean(extractLatLng(zone?.center)) && Number(zone?.radiusKm) >= 0.5;
  const activeRestaurants = restaurants.filter((r) => r.isActive !== false);
  const restaurantsWithMenu = activeRestaurants.filter(
    (r) => Array.isArray(r.menu) && r.menu.some((m) => m.isAvailable !== false)
  );
  const activeRiders = riders.filter((r) => r.isActive !== false && r.accountStatus !== 'rejected');
  const onlineRiders = activeRiders.filter((r) => r.isOnline);
  const feesConfigured =
    typeof settings.baseDeliveryFee === 'number' &&
    settings.baseDeliveryFee >= 0 &&
    Boolean(settings.openTime && settings.closeTime);

  const checks = [
    {
      key: 'boundary',
      label: 'Zone center & delivery radius set',
      detail: centerOk ? `${zone.radiusKm} km radius configured` : 'Pick a valid GPS center & radius >= 0.5 km',
      passed: centerOk,
      critical: true,
    },
    {
      key: 'restaurants',
      label: `At least ${targetRestaurants} active restaurant(s) assigned`,
      detail: `${activeRestaurants.length} / ${targetRestaurants} active restaurants`,
      passed: activeRestaurants.length >= targetRestaurants,
      critical: true,
    },
    {
      key: 'menus',
      label: 'At least 1 restaurant has live menu items',
      detail: `${restaurantsWithMenu.length} restaurant(s) with available items`,
      passed: restaurantsWithMenu.length >= 1,
      critical: true,
    },
    {
      key: 'riders',
      label: `At least ${targetRiders} delivery partner(s) assigned`,
      detail: `${activeRiders.length} / ${targetRiders} riders assigned`,
      passed: activeRiders.length >= targetRiders,
      critical: true,
    },
    {
      key: 'online_rider',
      label: 'At least 1 delivery partner online',
      detail: `${onlineRiders.length} online right now`,
      passed: onlineRiders.length >= 1,
      critical: false,
    },
    {
      key: 'fees_hours',
      label: 'Delivery fee & operating hours configured',
      detail: feesConfigured
        ? `₹${settings.baseDeliveryFee} fee • ${settings.openTime}–${settings.closeTime}`
        : 'Set fee & hours',
      passed: feesConfigured,
      critical: false,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const criticalPassed = checks.filter((c) => c.critical).every((c) => c.passed);

  return {
    passedCount,
    totalChecks: checks.length,
    score: Math.round((passedCount / checks.length) * 100),
    readyToLaunch: criticalPassed,
    checks,
    stats: {
      restaurantsCount: activeRestaurants.length,
      openRestaurantsCount: activeRestaurants.filter((r) => r.isOpen).length,
      menusReadyCount: restaurantsWithMenu.length,
      ridersCount: activeRiders.length,
      onlineRidersCount: onlineRiders.length,
    },
  };
};

module.exports = {
  hasValidCoords,
  extractLatLng,
  haversineDistanceKm,
  isPointInPolygon,
  getEffectiveRadiusKm,
  isServiceEnabledInZone,
  isPointInZone,
  findMatchingZone,
  findNearestZone,
  evaluateServiceability,
  rankRidersForOrder,
  computeLaunchReadiness,
};
