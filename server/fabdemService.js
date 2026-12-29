import { fromUrl } from 'geotiff';

const FABDEM_BUCKET_BASE = 'https://huggingface.co/buckets/links-ads/fabdem/resolve/tiles';
const tiffCache = new Map();

function formatCoordTag(lat, lon) {
  const latStr = `${lat >= 0 ? 'N' : 'S'}${String(Math.abs(lat)).padStart(2, '0')}`;
  const lonStr = `${lon >= 0 ? 'E' : 'W'}${String(Math.abs(lon)).padStart(3, '0')}`;
  return `${latStr}${lonStr}`;
}

function getFabdemTileInfo(tLat, tLon) {
  const fLatLo = Math.floor(tLat / 10) * 10;
  const fLatHi = fLatLo + 10;
  const fLonLo = Math.floor(tLon / 10) * 10;
  const fLonHi = fLonLo + 10;
  const folder = `${formatCoordTag(fLatLo, fLonLo)}-${formatCoordTag(fLatHi, fLonHi)}_FABDEM_V1-2`;
  const tileName = `${formatCoordTag(tLat, tLon)}_FABDEM_V1-2.tif`;
  return {
    key: tileName,
    url: `${FABDEM_BUCKET_BASE}/${folder}/${tileName}`,
  };
}

async function getFabdemHandle(tLat, tLon) {
  const { key, url } = getFabdemTileInfo(tLat, tLon);
  if (tiffCache.has(key)) return tiffCache.get(key);
  try {
    const tiff = await fromUrl(url);
    const image = await tiff.getImage();
    const handle = {
      image,
      w: image.getWidth(),
      h: image.getHeight(),
      origin: image.getOrigin(),
      res: image.getResolution(),
    };
    tiffCache.set(key, handle);
    return handle;
  } catch {
    tiffCache.set(key, null);
    return null;
  }
}

function isValidElev(v) {
  return Number.isFinite(v) && v > -500 && v < 9000;
}

/**
 * Fetches FABDEM v1.2 bare-earth 30m DEM (forests & buildings AI-removed) via exact COG windows.
 * Row 0 = `bounds.south`, row `gridSize - 1` = `bounds.north`.
 */
export async function fetchFabdemElevationGrid(bounds, gridSize = 64) {
  const { south, north, west, east } = bounds;
  if (!Number.isFinite(south) || !Number.isFinite(north) || !Number.isFinite(west) || !Number.isFinite(east)) {
    return null;
  }

  const minTLat = Math.floor(south);
  const maxTLat = Math.floor(north);
  const minTLon = Math.floor(west);
  const maxTLon = Math.floor(east);

  const tiles = [];
  for (let tLat = minTLat; tLat <= maxTLat; tLat++) {
    for (let tLon = minTLon; tLon <= maxTLon; tLon++) {
      tiles.push({ tLat, tLon, tSouth: tLat, tNorth: tLat + 1, tWest: tLon, tEast: tLon + 1 });
    }
  }

  const values = new Array(gridSize * gridSize).fill(null);
  let loadedAny = false;

  await Promise.all(
    tiles.map(async (tile) => {
      const h = await getFabdemHandle(tile.tLat, tile.tLon);
      if (!h) return;

      const subWest = Math.max(west, tile.tWest);
      const subEast = Math.min(east, tile.tEast);
      const subSouth = Math.max(south, tile.tSouth);
      const subNorth = Math.min(north, tile.tNorth);
      if (subWest >= subEast || subSouth >= subNorth) return;

      const [ox, oy] = h.origin;
      const [rx, ry] = h.res;
      const pad = 2;

      const x0 = Math.max(0, Math.min(h.w - 1, Math.floor((subWest - ox) / rx) - pad));
      const x1 = Math.max(x0 + 1, Math.min(h.w, Math.ceil((subEast - ox) / rx) + pad));
      const y0 = Math.max(0, Math.min(h.h - 1, Math.floor((subNorth - oy) / ry) - pad));
      const y1 = Math.max(y0 + 1, Math.min(h.h, Math.ceil((subSouth - oy) / ry) + pad));

      try {
        const rasters = await h.image.readRasters({ window: [x0, y0, x1, y1] });
        const band = rasters[0];
        const winW = x1 - x0;
        const winH = y1 - y0;
        if (!band || winW <= 0 || winH <= 0) return;
        loadedAny = true;

        for (let r = 0; r < gridSize; r++) {
          const lat = south + (r / (gridSize - 1)) * (north - south);
          if (lat < tile.tSouth || lat > tile.tNorth) continue;
          const wy = Math.max(0, Math.min(winH - 1, (lat - oy) / ry - y0));
          const iy0 = Math.floor(wy);
          const iy1 = Math.min(winH - 1, iy0 + 1);
          const fy = wy - iy0;

          for (let c = 0; c < gridSize; c++) {
            const lon = west + (c / (gridSize - 1)) * (east - west);
            if (lon < tile.tWest || lon > tile.tEast) continue;
            const wx = Math.max(0, Math.min(winW - 1, (lon - ox) / rx - x0));
            const ix0 = Math.floor(wx);
            const ix1 = Math.min(winW - 1, ix0 + 1);
            const fx = wx - ix0;

            const s00 = band[iy0 * winW + ix0];
            const s10 = band[iy0 * winW + ix1];
            const s01 = band[iy1 * winW + ix0];
            const s11 = band[iy1 * winW + ix1];

            if (isValidElev(s00) && isValidElev(s10) && isValidElev(s01) && isValidElev(s11)) {
              const top = s00 * (1 - fx) + s10 * fx;
              const bot = s01 * (1 - fx) + s11 * fx;
              values[r * gridSize + c] = top * (1 - fy) + bot * fy;
            } else {
              const nearest = [s00, s10, s01, s11].find(isValidElev);
              values[r * gridSize + c] = nearest ?? null;
            }
          }
        }
      } catch {
        // Ignore single tile window error cleanly
      }
    })
  );

  if (!loadedAny) return null;

  let validCount = 0;
  let validSum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v !== null && Number.isFinite(v)) {
      validCount++;
      validSum += v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }

  if (validCount < gridSize) return null;

  const meanElev = validSum / validCount;
  // Fill remaining null cells via iterative 4-neighbor average (never drop to sea-level 0!)
  for (let pass = 0; pass < 6; pass++) {
    let anyNull = false;
    const updates = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const idx = r * gridSize + c;
        if (values[idx] !== null && Number.isFinite(values[idx])) continue;
        anyNull = true;
        let sum = 0;
        let cnt = 0;
        if (r > 0 && values[(r - 1) * gridSize + c] !== null) { sum += values[(r - 1) * gridSize + c]; cnt++; }
        if (r < gridSize - 1 && values[(r + 1) * gridSize + c] !== null) { sum += values[(r + 1) * gridSize + c]; cnt++; }
        if (c > 0 && values[r * gridSize + (c - 1)] !== null) { sum += values[r * gridSize + (c - 1)]; cnt++; }
        if (c < gridSize - 1 && values[r * gridSize + (c + 1)] !== null) { sum += values[r * gridSize + (c + 1)]; cnt++; }
        if (cnt > 0) updates.push([idx, sum / cnt]);
      }
    }
    for (const [idx, val] of updates) {
      values[idx] = val;
    }
    if (!anyNull || updates.length === 0) break;
  }
  for (let i = 0; i < values.length; i++) {
    if (values[i] === null || !Number.isFinite(values[i])) {
      values[i] = meanElev;
    }
  }

  return {
    source: 'fabdem-v1.2-30m',
    gridSize,
    values,
    min,
    max,
    reliefMeters: Math.max(0, max - min),
  };
}
