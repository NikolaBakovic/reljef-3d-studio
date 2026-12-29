import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromFile } from 'geotiff';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data', 'bbh');

let manifestPromise = null;
const tiffCache = new Map();

function loadManifest() {
  if (!manifestPromise) {
    manifestPromise = fs
      .readFile(path.join(DATA_DIR, 'manifest.json'), 'utf8')
      .then((raw) => JSON.parse(raw))
      .catch((err) => {
        manifestPromise = null;
        console.warn('Urban Atlas manifest load failed:', err.message);
        return [];
      });
  }
  return manifestPromise;
}

async function getTileHandle(entry) {
  if (tiffCache.has(entry.id)) return tiffCache.get(entry.id);
  try {
    const tifPath = path.join(DATA_DIR, entry.file);
    const tiff = await fromFile(tifPath);
    const image = await tiff.getImage();
    const handle = {
      image,
      w: image.getWidth(),
      h: image.getHeight(),
      origin: image.getOrigin(),
      res: image.getResolution(),
    };
    tiffCache.set(entry.id, handle);
    return handle;
  } catch (err) {
    console.warn(`Urban Atlas tile open failed (${entry.file}):`, err.message);
    tiffCache.set(entry.id, null);
    return null;
  }
}

// Closed-form WGS84/ETRS89 -> EPSG:3035 (LAEA Europe, GRS80)
function latLonTo3035(latDeg, lonDeg) {
  const a = 6378137.0;
  const f = 1 / 298.257222101;
  const e2 = 2 * f - f * f;
  const e = Math.sqrt(e2);
  const q = (phi) =>
    (1 - e2) *
    (Math.sin(phi) / (1 - e2 * Math.sin(phi) ** 2) -
      (1 / (2 * e)) * Math.log((1 - e * Math.sin(phi)) / (1 + e * Math.sin(phi))));
  const phi0 = (52 * Math.PI) / 180;
  const lam0 = (10 * Math.PI) / 180;
  const phi = (latDeg * Math.PI) / 180;
  const lam = (lonDeg * Math.PI) / 180;
  const qp = q(Math.PI / 2);
  const q0 = q(phi0);
  const qv = q(phi);
  const beta0 = Math.asin(q0 / qp);
  const beta = Math.asin(qv / qp);
  const rq = a * Math.sqrt(qp / 2);
  const m1 = Math.cos(phi0) / Math.sqrt(1 - e2 * Math.sin(phi0) ** 2);
  const D = (a * m1) / (rq * Math.cos(beta0));
  const B =
    rq *
    Math.sqrt(
      2 /
        (1 +
          Math.sin(beta0) * Math.sin(beta) +
          Math.cos(beta0) * Math.cos(beta) * Math.cos(lam - lam0))
    );
  const E = 4321000 + B * D * Math.cos(beta) * Math.sin(lam - lam0);
  const N =
    3210000 +
    (B / D) *
      (Math.cos(beta0) * Math.sin(beta) -
        Math.sin(beta0) * Math.cos(beta) * Math.cos(lam - lam0));
  return [E, N];
}

function isValidHeight(v) {
  return Number.isFinite(v) && v >= 2 && v <= 400 && v !== 65535;
}

function median(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) * 0.5;
}

/**
 * Loads local Copernicus Urban Atlas 2021 10m Building Block Height (BBH) window
 * for any of the 14 covered Serbian cities. Returns null instantly outside coverage.
 */
export async function fetchUrbanAtlasHeightGrid(bounds) {
  const { south, north, west, east } = bounds || {};
  if (
    !Number.isFinite(south) ||
    !Number.isFinite(north) ||
    !Number.isFinite(west) ||
    !Number.isFinite(east)
  ) {
    return null;
  }

  const manifest = await loadManifest();
  if (!manifest.length) return null;

  const padDeg = 0.005;
  const matching = manifest
    .filter(
      (entry) =>
        west <= entry.east + padDeg &&
        east >= entry.west - padDeg &&
        south <= entry.north + padDeg &&
        north >= entry.south - padDeg
    )
    .map((entry) => {
      const overlapW = Math.max(0, Math.min(east, entry.east) - Math.max(west, entry.west));
      const overlapH = Math.max(0, Math.min(north, entry.north) - Math.max(south, entry.south));
      const tileArea = Math.max(0, entry.east - entry.west) * Math.max(0, entry.north - entry.south);
      return { entry, overlapArea: overlapW * overlapH, tileArea };
    })
    .sort((a, b) => b.overlapArea - a.overlapArea || a.tileArea - b.tileArea)
    .map((x) => x.entry);
  if (matching.length === 0) return null;

  const windows = [];
  for (const entry of matching) {
    const h = await getTileHandle(entry);
    if (!h) continue;
    const [ox, oy] = h.origin;
    const [rx, ry] = h.res;

    const corners = [
      latLonTo3035(south, west),
      latLonTo3035(south, east),
      latLonTo3035(north, west),
      latLonTo3035(north, east),
    ];
    const minE = Math.min(...corners.map((c) => c[0]));
    const maxE = Math.max(...corners.map((c) => c[0]));
    const minN = Math.min(...corners.map((c) => c[1]));
    const maxN = Math.max(...corners.map((c) => c[1]));

    const padPx = 3;
    const x0 = Math.max(0, Math.min(h.w - 1, Math.floor((minE - ox) / rx) - padPx));
    const x1 = Math.max(x0 + 1, Math.min(h.w, Math.ceil((maxE - ox) / rx) + padPx));
    const y0 = Math.max(0, Math.min(h.h - 1, Math.floor((maxN - oy) / ry) - padPx));
    const y1 = Math.max(y0 + 1, Math.min(h.h, Math.ceil((minN - oy) / ry) + padPx));
    if (x1 <= x0 || y1 <= y0) continue;

    try {
      const rasters = await h.image.readRasters({ window: [x0, y0, x1, y1] });
      const band = rasters[0];
      if (!band) continue;
      windows.push({
        city: entry.city,
        x0,
        y0,
        winW: x1 - x0,
        winH: y1 - y0,
        ox,
        oy,
        rx,
        ry,
        data: Uint16Array.from(band),
      });
    } catch (err) {
      console.warn(`Urban Atlas window read failed (${entry.file}):`, err.message);
    }
  }

  if (windows.length === 0) return null;

  const sampleWindowPixel = (win, px, py) => {
    const ix = px - win.x0;
    const iy = py - win.y0;
    if (ix < 0 || iy < 0 || ix >= win.winW || iy >= win.winH) return null;
    const v = win.data[iy * win.winW + ix];
    return isValidHeight(v) ? v : null;
  };

  const sampleAtLatLon = (lat, lon) => {
    const [E, N] = latLonTo3035(lat, lon);
    for (const win of windows) {
      const px = Math.floor((E - win.ox) / win.rx);
      const py = Math.floor((N - win.oy) / win.ry);
      const v = sampleWindowPixel(win, px, py);
      if (v !== null) return v;
    }
    return null;
  };

  const sampleBuildingMeters = (outerPts, centerLat, centerLon, localBounds) => {
    if (!Array.isArray(outerPts) || outerPts.length < 3) return null;
    let cx = 0;
    let cy = 0;
    for (const p of outerPts) {
      cx += p[0];
      cy += p[1];
    }
    cx /= outerPts.length;
    cy /= outerPts.length;

    const hits = [];
    const cLat = centerLat + cy / localBounds.metersPerDegLat;
    const cLon = centerLon + cx / localBounds.metersPerDegLon;
    const cVal = sampleAtLatLon(cLat, cLon);
    if (cVal !== null) hits.push(cVal);

    // Sample up to 4 interior points (70% from centroid toward vertices) for L-shapes/courtyards
    const stride = Math.max(1, Math.floor(outerPts.length / 4));
    let samples = 0;
    for (let i = 0; i < outerPts.length && samples < 4; i += stride, samples++) {
      const sx = cx + (outerPts[i][0] - cx) * 0.7;
      const sy = cy + (outerPts[i][1] - cy) * 0.7;
      const sLat = centerLat + sy / localBounds.metersPerDegLat;
      const sLon = centerLon + sx / localBounds.metersPerDegLon;
      const sv = sampleAtLatLon(sLat, sLon);
      if (sv !== null) hits.push(sv);
    }

    if (hits.length > 0) return median(hits);

    // Fallback: immediate 4 orthogonal 10m neighbors around centroid
    const [E, N] = latLonTo3035(cLat, cLon);
    for (const win of windows) {
      const px = Math.floor((E - win.ox) / win.rx);
      const py = Math.floor((N - win.oy) / win.ry);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nv = sampleWindowPixel(win, px + dx, py + dy);
        if (nv !== null) hits.push(nv);
      }
      if (hits.length > 0) return median(hits);
    }

    return null;
  };

  return {
    source: 'copernicus-ua-bbh-10m',
    city: windows[0].city,
    sampleAtLatLon,
    sampleBuildingMeters,
  };
}
