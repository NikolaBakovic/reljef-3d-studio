import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

function computeBounds(lat, lon, sizeMeters) {
  const half = sizeMeters / 2;
  const dLat = half / 111320;
  const dLon = half / Math.max(111320 * Math.cos((lat * Math.PI) / 180), 1000);
  return [
    [lat - dLat, lon - dLon],
    [lat + dLat, lon + dLon],
  ];
}

export default function MapSelector({
  center,
  sizeMeters,
  onSelectCenter,
  markerPos,
  placingMarker,
  onPlaceMarker,
  highlightPos,
  highlightColor = '#d4a24c',
  placingHighlight,
  onPlaceHighlight,
  className = '',
  onCancelPlacement,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const rectRef = useRef(null);
  const centerDotRef = useRef(null);
  const pinMarkerRef = useRef(null);
  const highlightRingRef = useRef(null);

  const propsRef = useRef({
    center,
    sizeMeters,
    placingMarker,
    onSelectCenter,
    onPlaceMarker,
    placingHighlight,
    onPlaceHighlight,
  });
  propsRef.current = {
    center,
    sizeMeters,
    placingMarker,
    onSelectCenter,
    onPlaceMarker,
    placingHighlight,
    onPlaceHighlight,
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lon],
      zoom: 15,
      zoomControl: false,
      tapTolerance: 15,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Use MapTiler Streets v2 via safe server-side proxy (with automatic CARTO fallback)
    const mtLayer = L.tileLayer('/api/tiles/map/{z}/{x}/{y}.png', {
      attribution: '&copy; MapTiler &copy; OpenStreetMap',
      maxZoom: 19,
      tileSize: 256,
    });
    let switchedFallback = false;
    mtLayer.on('tileerror', () => {
      if (switchedFallback) return;
      switchedFallback = true;
      map.removeLayer(mtLayer);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        maxZoom: 19,
      }).addTo(map);
    });
    mtLayer.addTo(map);

    const bounds = computeBounds(center.lat, center.lon, sizeMeters);
    const rect = L.rectangle(bounds, {
      color: '#181715',
      weight: 2.2,
      fillColor: '#9b7a4b',
      fillOpacity: 0.14,
      dashArray: '6 4',
    }).addTo(map);

    const centerDot = L.circleMarker([center.lat, center.lon], {
      radius: 6,
      color: '#ffffff',
      weight: 2,
      fillColor: '#181715',
      fillOpacity: 1,
    }).addTo(map);

    map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      const cur = propsRef.current;

      if (cur.placingHighlight && cur.onPlaceHighlight) {
        const mPerDegLat = 111320;
        const mPerDegLon = Math.max(111320 * Math.cos((cur.center.lat * Math.PI) / 180), 1000);
        const u = ((lng - cur.center.lon) * mPerDegLon) / cur.sizeMeters;
        const v = ((lat - cur.center.lat) * mPerDegLat) / cur.sizeMeters;
        const clampedU = Math.max(-0.46, Math.min(0.46, u));
        const clampedV = Math.max(-0.46, Math.min(0.46, v));
        cur.onPlaceHighlight({ u: clampedU, v: clampedV });
        return;
      }

      if (cur.placingMarker) {
        const half = cur.sizeMeters / 2;
        const mPerDegLat = 111320;
        const mPerDegLon = Math.max(111320 * Math.cos((cur.center.lat * Math.PI) / 180), 1000);
        const u = ((lng - cur.center.lon) * mPerDegLon) / cur.sizeMeters;
        const v = ((lat - cur.center.lat) * mPerDegLat) / cur.sizeMeters;
        const clampedU = Math.max(-0.46, Math.min(0.46, u));
        const clampedV = Math.max(-0.46, Math.min(0.46, v));
        cur.onPlaceMarker({ u: clampedU, v: clampedV });
        return;
      }

      cur.onSelectCenter({ lat, lon: lng });
    });

    mapRef.current = map;
    rectRef.current = rect;
    centerDotRef.current = centerDot;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update bounding square and recenter smoothly when coordinates or size change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !rectRef.current || !centerDotRef.current) return;

    const bounds = computeBounds(center.lat, center.lon, sizeMeters);
    rectRef.current.setBounds(bounds);
    centerDotRef.current.setLatLng([center.lat, center.lon]);

    const currentCenter = map.getCenter();
    const dist = map.distance(currentCenter, [center.lat, center.lon]);
    if (dist > sizeMeters * 0.6 || sizeMeters > 2400) {
      const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 768;
      map.fitBounds(
        bounds,
        isNarrow
          ? { paddingTopLeft: [20, 56], paddingBottomRight: [20, 62], maxZoom: 15, animate: true }
          : { padding: [36, 36], maxZoom: 15, animate: true }
      );
    } else if (dist > 15) {
      map.panTo([center.lat, center.lon], { animate: true });
    }
  }, [center.lat, center.lon, sizeMeters]);

  // Show custom Lichtbild pin marker on the 2D map if active
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pinMarkerRef.current) {
      map.removeLayer(pinMarkerRef.current);
      pinMarkerRef.current = null;
    }

    if (highlightRingRef.current) {
      map.removeLayer(highlightRingRef.current);
      highlightRingRef.current = null;
    }

    if (markerPos) {
      const mPerDegLat = 111320;
      const mPerDegLon = Math.max(111320 * Math.cos((center.lat * Math.PI) / 180), 1000);
      const lat = center.lat + (markerPos.v * sizeMeters) / mPerDegLat;
      const lon = center.lon + (markerPos.u * sizeMeters) / mPerDegLon;

      pinMarkerRef.current = L.circleMarker([lat, lon], {
        radius: 7,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#c94a38',
        fillOpacity: 1,
      }).addTo(map);
    }

    if (highlightPos && Number.isFinite(highlightPos.u) && Number.isFinite(highlightPos.v)) {
      const mPerDegLat = 111320;
      const mPerDegLon = Math.max(111320 * Math.cos((center.lat * Math.PI) / 180), 1000);
      const hLat = center.lat + (highlightPos.v * sizeMeters) / mPerDegLat;
      const hLon = center.lon + (highlightPos.u * sizeMeters) / mPerDegLon;
      highlightRingRef.current = L.circleMarker([hLat, hLon], {
        radius: 10,
        color: '#161513',
        weight: 2.2,
        fillColor: highlightColor || '#d4a24c',
        fillOpacity: 0.92,
      }).addTo(map);
    }
  }, [markerPos, highlightPos, highlightColor, center.lat, center.lon, sizeMeters]);

  const isPlacing = Boolean(placingHighlight || placingMarker);

  return (
    <div className={`stage-pane ${className}`.trim()}>
      <div className="floating-top-bar">
        <div className={`floating-pill map-hint-pill ${isPlacing ? 'floating-pill-active' : ''}`}>
          <span>
            {placingHighlight
              ? 'Dodirni zgradu za posebnu boju'
              : placingMarker
                ? 'Dodirni okvir za 3D pin'
                : 'Klikni bilo gde na mapi da pomeriš okvir reljefa'}
          </span>
          {isPlacing && onCancelPlacement && (
            <button
              type="button"
              className="floating-pill-cancel"
              onClick={(e) => {
                e.stopPropagation();
                onCancelPlacement();
              }}
            >
              Otkaži
            </button>
          )}
        </div>
        <div className="floating-pill map-coords-pill">
          <span>
            {center.lat.toFixed(4)}°, {center.lon.toFixed(4)}° · {sizeMeters}×{sizeMeters} m
          </span>
        </div>
      </div>
      <div ref={containerRef} className="map-container" />
    </div>
  );
}
