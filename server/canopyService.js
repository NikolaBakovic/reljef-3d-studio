import zlib from 'node:zlib';

const EARTH_RADIUS = 6378137;
const CHM_BASE_URL = 'https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm';

const headerCache = new Map();

function latLonToMercator(lat, lon) {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const mx = ((lon * Math.PI) / 180) * EARTH_RADIUS;
  const my = Math.log(Math.tan(Math.PI / 4 + ((clampedLat * Math.PI) / 180) / 2)) * EARTH_RADIUS;
  return { mx, my };
}

export function latLonToQuadkey(lat, lon, zoom = 9) {
  const sinLat = Math.sin((Math.max(-85.05112878, Math.min(85.05112878, lat)) * Math.PI) / 180);
  const n = 2 ** zoom;
  const x = Math.max(0, Math.min(n - 1, Math.floor(((lon + 180) / 360) * n)));
  const y = Math.max(
    0,
    Math.min(n - 1, Math.floor((0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * n))
  );
  let qk = '';
  for (let i = zoom; i > 0; i--) {
    let digit = 0;
    const mask = 1 << (i - 1);
    if ((x & mask) !== 0) digit += 1;
    if ((y & mask) !== 0) digit += 2;
    qk += digit;
  }
  return qk;
}

async function fetchRange(url, startByte, endByte, timeoutMs = 7500) {
  const res = await fetch(url, {
    headers: { Range: `bytes=${startByte}-${endByte}` },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.status !== 200 && res.status !== 206) {
    return null;
  }
  return Buffer.from(await res.arrayBuffer());
}

async function getQuadkeyHeader(quadkey) {
  if (headerCache.has(quadkey)) return headerCache.get(quadkey);

  const url = `${CHM_BASE_URL}/${quadkey}.tif`;
  try {
    const headBuf = await fetchRange(url, 0, 1023, 6000);
    if (!headBuf || headBuf.length < 16) {
      headerCache.set(quadkey, null);
      return null;
    }

    const version = headBuf.readUInt16LE(2);
    const tags = {};

    if (version === 43) {
      const ifdOff = Number(headBuf.readBigUInt64LE(8));
      const count = Number(headBuf.readBigUInt64LE(ifdOff));
      for (let i = 0; i < count; i++) {
        const off = ifdOff + 8 + i * 20;
        if (off + 20 > headBuf.length) break;
        const tag = headBuf.readUInt16LE(off);
        const type = headBuf.readUInt16LE(off + 2);
        const cnt = Number(headBuf.readBigUInt64LE(off + 4));
        const val = Number(headBuf.readBigUInt64LE(off + 12));
        tags[tag] = { type, cnt, val };
      }
    } else if (version === 42) {
      const ifdOff = headBuf.readUInt32LE(4);
      const count = headBuf.readUInt16LE(ifdOff);
      for (let i = 0; i < count; i++) {
        const off = ifdOff + 2 + i * 12;
        if (off + 12 > headBuf.length) break;
        const tag = headBuf.readUInt16LE(off);
        const type = headBuf.readUInt16LE(off + 2);
        const cnt = headBuf.readUInt32LE(off + 4);
        const val = headBuf.readUInt32LE(off + 8);
        tags[tag] = { type, cnt, val };
      }
    } else {
      headerCache.set(quadkey, null);
      return null;
    }

    const tagScale = tags[33550];
    const tagTie = tags[33922];
    const tagOff = tags[273];
    const tagCnt = tags[279];
    if (!tagScale || !tagTie || !tagOff || !tagCnt) {
      headerCache.set(quadkey, null);
      return null;
    }

    const geoStart = Math.min(tagScale.val, tagTie.val);
    const geoEnd = Math.max(tagScale.val + 24, tagTie.val + 48) - 1;
    const geoBuf = await fetchRange(url, geoStart, geoEnd, 6000);
    if (!geoBuf) {
      headerCache.set(quadkey, null);
      return null;
    }

    const scaleRel = tagScale.val - geoStart;
    const tieRel = tagTie.val - geoStart;
    const scaleX = geoBuf.readDoubleLE(scaleRel);
    const scaleY = geoBuf.readDoubleLE(scaleRel + 8);
    const tieX = geoBuf.readDoubleLE(tieRel + 24);
    const tieY = geoBuf.readDoubleLE(tieRel + 32);

    const header = {
      url,
      width: tags[256]?.val || 65536,
      height: tags[257]?.val || 65536,
      compression: tags[259]?.val || 8,
      predictor: tags[317]?.val || 1,
      rowsPerStrip: tags[278]?.val || 1,
      stripOffsetsPos: tagOff.val,
      stripByteCountsPos: tagCnt.val,
      stripOffType: tagOff.type,
      stripCntType: tagCnt.type,
      scaleX,
      scaleY,
      tieX,
      tieY,
    };

    headerCache.set(quadkey, header);
    return header;
  } catch {
    headerCache.set(quadkey, null);
    return null;
  }
}

function readEntryFromBuf(buf, byteOffset, tiffType) {
  if (tiffType === 16) {
    return Number(buf.readBigUInt64LE(byteOffset));
  }
  return buf.readUInt32LE(byteOffset);
}

/**
 * Fetches real 1m tree canopy height values (meters, 0-255) from the Meta / WRI Global
 * Canopy Height Cloud-Optimized GeoTIFF dataset via byte-range requests.
 * Row 0 corresponds to `bounds.south`, row `gridSize - 1` corresponds to `bounds.north`.
 */
export async function fetchCanopyGrid(bounds, gridSize = 80) {
  const { south, north, west, east } = bounds;
  if (!Number.isFinite(south) || !Number.isFinite(north) || !Number.isFinite(west) || !Number.isFinite(east)) {
    return null;
  }

  const rowsMeta = [];
  const colsLon = [];
  for (let c = 0; c < gridSize; c++) {
    colsLon.push(west + (c / (gridSize - 1)) * (east - west));
  }
  for (let r = 0; r < gridSize; r++) {
    rowsMeta.push(south + (r / (gridSize - 1)) * (north - south));
  }

  // Group requested grid cells by zoom-9 quadkey
  const byQuadkey = new Map();
  for (let r = 0; r < gridSize; r++) {
    const lat = rowsMeta[r];
    for (let c = 0; c < gridSize; c++) {
      const lon = colsLon[c];
      const qk = latLonToQuadkey(lat, lon, 9);
      let list = byQuadkey.get(qk);
      if (!list) {
        list = [];
        byQuadkey.set(qk, list);
      }
      list.push({ r, c, lat, lon });
    }
  }

  const values = new Array(gridSize * gridSize).fill(0);
  let decodedStrips = 0;

  for (const [quadkey, cells] of byQuadkey.entries()) {
    const header = await getQuadkeyHeader(quadkey);
    if (!header || header.compression !== 8) continue;

    const stripMap = new Map();
    let minStrip = Infinity;
    let maxStrip = -Infinity;

    for (const cell of cells) {
      const { mx, my } = latLonToMercator(cell.lat, cell.lon);
      const px = Math.max(0, Math.min(header.width - 1, Math.floor((mx - header.tieX) / header.scaleX)));
      const py = Math.max(0, Math.min(header.height - 1, Math.floor((header.tieY - my) / header.scaleY)));
      const stripIdx = Math.floor(py / header.rowsPerStrip);
      const rowInStrip = py % header.rowsPerStrip;

      if (stripIdx < minStrip) minStrip = stripIdx;
      if (stripIdx > maxStrip) maxStrip = stripIdx;

      let entry = stripMap.get(stripIdx);
      if (!entry) {
        entry = { stripIdx, maxPx: px, samples: [] };
        stripMap.set(stripIdx, entry);
      } else if (px > entry.maxPx) {
        entry.maxPx = px;
      }
      entry.samples.push({ r: cell.r, c: cell.c, px, rowInStrip });
    }

    const offElemSize = header.stripOffType === 16 ? 8 : 4;
    const cntElemSize = header.stripCntType === 16 ? 8 : 4;

    const offStart = header.stripOffsetsPos + minStrip * offElemSize;
    const offEnd = header.stripOffsetsPos + (maxStrip + 1) * offElemSize - 1;
    const cntStart = header.stripByteCountsPos + minStrip * cntElemSize;
    const cntEnd = header.stripByteCountsPos + (maxStrip + 1) * cntElemSize - 1;

    const [offBuf, cntBuf] = await Promise.all([
      fetchRange(header.url, offStart, offEnd, 7500),
      fetchRange(header.url, cntStart, cntEnd, 7500),
    ]);
    if (!offBuf || !cntBuf) continue;

    const stripJobs = Array.from(stripMap.values()).map((entry) => {
      const rel = entry.stripIdx - minStrip;
      const byteOffset = readEntryFromBuf(offBuf, rel * offElemSize, header.stripOffType);
      const byteLength = readEntryFromBuf(cntBuf, rel * cntElemSize, header.stripCntType);
      return { ...entry, byteOffset, byteLength };
    });

    const concurrency = 20;
    for (let i = 0; i < stripJobs.length; i += concurrency) {
      const batch = stripJobs.slice(i, i + concurrency);
      await Promise.all(
        batch.map(async (job) => {
          if (!job.byteLength || job.byteLength <= 0) return;
          try {
            const compressed = await fetchRange(
              header.url,
              job.byteOffset,
              job.byteOffset + job.byteLength - 1,
              7500
            );
            if (!compressed) return;
            const raw = zlib.inflateSync(compressed);
            decodedStrips++;

            // Decode horizontal differencing predictor up to maxPx + 4 cleanly per needed rowInStrip
            const undoEndX = Math.min(header.width - 1, job.maxPx + 4);
            const undoneRows = new Set();
            for (const s of job.samples) {
              const rowOffset = s.rowInStrip * header.width;
              if (header.predictor === 2 && !undoneRows.has(s.rowInStrip)) {
                undoneRows.add(s.rowInStrip);
                for (let x = 1; x <= undoEndX; x++) {
                  raw[rowOffset + x] = (raw[rowOffset + x] + raw[rowOffset + x - 1]) & 0xff;
                }
              }

              // 5px (~6m) local maximum so isolated yard trees are never skipped between grid samples
              let peak = 0;
              const x0 = Math.max(0, s.px - 2);
              const x1 = Math.min(header.width - 1, s.px + 2);
              for (let x = x0; x <= x1; x++) {
                const h = raw[rowOffset + x];
                if (h > peak && h < 250) peak = h;
              }
              values[s.r * gridSize + s.c] = peak;
            }
          } catch {
            // Skip failed individual strip cleanly
          }
        })
      );
    }
  }

  if (decodedStrips === 0) return null;

  let treePixels = 0;
  let maxHeightMeters = 0;
  for (const v of values) {
    if (v >= 3) treePixels++;
    if (v > maxHeightMeters) maxHeightMeters = v;
  }

  return {
    source: 'meta-wri-1m',
    gridSize,
    values,
    treeCoverPercent: Math.round((treePixels / values.length) * 100),
    maxHeightMeters,
  };
}
