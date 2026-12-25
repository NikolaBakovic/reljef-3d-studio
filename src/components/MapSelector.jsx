import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

function frameToLatLon(xp, yp, centerLat, centerLon, bearingDeg) {
  const mPerDegLat = 111320;
  const mPerDegLon = Math.max(111320 * Math.cos((centerLat * Math.PI) / 180), 1000);
  const rad = ((Number(bearingDeg) || 0) * Math.PI) / 180;
  const cosT = Math.cos(rad);
  const sinT = Math.sin(rad);
  // Frame (xp, yp) -> World (wx, wy)
  const wx = xp * cosT + yp * sinT;
  const wy = -xp * sinT + yp * cosT;
  return [centerLat + wy / mPerDegLat, centerLon + wx / mPerDegLon];
}

function latLonToFrameUv(lat, lon, centerLat, centerLon, sizeMeters, bearingDeg) {
  const mPerDegLat = 111320;
  const mPerDegLon = Math.max(111320 * Math.cos((centerLat * Math.PI) / 180), 1000);
  const wx = (lon - centerLon) * mPerDegLon;
  const wy = (lat - centerLat) * mPerDegLat;
  const rad = ((Number(bearingDeg) || 0) * Math.PI) / 180;
  const cosT = Math.cos(rad);
  const sinT = Math.sin(rad);
  // World (wx, wy) -> Frame (xp, yp)
  const xp = wx * cosT - wy * sinT;
  const yp = wx * sinT + wy * cosT;
  return {
    u: Math.max(-0.46, Math.min(0.46, xp / sizeMeters)),
    v: Math.max(-0.46, Math.min(0.46, yp / sizeMeters)),
  };
}

function computeRotatedFrame(lat, lon, sizeMeters, bearingDeg = 0) {
  const half = sizeMeters / 2;
  const topLeft = frameToLatLon(-half, half, lat, lon, bearingDeg);
  const topRight = frameToLatLon(half, half, lat, lon, bearingDeg);
  const bottomRight = frameToLatLon(half, -half, lat, lon, bearingDeg);
  const bottomLeft = frameToLatLon(-half, -half, lat, lon, bearingDeg);
  const topMid = frameToLatLon(0, half, lat, lon, bearingDeg);
  return {
    corners: [topLeft, topRight, bottomRight, bottomLeft],
    topEdge: [topLeft, topRight],
    topMid,
  };
}

export default function MapSelector({
  center,
  sizeMeters,
  bearingDeg = 0,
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
  const topEdgeRef = useRef(null);
  const topDotRef = useRef(null);
  const centerDotRef = useRef(null);
  const pinMarkerRef = useRef(null);
  const highlightRingRef = useRef(null);

  const propsRef = useRef({
    center,
    sizeMeters,
    bearingDeg,
    placingMarker,
    onSelectCenter,
    onPlaceMarker,
    placingHighlight,
    onPlaceHighlight,
  });
  propsRef.current = {
    center,
    sizeMeters,
    bearingDeg,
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

    const frame = computeRotatedFrame(center.lat, center.lon, sizeMeters, bearingDeg);
    const rect = L.polygon(frame.corners, {
      color: '#181715',
      weight: 2.2,
      fillColor: '#9b7a4b',
      fillOpacity: 0.14,
      dashArray: '6 4',
    }).addTo(map);

    const topEdge = L.polyline(frame.topEdge, {
      color: '#9e5b3b',
      weight: 3.6,
      opacity: 0.95,
    }).addTo(map);

    const topDot = L.circleMarker(frame.topMid, {
      radius: 4.5,
      color: '#ffffff',
      weight: 1.5,
      fillColor: '#9e5b3b',
      fillOpacity: 1,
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
        cur.onPlaceHighlight(
          latLonToFrameUv(lat, lng, cur.center.lat, cur.center.lon, cur.sizeMeters, cur.bearingDeg)
        );
        return;
      }

      if (cur.placingMarker) {
        cur.onPlaceMarker(
          latLonToFrameUv(lat, lng, cur.center.lat, cur.center.lon, cur.sizeMeters, cur.bearingDeg)
        );
        return;
      }

      cur.onSelectCenter({ lat, lon: lng });
    });

    mapRef.current = map;
    rectRef.current = rect;
    topEdgeRef.current = topEdge;
    topDotRef.current = topDot;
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

  // Update bounding square (rotated) and recenter smoothly when coordinates, size, or bearing change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !rectRef.current || !centerDotRef.current) return;

    const frame = computeRotatedFrame(center.lat, center.lon, sizeMeters, bearingDeg);
    rectRef.current.setLatLngs(frame.corners);
    topEdgeRef.current?.setLatLngs(frame.topEdge);
    topDotRef.current?.setLatLng(frame.topMid);
    centerDotRef.current.setLatLng([center.lat, center.lon]);

    const currentCenter = map.getCenter();
    const dist = map.distance(currentCenter, [center.lat, center.lon]);
    if (dist > sizeMeters * 0.6 || sizeMeters > 2400) {
      const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 768;
      map.fitBounds(
        rectRef.current.getBounds(),
        isNarrow
          ? { paddingTopLeft: [20, 56], paddingBottomRight: [20, 62], maxZoom: 15, animate: true }
          : { padding: [36, 36], maxZoom: 15, animate: true }
      );
    } else if (dist > 15) {
      map.panTo([center.lat, center.lon], { animate: true });
    }
  }, [center.lat, center.lon, sizeMeters, bearingDeg]);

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
      const [lat, lon] = frameToLatLon(
        markerPos.u * sizeMeters,
        markerPos.v * sizeMeters,
        center.lat,
        center.lon,
        bearingDeg
      );

      pinMarkerRef.current = L.circleMarker([lat, lon], {
        radius: 7,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#c94a38',
        fillOpacity: 1,
      }).addTo(map);
    }

    if (highlightPos && Number.isFinite(highlightPos.u) && Number.isFinite(highlightPos.v)) {
      const [hLat, hLon] = frameToLatLon(
        highlightPos.u * sizeMeters,
        highlightPos.v * sizeMeters,
        center.lat,
        center.lon,
        bearingDeg
      );
      highlightRingRef.current = L.circleMarker([hLat, hLon], {
        radius: 10,
        color: '#161513',
        weight: 2.2,
        fillColor: highlightColor || '#d4a24c',
        fillOpacity: 0.92,
      }).addTo(map);
    }
  }, [markerPos, highlightPos, highlightColor, center.lat, center.lon, sizeMeters, bearingDeg]);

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
            {Math.abs(bearingDeg) >= 0.5 ? ` · ${bearingDeg > 0 ? `+${bearingDeg}` : bearingDeg}°` : ''}
          </span>
        </div>
      </div>
      <div ref={containerRef} className="map-container" />
    </div>
  );
}
