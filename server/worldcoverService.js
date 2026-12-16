import { fromUrl } from 'geotiff';

const WC_BASE_URL = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map';
const tiffCache = new Map();

function tileKeyForLatLon(lat, lon) {
  const tLat = Math.floor(lat / 3) * 3;
  const tLon = Math.floor(lon / 3) * 3;
  const latStr = `${tLat >= 0 ? 'N' : 'S'}${String(Math.abs(tLat)).padStart(2, '0')}`;
  const lonStr = `${tLon >= 0 ? 'E' : 'W'}${String(Math.abs(tLon)).padStart(3, '0')}`;
  return { tLat, tLon, key: `${latStr}${lonStr}` };
}

async function getWorldCoverHandle(tileKey) {
  if (tiffCache.has(tileKey)) return tiffCache.get(tileKey);
  const url = `${WC_BASE_URL}/ESA_WorldCover_10m_2021_v200_${tileKey}_Map.tif`;
  try {
    const tiff = await fromUrl(url);
    const image = await tiff.getImage();
    const handle = {
      image,
      w: image.getWidth(),
      h: image.getHeight(),
      origin: image.getOrigin(),
      res: image.getResolution(),
      bbox: image.getBoundingBox(),
    };
    tiffCache.set(tileKey, handle);
    return handle;
  } catch {
    tiffCache.set(tileKey, null);
    return null;
  }
}

/**
 * Fetches ESA WorldCover 2021 10m landcover classification grid (`gridSize x gridSize`)
 * using exact COG pixel windows so only the requested local bbox transfers.
 * Row 0 = `bounds.south`, row `gridSize - 1` = `bounds.north`.
 */
export async function fetchWorldCoverGrid(bounds, gridSize = 80) {
  const { south, north, west, east } = bounds;
  if (!Number.isFinite(south) || !Number.isFinite(north) || !Number.isFinite(west) || !Number.isFinite(east)) {
    return null;
  }

  const minTLat = Math.floor(south / 3) * 3;
  const maxTLat = Math.floor(north / 3) * 3;
  const minTLon = Math.floor(west / 3) * 3;
  const maxTLon = Math.floor(east / 3) * 3;

  const tiles = [];
  for (let tLat = minTLat; tLat <= maxTLat; tLat += 3) {
    for (let tLon = minTLon; tLon <= maxTLon; tLon += 3) {
      const { key } = tileKeyForLatLon(tLat + 0.01, tLon + 0.01);
      tiles.push({ key, tSouth: tLat, tNorth: tLat + 3, tWest: tLon, tEast: tLon + 3 });
    }
  }

  const values = new Array(gridSize * gridSize).fill(0);
  let loadedAny = false;

  await Promise.all(
    tiles.map(async (tile) => {
      const h = await getWorldCoverHandle(tile.key);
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
          const wy = Math.max(0, Math.min(winH - 1, Math.round((lat - oy) / ry - y0)));

          for (let c = 0; c < gridSize; c++) {
            const lon = west + (c / (gridSize - 1)) * (east - west);
            if (lon < tile.tWest || lon > tile.tEast) continue;
            const wx = Math.max(0, Math.min(winW - 1, Math.round((lon - ox) / rx - x0)));
            const cls = band[wy * winW + wx];
            if (cls > 0) values[r * gridSize + c] = cls;
          }
        }
      } catch {
        // Ignore single tile window error cleanly
      }
    })
  );

  if (!loadedAny) return null;

  let urban = 0, grass = 0, crop = 0, forest = 0, bare = 0;
  for (const v of values) {
    if (v === 10) forest++;
    else if (v === 20 || v === 30) grass++;
    else if (v === 40) crop++;
    else if (v === 50) urban++;
    else if (v === 60) bare++;
  }
  const n = values.length || 1;
  return {
    source: 'esa-worldcover-10m',
    gridSize,
    values,
    forestPercent: Math.round((forest / n) * 100),
    grassPercent: Math.round((grass / n) * 100),
    cropPercent: Math.round((crop / n) * 100),
    urbanPercent: Math.round((urban / n) * 100),
    barePercent: Math.round((bare / n) * 100),
  };
}
