import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { PNG } from 'pngjs';

const USER_AGENT = 'Reljef3DStudio/2.0 (+https://reljef-3d-studio.vercel.app; maptiler-3d)';

export function hasMapTilerKey() {
  return Boolean(process.env.MAPTILER_API_KEY?.trim());
}

export function getMapTilerKey() {
  return process.env.MAPTILER_API_KEY?.trim() || '';
}

function lonToTileX(lon, z) {
  return ((lon + 180) / 360) * 2 ** z;
}

function latToTileY(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z;
}

function tileCoordToLatLon(tx, ty, z) {
  const n = 2 ** z;
  const lon = (tx / n) * 360 - 180;
  const merc = Math.PI * (1 - (2 * ty) / n);
  const lat = (Math.atan(Math.sinh(merc)) * 180) / Math.PI;
  return [lat, lon];
}

function ringSignedArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  }
  return a * 0.5;
}

/**
 * Decode Mapbox Vector Tile polygon geometry (array of rings where CW = outer, CCW = hole in tile coords).
 * Converts each point directly into local metric coordinates (xEastMeters, yNorthMeters).
 */
function classifyTileRings(geomRings, tileX, tileY, z, extent, centerLat, centerLon, bounds) {
  const polygons = [];
  let current = null;

  for (const ring of geomRings) {
    if (!ring || ring.length < 3) continue;

    // In MVT screen coords (y increases downward):
    // Signed area > 0 means CW (outer ring), < 0 means CCW (hole)
    let mvtArea = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      mvtArea += (ring[j].x - ring[i].x) * (ring[j].y + ring[i].y);
    }
    const isOuter = mvtArea > 0;

    const localPts = ring.map((pt) => {
      const fx = tileX + pt.x / extent;
      const fy = tileY + pt.y / extent;
      const [lat, lon] = tileCoordToLatLon(fx, fy, z);
      return [
        (lon - centerLon) * bounds.metersPerDegLon,
        (lat - centerLat) * bounds.metersPerDegLat,
      ];
    });

    if (localPts.length < 3 || Math.abs(ringSignedArea(localPts)) < 0.5) continue;

    if (isOuter || !current) {
      current = { outer: localPts, holes: [] };
      polygons.push(current);
    } else {
      current.holes.push(localPts);
    }
  }
  return polygons;
}

function decodeLineStrings(geomLines, tileX, tileY, z, extent, centerLat, centerLon, bounds) {
  const lines = [];
  for (const line of geomLines) {
    if (!line || line.length < 2) continue;
    const pts = line.map((pt) => {
      const fx = tileX + pt.x / extent;
      const fy = tileY + pt.y / extent;
      const [lat, lon] = tileCoordToLatLon(fx, fy, z);
      return [
        (lon - centerLon) * bounds.metersPerDegLon,
        (lat - centerLat) * bounds.metersPerDegLat,
      ];
    });
    if (pts.length >= 2) lines.push(pts);
  }
  return lines;
}

function mvtRoadWidth(cls, subclass) {
  switch (cls) {
    case 'motorway':
    case 'trunk':
      return 14;
    case 'primary':
      return 11.5;
    case 'secondary':
      return 9;
    case 'tertiary':
      return 7.5;
    case 'minor':
      return 5.5;
    case 'service':
      return 3.8;
    case 'track':
      return 3.2;
    case 'path':
      return subclass === 'pedestrian' || subclass === 'footway' ? 2.6 : 0;
    default:
      return 0;
  }
}

/**
 * Fetch MapTiler v3 Vector Tiles covering the exact bounding box.
 * Provides 100% topologically closed rivers/lakes/coastlines, crisp roads & bridges,
 * parks/green areas, and fallback building footprints.
 */
export async function fetchMapTilerVectorData(centerLat, centerLon, bounds, sizeMeters = 900, mode = 'city') {
  const key = getMapTilerKey();
  if (!key) return null;

  const isMountain = mode === 'mountain';
  let z = isMountain
    ? sizeMeters <= 4000
      ? 12
      : sizeMeters <= 10000
        ? 11
        : sizeMeters <= 22000
          ? 10
          : 9
    : sizeMeters <= 1150
      ? 15
      : 14;

  let minX = Math.floor(lonToTileX(bounds.west, z));
  let maxX = Math.floor(lonToTileX(bounds.east, z));
  let minY = Math.floor(latToTileY(bounds.north, z));
  let maxY = Math.floor(latToTileY(bounds.south, z));
  while ((maxX - minX + 1) * (maxY - minY + 1) > 16 && z > 7) {
    z--;
    minX = Math.floor(lonToTileX(bounds.west, z));
    maxX = Math.floor(lonToTileX(bounds.east, z));
    minY = Math.floor(latToTileY(bounds.north, z));
    maxY = Math.floor(latToTileY(bounds.south, z));
  }

  const tileJobs = [];
  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      tileJobs.push({ x, y });
    }
  }

  const waterPolygons = [];
  const waterLines = [];
  const parks = [];
  const roads = [];
  const mvtBuildings = [];

  await Promise.all(
    tileJobs.map(async ({ x, y }) => {
      const url = `https://api.maptiler.com/tiles/v3/${z}/${x}/${y}.pbf?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      const vt = new VectorTile(new PbfReader(new Uint8Array(buf)));

      // 1. WATER (100% closed polygons for Sava, Danube, Seine, lakes, seas!)
      if (vt.layers.water) {
        const layer = vt.layers.water;
        for (let i = 0; i < layer.length; i++) {
          const feat = layer.feature(i);
          if (feat.type !== 3) continue; // Polygon
          const polys = classifyTileRings(feat.loadGeometry(), x, y, z, layer.extent, centerLat, centerLon, bounds);
          for (const p of polys) {
            waterPolygons.push({
              outer: p.outer,
              holes: p.holes,
              kind: feat.properties?.class || 'water',
            });
          }
        }
      }

      // 2. WATERWAY (narrow streams/canals)
      if (vt.layers.waterway) {
        const layer = vt.layers.waterway;
        for (let i = 0; i < layer.length; i++) {
          const feat = layer.feature(i);
          if (feat.type !== 2) continue;
          const cls = feat.properties?.class || 'stream';
          const scaleW = isMountain ? Math.max(1.5, sizeMeters / 4000) : 1;
          const width = (cls === 'river' ? 20 : cls === 'canal' ? 12 : 6) * scaleW;
          const lines = decodeLineStrings(feat.loadGeometry(), x, y, z, layer.extent, centerLat, centerLon, bounds);
          for (const pts of lines) {
            waterLines.push({ points: pts, width });
          }
        }
      }

      // 3. PARKS & GREEN LANDCOVER
      for (const layerName of ['park', 'landcover', 'landuse', 'globallandcover']) {
        const layer = vt.layers[layerName];
        if (!layer) continue;
        for (let i = 0; i < layer.length; i++) {
          const feat = layer.feature(i);
          if (feat.type !== 3) continue;
          const cls = String(feat.properties?.class || '').toLowerCase();
          const isGreen =
            layerName === 'park' ||
            cls === 'grass' ||
            cls === 'wood' ||
            cls === 'forest' ||
            cls === 'tree' ||
            cls === 'scrub' ||
            cls === 'farmland' ||
            cls === 'crop' ||
            cls === 'meadow' ||
            cls === 'orchard' ||
            cls === 'vineyard' ||
            cls === 'park' ||
            cls === 'cemetery' ||
            cls === 'stadium' ||
            cls === 'pitch';
          if (!isGreen) continue;
          const polys = classifyTileRings(feat.loadGeometry(), x, y, z, layer.extent, centerLat, centerLon, bounds);
          for (const p of polys) {
            parks.push({
              outer: p.outer,
              holes: p.holes,
              isWooded:
                cls === 'wood' ||
                cls === 'forest' ||
                cls === 'tree' ||
                cls === 'scrub',
            });
          }
        }
      }

      // 4. TRANSPORTATION (roads + bridges, skipping underground tunnels!)
      if (vt.layers.transportation) {
        const layer = vt.layers.transportation;
        for (let i = 0; i < layer.length; i++) {
          const feat = layer.feature(i);
          if (feat.type !== 2) continue;
          const props = feat.properties || {};
          if (props.brunnel === 'tunnel') continue;
          if (
            isMountain &&
            props.class !== 'motorway' &&
            props.class !== 'trunk' &&
            props.class !== 'primary' &&
            props.class !== 'secondary'
          ) {
            continue;
          }
          const width = mvtRoadWidth(props.class, props.subclass);
          if (width <= 0) continue;
          const layerNum = Number(props.layer) || 0;
          const isBridge = props.brunnel === 'bridge' || layerNum >= 1;
          const isHighway = props.class === 'motorway' || props.class === 'trunk' || Boolean(props.ramp);
          const lines = decodeLineStrings(feat.loadGeometry(), x, y, z, layer.extent, centerLat, centerLon, bounds);
          for (const pts of lines) {
            roads.push({
              points: pts,
              width: props.ramp ? Math.min(width, 6.8) : width,
              kind: props.class || 'minor',
              isBridge,
              layer: layerNum,
              isHighway,
              isBoulevard:
                props.class === 'primary' ||
                props.class === 'secondary' ||
                props.class === 'tertiary',
            });
          }
        }
      }

      // 5. BUILDINGS (skip in mountain/nature relief mode!)
      if (!isMountain && vt.layers.building) {
        const layer = vt.layers.building;
        for (let i = 0; i < layer.length; i++) {
          const feat = layer.feature(i);
          if (feat.type !== 3) continue;
          const props = feat.properties || {};
          if (props.hide_3d === true) continue;
          const rawH = Number(props.render_height);
          const mh = Number(props.render_min_height) || 0;
          if (mh < 0 || (Number.isFinite(rawH) && rawH <= 0)) continue;
          const polys = classifyTileRings(feat.loadGeometry(), x, y, z, layer.extent, centerLat, centerLon, bounds);
          for (let j = 0; j < polys.length; j++) {
            const outer = polys[j].outer;
            const cx = outer.reduce((s, p) => s + p[0], 0) / outer.length;
            const cy = outer.reduce((s, p) => s + p[1], 0) / outer.length;
            const area = Math.abs(ringSignedArea(outer));
            let h = Number.isFinite(rawH) && rawH > 0 ? rawH : 7.5;
            let kind = 'yes';
            if (rawH <= 5.5 && area > 25 && area < 320) {
              h = Number((6.2 + Math.abs(Math.sin(cx * 0.37 + cy * 0.53)) * 3.1).toFixed(1));
              kind = 'house';
            }
            mvtBuildings.push({
              id: `mvt-${x}-${y}-${i}-${j}`,
              outer,
              holes: polys[j].holes,
              height: Math.max(3.5, h),
              minHeight: Math.max(0, mh),
              roofShape: null,
              roofHeight: null,
              roofDirection: null,
              isPart: mh > 0,
              hasExplicitHeight: Boolean(props.render_height),
              kind,
              denomination: '',
              name: '',
            });
          }
        }
      }
    })
  );

  return {
    waterPolygons,
    waterLines,
    parks,
    roads,
    mvtBuildings,
  };
}

/**
 * Fetch high-resolution 3D Terrain Elevation Grid (gridSize x gridSize, e.g. 64x64)
 * from MapTiler `terrain-rgb` PNG tiles (~13m pixel resolution globally, including Serbia!).
 */
export async function fetchMapTilerElevationGrid(bounds, gridSize = 64, sizeMeters = 900) {
  const key = getMapTilerKey();
  if (!key) return null;

  let z =
    sizeMeters <= 5000
      ? 12
      : sizeMeters <= 12000
        ? 11
        : sizeMeters <= 26000
          ? 10
          : 9;
  let minX = Math.floor(lonToTileX(bounds.west, z));
  let maxX = Math.floor(lonToTileX(bounds.east, z));
  let minY = Math.floor(latToTileY(bounds.north, z));
  let maxY = Math.floor(latToTileY(bounds.south, z));
  while ((maxX - minX + 1) * (maxY - minY + 1) > 16 && z > 7) {
    z--;
    minX = Math.floor(lonToTileX(bounds.west, z));
    maxX = Math.floor(lonToTileX(bounds.east, z));
    minY = Math.floor(latToTileY(bounds.north, z));
    maxY = Math.floor(latToTileY(bounds.south, z));
  }

  const tileMap = new Map();
  const jobs = [];
  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      jobs.push({ x, y });
    }
  }

  await Promise.all(
    jobs.map(async ({ x, y }) => {
      const url = `https://api.maptiler.com/tiles/terrain-rgb/${z}/${x}/${y}?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) return;
      const buf = Buffer.from(await res.arrayBuffer());
      const png = PNG.sync.read(buf);
      tileMap.set(`${x}:${y}`, png);
    })
  );

  if (tileMap.size === 0) return null;

  const sampleAtLatLon = (lat, lon) => {
    const fx = lonToTileX(lon, z);
    const fy = latToTileY(lat, z);
    const tx = Math.floor(fx);
    const ty = Math.floor(fy);
    const png = tileMap.get(`${tx}:${ty}`);
    if (!png) return 0;

    const px = Math.min(Math.max((fx - tx) * png.width, 0), png.width - 1.001);
    const py = Math.min(Math.max((fy - ty) * png.height, 0), png.height - 1.001);
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const x1 = Math.min(x0 + 1, png.width - 1);
    const y1 = Math.min(y0 + 1, png.height - 1);
    const u = px - x0;
    const v = py - y0;

    const elevPx = (ix, iy) => {
      const idx = (iy * png.width + ix) * 4;
      const r = png.data[idx];
      const g = png.data[idx + 1];
      const b = png.data[idx + 2];
      return -10000 + (r * 65536 + g * 256 + b) * 0.1;
    };

    const e00 = elevPx(x0, y0);
    const e10 = elevPx(x1, y0);
    const e01 = elevPx(x0, y1);
    const e11 = elevPx(x1, y1);
    const top = e00 * (1 - u) + e10 * u;
    const bot = e01 * (1 - u) + e11 * u;
    return top * (1 - v) + bot * v;
  };

  const rawValues = new Array(gridSize * gridSize);
  for (let row = 0; row < gridSize; row++) {
    const v = row / (gridSize - 1);
    const lat = bounds.south + v * (bounds.north - bounds.south);
    for (let col = 0; col < gridSize; col++) {
      const u = col / (gridSize - 1);
      const lon = bounds.west + u * (bounds.east - bounds.west);
      const val = sampleAtLatLon(lat, lon);
      rawValues[row * gridSize + col] = Number.isFinite(val) ? val : 0;
    }
  }

  // Gentle 3x3 smoothing pass (lighter at 120+ grid resolution to preserve sharp alpine ridges & peaks)
  const values = new Array(gridSize * gridSize);
  const centerW = gridSize >= 120 ? 8 : 4;
  const orthoW = gridSize >= 120 ? 1 : 2;
  const diagW = gridSize >= 120 ? 0 : 1;
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      let sum = 0;
      let wSum = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const w = dr === 0 && dc === 0 ? centerW : dr === 0 || dc === 0 ? orthoW : diagW;
          if (w === 0) continue;
          const nr = Math.min(Math.max(row + dr, 0), gridSize - 1);
          const nc = Math.min(Math.max(col + dc, 0), gridSize - 1);
          sum += rawValues[nr * gridSize + nc] * w;
          wSum += w;
        }
      }
      values[row * gridSize + col] = Number((sum / wSum).toFixed(2));
    }
  }

  const min = Math.min(...values);
  const max = Math.max(...values);

  return {
    source: 'maptiler-terrain-rgb',
    gridSize,
    values,
    min,
    max,
    reliefMeters: Math.max(0, max - min),
  };
}
