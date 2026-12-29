import zlib from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

const OVERTURE_BUILDINGS_PMTILES = 'https://tiles.overturemaps.org/2026-12-16.0/buildings.pmtiles';

let archiveInstance = null;
function getArchive() {
  if (!archiveInstance) {
    archiveInstance = new PMTiles(OVERTURE_BUILDINGS_PMTILES);
  }
  return archiveInstance;
}

function lonToTileX(lon, z) {
  return ((lon + 180) / 360) * 2 ** z;
}

function latToTileY(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z;
}

function tileCoordToLatLon(fx, fy, z) {
  const n = 2 ** z;
  const lon = (fx / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * fy) / n)));
  return [(latRad * 180) / Math.PI, lon];
}

function ringSignedArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  }
  return a * 0.5;
}

function classifyTileRings(geomRings, tileX, tileY, z, extent, centerLat, centerLon, bounds) {
  const polygons = [];
  let current = null;

  for (const ring of geomRings) {
    if (!ring || ring.length < 3) continue;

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

    if (localPts.length < 3 || Math.abs(ringSignedArea(localPts)) < 1.5) continue;

    if (isOuter || !current) {
      current = { outer: localPts, holes: [] };
      polygons.push(current);
    } else {
      current.holes.push(localPts);
    }
  }
  return polygons;
}

function numProp(v) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function estimateOvertureHeight(props = {}) {
  const explicitH = numProp(props.height);
  if (explicitH !== null && explicitH > 1.5) {
    return { height: Math.min(explicitH, 480), hasExplicitHeight: true };
  }
  const floors = numProp(props.num_floors);
  if (floors !== null && floors > 0) {
    return { height: Math.max(3.5, Math.min(floors * 3.35 + 1.0, 480)), hasExplicitHeight: true };
  }
  const kind = String(props.class || props.subtype || '').toLowerCase();
  if (kind === 'apartments' || kind === 'residential' || kind === 'hotel') {
    return { height: 14, hasExplicitHeight: false };
  }
  if (kind === 'commercial' || kind === 'office' || kind === 'retail' || kind === 'public') {
    return { height: 12, hasExplicitHeight: false };
  }
  if (kind === 'industrial' || kind === 'warehouse') {
    return { height: 9, hasExplicitHeight: false };
  }
  if (kind === 'house' || kind === 'detached' || kind === 'semidetached_house' || kind === 'terrace') {
    return { height: 7.5, hasExplicitHeight: false };
  }
  if (kind === 'garage' || kind === 'shed' || kind === 'outbuilding') {
    return { height: 3.4, hasExplicitHeight: false };
  }
  return { height: 8.0, hasExplicitHeight: false };
}

async function withTimeout(promise, ms) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Overture tile timeout')), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch Overture Maps Building footprints & AI/LoD heights directly via PMTiles byte ranges.
 */
export async function fetchOvertureBuildings(centerLat, centerLon, bounds, sizeMeters = 900) {
  try {
    const archive = getArchive();
    let z = sizeMeters <= 1500 ? 14 : 13;

    let minX = Math.floor(lonToTileX(bounds.west, z));
    let maxX = Math.floor(lonToTileX(bounds.east, z));
    let minY = Math.floor(latToTileY(bounds.north, z));
    let maxY = Math.floor(latToTileY(bounds.south, z));
    while ((maxX - minX + 1) * (maxY - minY + 1) > 9 && z > 11) {
      z--;
      minX = Math.floor(lonToTileX(bounds.west, z));
      maxX = Math.floor(lonToTileX(bounds.east, z));
      minY = Math.floor(latToTileY(bounds.north, z));
      maxY = Math.floor(latToTileY(bounds.south, z));
    }

    const jobs = [];
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        jobs.push({ x, y });
      }
    }

    const results = [];
    const seenIds = new Set();

    await Promise.all(
      jobs.map(async ({ x, y }) => {
        try {
          const tile = await withTimeout(archive.getZxy(z, x, y), 7500);
          if (!tile?.data) return;
          const buf = Buffer.from(tile.data);
          const raw = buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf) : buf;
          const vt = new VectorTile(new PbfReader(new Uint8Array(raw)));

          for (const layerName of ['building', 'building_part']) {
            const layer = vt.layers[layerName];
            if (!layer) continue;

            const isPartLayer = layerName === 'building_part';
            for (let i = 0; i < layer.length; i++) {
              const feat = layer.feature(i);
              if (feat.type !== 3) continue;
              const props = feat.properties || {};
              if (props.is_underground === true) continue;

              const uid = props.id ? `${layerName}:${props.id}` : null;
              if (uid && seenIds.has(uid)) continue;

              const polys = classifyTileRings(
                feat.loadGeometry(),
                x,
                y,
                z,
                layer.extent,
                centerLat,
                centerLon,
                bounds
              );
              if (polys.length === 0) continue;
              if (uid) seenIds.add(uid);

              const { height, hasExplicitHeight } = estimateOvertureHeight(props);
              const minH = numProp(props.min_height) ?? (numProp(props.min_floor) ? numProp(props.min_floor) * 3.35 : 0);
              const roofShape = props.roof_shape ? String(props.roof_shape).toLowerCase().trim() : null;
              const roofHeight = numProp(props.roof_height);
              const roofDirection = numProp(props.roof_direction);
              const kind = String(props.class || props.subtype || 'yes').toLowerCase();

              for (let j = 0; j < polys.length; j++) {
                results.push({
                  id: `ov-${uid || `${x}-${y}-${i}`}-${j}`,
                  outer: polys[j].outer,
                  holes: polys[j].holes,
                  height: Math.max(3.2, height),
                  minHeight: Math.min(Math.max(0, minH), Math.max(0, height - 0.5)),
                  roofShape,
                  roofHeight: roofHeight && roofHeight > 0 ? roofHeight : null,
                  roofDirection,
                  roofOrientation: null,
                  isPart: isPartLayer,
                  hasExplicitHeight,
                  kind,
                  denomination: '',
                  name: '',
                  fromOverture: true,
                });
              }
            }
          }
        } catch {
          // Skip individual tile timeout/failure cleanly
        }
      })
    );

    return results;
  } catch {
    return [];
  }
}
