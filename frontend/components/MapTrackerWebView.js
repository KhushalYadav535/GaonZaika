import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';

const toSafeCoord = (val, fallback) => {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

const MapTrackerWebView = ({
  restaurantCoords,
  customerCoords,
  driverCoords,
  status,
}) => {
  const webviewRef = useRef(null);

  const rLat = toSafeCoord(restaurantCoords?.lat, 22.9734);
  const rLng = toSafeCoord(restaurantCoords?.lng, 78.6569);
  const cLat = toSafeCoord(customerCoords?.lat, 22.9784);
  const cLng = toSafeCoord(customerCoords?.lng, 78.6669);

  const hasLiveDriver =
    driverCoords &&
    Number.isFinite(Number(driverCoords.lat)) &&
    Number.isFinite(Number(driverCoords.lng));

  // Push live GPS coordinate updates smoothly into the Leaflet map without reloading
  useEffect(() => {
    if (!hasLiveDriver || !webviewRef.current) return;
    const dLat = Number(driverCoords.lat);
    const dLng = Number(driverCoords.lng);
    webviewRef.current.injectJavaScript(
      `if (window.__updateDriverPosition) { window.__updateDriverPosition(${dLat}, ${dLng}); } true;`
    );
  }, [hasLiveDriver, driverCoords?.lat, driverCoords?.lng]);

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <style>
        body { padding: 0; margin: 0; }
        html, body, #map { height: 100%; width: 100%; }
        .bike-icon {
          font-size: 26px;
          text-align: center;
          line-height: 26px;
          filter: drop-shadow(0px 2px 4px rgba(0,0,0,0.45));
        }
        .house-icon, .store-icon {
          font-size: 24px;
          text-align: center;
          line-height: 24px;
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        const rLat = ${rLat};
        const rLng = ${rLng};
        const cLat = ${cLat};
        const cLng = ${cLng};
        const hasInitialDriver = ${hasLiveDriver ? 'true' : 'false'};
        const initDLat = ${hasLiveDriver ? Number(driverCoords.lat) : rLat};
        const initDLng = ${hasLiveDriver ? Number(driverCoords.lng) : rLng};

        const map = L.map('map', {
          zoomControl: false,
          dragging: false,
          scrollWheelZoom: false,
          doubleClickZoom: false,
          touchZoom: false
        });

        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        const fitPoints = [[rLat, rLng], [cLat, cLng]];
        if (hasInitialDriver) fitPoints.push([initDLat, initDLng]);
        map.fitBounds(L.latLngBounds(fitPoints), { padding: [38, 38] });

        const storeIcon = L.divIcon({ html: '<div class="store-icon">🏪</div>', className: '', iconSize: [24, 24], iconAnchor: [12, 12] });
        L.marker([rLat, rLng], { icon: storeIcon }).addTo(map);

        const houseIcon = L.divIcon({ html: '<div class="house-icon">🏠</div>', className: '', iconSize: [24, 24], iconAnchor: [12, 12] });
        L.marker([cLat, cLng], { icon: houseIcon }).addTo(map);

        L.polyline([[rLat, rLng], [cLat, cLng]], {
          color: '#0C831F',
          weight: 4,
          dashArray: '8, 8',
          opacity: 0.78
        }).addTo(map);

        const bikeIcon = L.divIcon({ html: '<div class="bike-icon">🛵</div>', className: '', iconSize: [30, 30], iconAnchor: [15, 15] });
        const bikeMarker = L.marker([initDLat, initDLng], { icon: bikeIcon, zIndexOffset: 1000 }).addTo(map);

        // Live GPS update hook invoked from React Native when Socket.IO receives rider location
        window.__updateDriverPosition = function(lat, lng) {
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          bikeMarker.setLatLng([lat, lng]);
          const b = L.latLngBounds([[rLat, rLng], [cLat, cLng], [lat, lng]]);
          map.fitBounds(b, { padding: [36, 36], animate: true });
        };
      </script>
    </body>
    </html>
  `;

  return (
    <View style={styles.container}>
      <WebView
        ref={webviewRef}
        originWhitelist={['*']}
        source={{ html: htmlContent }}
        style={styles.webview}
        scrollEnabled={false}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        startInLoadingState={true}
        renderLoading={() => (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#0C831F" />
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 220,
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F5F5F5',
    marginVertical: 12,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loader: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
});

export default MapTrackerWebView;
