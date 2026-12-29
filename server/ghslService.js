import { fromUrl } from 'geotiff';

// JRC GHSL GHS-BUILT-H ANBH R2023A (CC BY 4.0, commercial-safe, ~90m global COG in EPSG:4326)
const GHSL_ANBH_COG_URL =
  'https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-built-h-anbh/r2023a/4326/3asec/2018/GHS_BUILT_H_ANBH_E2018_GLOBE_R2023A_4326_3ss_V1_0.tif';

let cachedHandlePromise = null;

function getGhslHandle() {
  if (!cachedHandlePromise) {
    cachedHandlePromise = (async () => {
      const tiff = await fromUrl(GHSL_ANBH_COG_URL);
      const image = await tiff.getImage();
      return {
        image,
        w: image.getWidth(),
        h: image.getHeight(),
        origin: image.getOrigin(),
        res: image.getResolution(),
      };
    })().catch((err) => {
      cachedHandlePromise = null;
      throw err;
    });
  }
  return cachedHandlePromise;
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('GHSL COG timeout')), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

function isValidGhslHeight(v) {
  return Number.isFinite(v) && v > 0.5 && v < 250;
}

/**
 * Fetches average net building height (meters) window from JRC GHSL R2023A COG.
 * Returns null cleanly on timeout/network failure so map generation is never blocked.
 */
export async function fetchGhslHeightGrid(bounds, timeoutMs = 4500) {
  const { south, north, west, east } = bounds || {};
  if (
    !Number.isFinite(south) ||
    !Number.isFinite(north) ||
    !Number.isFinite(west) ||
    !Number.isFinite(east)
  ) {
    return null;
  }

  try {
    return await withTimeout(
      (async () => {
        const h = await getGhslHandle();
        const [ox, oy] = h.origin;
        const [rx, ry] = h.res;
        const pad = 2;

        const x0 = Math.max(0, Math.min(h.w - 1, Math.floor((west - ox) / rx) - pad));
        const x1 = Math.max(x0 + 1, Math.min(h.w, Math.ceil((east - ox) / rx) + pad));
        const y0 = Math.max(0, Math.min(h.h - 1, Math.floor((north - oy) / ry) - pad));
        const y1 = Math.max(y0 + 1, Math.min(h.h, Math.ceil((south - oy) / ry) + pad));

        const rasters = await h.image.readRasters({ window: [x0, y0, x1, y1] });
        const band = rasters[0];
        const winW = x1 - x0;
        const winH = y1 - y0;
        if (!band || winW <= 0 || winH <= 0) return null;

        const data = Float32Array.from(band);

        return {
          source: 'ghsl-built-h-r2023a',
          x0,
          y0,
          winW,
          winH,
          origin: h.origin,
          res: h.res,
          data,
          sampleAtLatLon(lat, lon) {
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
            const wx = (lon - ox) / rx - x0 - 0.5;
            const wy = (lat - oy) / ry - y0 - 0.5;
            if (wx < -0.5 || wy < -0.5 || wx > winW - 0.5 || wy > winH - 0.5) return null;

            const clampedX = Math.max(0, Math.min(winW - 1, wx));
            const clampedY = Math.max(0, Math.min(winH - 1, wy));
            const ix0 = Math.floor(clampedX);
            const ix1 = Math.min(winW - 1, ix0 + 1);
            const iy0 = Math.floor(clampedY);
            const iy1 = Math.min(winH - 1, iy0 + 1);
            const fx = clampedX - ix0;
            const fy = clampedY - iy0;

            const s00 = data[iy0 * winW + ix0];
            const s10 = data[iy0 * winW + ix1];
            const s01 = data[iy1 * winW + ix0];
            const s11 = data[iy1 * winW + ix1];

            if (
              isValidGhslHeight(s00) &&
              isValidGhslHeight(s10) &&
              isValidGhslHeight(s01) &&
              isValidGhslHeight(s11)
            ) {
              const top = s00 * (1 - fx) + s10 * fx;
              const bot = s01 * (1 - fx) + s11 * fx;
              return top * (1 - fy) + bot * fy;
            }

            // Fallback to nearest valid corner cell
            const candidates = [
              [s00, Math.hypot(fx, fy)],
              [s10, Math.hypot(1 - fx, fy)],
              [s01, Math.hypot(fx, 1 - fy)],
              [s11, Math.hypot(1 - fx, 1 - fy)],
            ]
              .filter(([val]) => isValidGhslHeight(val))
              .sort((a, b) => a[1] - b[1]);

            return candidates.length > 0 ? candidates[0][0] : null;
          },
        };
      })(),
      timeoutMs
    );
  } catch (err) {
    console.warn('GHSL height fetch skipped:', err.message);
    return null;
  }
}
