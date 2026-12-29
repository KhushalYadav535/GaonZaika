const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  hasValidCoords,
  extractLatLng,
  haversineDistanceKm,
  isPointInPolygon,
  isPointInZone,
  findMatchingZone,
  findNearestZone,
  evaluateServiceability,
  rankRidersForOrder,
  computeLaunchReadiness,
} = require('../services/zoneService');

const kaliasotLive = {
  _id: 'zone_live',
  name: 'Kaliasot Main',
  code: 'KLS-01',
  status: 'live',
  isActive: true,
  center: { type: 'Point', coordinates: [82.292, 25.5071] },
  radiusKm: 5,
  settings: {
    baseDeliveryFee: 20,
    openTime: '08:00',
    closeTime: '22:30',
    targetRestaurants: 2,
    targetRiders: 2,
  },
};

const comingSoonZone = {
  _id: 'zone_soon',
  name: 'Bazaar North',
  code: 'BZN-02',
  status: 'coming_soon',
  isActive: true,
  center: { type: 'Point', coordinates: [82.38, 25.56] },
  radiusKm: 4,
  settings: { baseDeliveryFee: 25, openTime: '09:00', closeTime: '22:00' },
};

describe('zoneService (Zomato/Swiggy hyperlocal engine)', () => {
  it('validates coordinates and extracts GeoJSON [lng, lat] properly', () => {
    assert.equal(hasValidCoords(25.5071, 82.292), true);
    assert.equal(hasValidCoords(0, 0), false);
    assert.equal(hasValidCoords(95, 82), false);
    assert.deepEqual(extractLatLng({ coordinates: [82.292, 25.5071] }), { lat: 25.5071, lng: 82.292 });
    assert.deepEqual(extractLatLng({ lat: 25.5, lng: 82.3 }), { lat: 25.5, lng: 82.3 });
    assert.equal(extractLatLng({ coordinates: [0, 0] }), null);
  });

  it('computes accurate Haversine distances in km', () => {
    assert.equal(haversineDistanceKm(25.5071, 82.292, 25.5071, 82.292), 0);
    const dist = haversineDistanceKm(25.5071, 82.292, 25.525, 82.292);
    assert.ok(dist > 1.9 && dist < 2.1, `Expected ~2km, got ${dist}`);
  });

  it('supports polygon ray-casting and circular radius fallback', () => {
    const square = [
      [82.28, 25.50],
      [82.31, 25.50],
      [82.31, 25.52],
      [82.28, 25.52],
      [82.28, 25.50],
    ];
    assert.equal(isPointInPolygon(25.51, 82.295, square), true);
    assert.equal(isPointInPolygon(25.55, 82.295, square), false);

    assert.equal(isPointInZone(25.5071, 82.292, kaliasotLive).inside, true);
    assert.equal(isPointInZone(25.70, 82.50, kaliasotLive).inside, false);
  });

  it('prefers live zones over overlapping coming_soon zones and finds nearest zone', () => {
    const overlapping = { ...comingSoonZone, center: kaliasotLive.center, radiusKm: 10 };
    const matched = findMatchingZone(25.5071, 82.292, [overlapping, kaliasotLive]);
    assert.equal(matched.zone._id, 'zone_live');

    const liveOnlyMiss = findMatchingZone(25.56, 82.38, [kaliasotLive, comingSoonZone], { liveOnly: true });
    assert.equal(liveOnlyMiss, null);

    const nearest = findNearestZone(25.56, 82.38, [kaliasotLive, comingSoonZone], ['coming_soon']);
    assert.equal(nearest.zone._id, 'zone_soon');
  });

  it('ranks same-zone online riders ahead of cross-zone riders', () => {
    const riders = [
      {
        _id: 'r_cross_near',
        name: 'Cross Near',
        zoneId: 'zone_soon',
        isOnline: true,
        isAvailable: true,
        isActive: true,
        currentLocation: { coordinates: [82.2921, 25.5072] },
      },
      {
        _id: 'r_same_offline',
        name: 'Same Offline',
        zoneId: 'zone_live',
        isOnline: false,
        isAvailable: true,
        isActive: true,
        currentLocation: { coordinates: [82.295, 25.51] },
      },
      {
        _id: 'r_same_online',
        name: 'Same Online',
        zoneId: 'zone_live',
        isOnline: true,
        isAvailable: true,
        isActive: true,
        currentLocation: { coordinates: [82.30, 25.52] },
      },
    ];
    const ranked = rankRidersForOrder({
      orderCoords: { lat: 25.5071, lng: 82.292 },
      orderZoneId: 'zone_live',
      riders,
    });
    assert.deepEqual(ranked.map((x) => x.rider._id), ['r_same_online', 'r_same_offline', 'r_cross_near']);
    assert.equal(ranked[0].badge, 'Same Zone • Online');
  });

  it('blocks launch readiness when critical kitchen/rider targets are missing', () => {
    const notReady = computeLaunchReadiness(kaliasotLive, {
      restaurants: [{ _id: '1', isActive: true, isOpen: true, menu: [] }],
      riders: [{ _id: 'd1', isActive: true, isOnline: true }],
    });
    assert.equal(notReady.readyToLaunch, false);

    const ready = computeLaunchReadiness(kaliasotLive, {
      restaurants: [
        { _id: '1', isActive: true, isOpen: true, menu: [{ name: 'Biryani', isAvailable: true }] },
        { _id: '2', isActive: true, isOpen: true, menu: [{ name: 'Thali', isAvailable: true }] },
      ],
      riders: [
        { _id: 'd1', isActive: true, isOnline: true },
        { _id: 'd2', isActive: true, isOnline: false },
      ],
    });
    assert.equal(ready.readyToLaunch, true);
    assert.equal(ready.score, 100);
  });

  it('supports independent foodEnabled/martEnabled switches and separate radii', () => {
    const dualZone = {
      _id: 'zone_dual',
      name: 'Janghai Split',
      status: 'live',
      isActive: true,
      center: { type: 'Point', coordinates: [82.292, 25.5071] },
      radiusKm: 5,
      settings: {
        foodEnabled: true,
        martEnabled: true,
        foodRadiusKm: 7,
        martRadiusKm: 2.5,
        baseDeliveryFee: 20,
      },
    };
    const comingZone = {
      _id: 'zone_next',
      name: 'Nearby Town',
      status: 'coming_soon',
      isActive: true,
      center: { type: 'Point', coordinates: [82.38, 25.56] },
      radiusKm: 4,
      waitlistCount: 12,
    };

    // ~4.0 km north: inside Food (7km) but OUTSIDE Mart (2.5km)!
    const at4km = evaluateServiceability(25.543, 82.292, [dualZone, comingZone]);
    assert.equal(at4km.food.serviceable, true);
    assert.equal(at4km.food.state, 'live');
    assert.equal(at4km.mart.serviceable, false);
    assert.equal(at4km.mart.state, 'coming_soon');

    // Food turned OFF explicitly while Mart stays ON inside 2.5km
    const martOnlyZone = {
      ...dualZone,
      settings: { ...dualZone.settings, foodEnabled: false, martEnabled: true },
    };
    const atCenter = evaluateServiceability(25.5071, 82.292, [martOnlyZone]);
    assert.equal(atCenter.food.serviceable, false);
    assert.equal(atCenter.mart.serviceable, true);
  });
});
