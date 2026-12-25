import * as THREE from 'three';

/**
 * Sutherland-Hodgman 2D polygon clipper against axis-aligned square [-half, half] x [-half, half].
 */
export function clipPolygonToSquare(points, half) {
  if (!points || points.length < 3) return [];

  const edges = [
    { inside: (p) => p[0] >= -half, intersect: (a, b) => intersectVertical(a, b, -half) },
    { inside: (p) => p[0] <= half, intersect: (a, b) => intersectVertical(a, b, half) },
    { inside: (p) => p[1] >= -half, intersect: (a, b) => intersectHorizontal(a, b, -half) },
    { inside: (p) => p[1] <= half, intersect: (a, b) => intersectHorizontal(a, b, half) },
  ];

  let output = points;
  for (const edge of edges) {
    const input = output;
    output = [];
    if (input.length === 0) break;

    let s = input[input.length - 1];
    for (const e of input) {
      const eIn = edge.inside(e);
      const sIn = edge.inside(s);
      if (eIn) {
        if (!sIn) output.push(edge.intersect(s, e));
        output.push(e);
      } else if (sIn) {
        output.push(edge.intersect(s, e));
      }
      s = e;
    }
  }

  return deduplicateRing(output);
}

function intersectVertical(a, b, x) {
  const dx = b[0] - a[0];
  if (Math.abs(dx) < 1e-9) return [x, a[1]];
  const t = (x - a[0]) / dx;
  return [x, a[1] + t * (b[1] - a[1])];
}

function intersectHorizontal(a, b, y) {
  const dy = b[1] - a[1];
  if (Math.abs(dy) < 1e-9) return [a[0], y];
  const t = (y - a[1]) / dy;
  return [a[0] + t * (b[0] - a[0]), y];
}

export function deduplicateRing(pts, eps = 1e-4) {
  const clean = [];
  for (const p of pts) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > eps) {
      clean.push(p);
    }
  }
  if (clean.length > 2) {
    const first = clean[0];
    const last = clean[clean.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= eps) {
      clean.pop();
    }
  }
  return clean;
}

export function cleanPolygonRing(pts, minDist = 0.03) {
  if (!pts || pts.length < 3) return [];
  const deduped = deduplicateRing(pts, minDist);
  if (deduped.length < 3) return [];
  // Remove nearly-collinear zero-area vertices that cause triangulation cracks
  const cleaned = [];
  for (let i = 0; i < deduped.length; i++) {
    const prev = deduped[(i - 1 + deduped.length) % deduped.length];
    const curr = deduped[i];
    const next = deduped[(i + 1) % deduped.length];
    const v1x = curr[0] - prev[0];
    const v1y = curr[1] - prev[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < minDist || l2 < minDist) continue;
    const cross = Math.abs(v1x * v2y - v1y * v2x) / (l1 * l2);
    const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
    if (cross < 1e-3 && dot > 0) continue;
    cleaned.push(curr);
  }
  return cleaned.length >= 3 ? cleaned : deduped;
}

export function polygonSignedArea(pts) {
  let area = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    area += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  }
  return area * 0.5;
}

/**
 * Liang-Barsky 2D segment clipping against [-half, half] x [-half, half].
 */
export function clipSegmentToSquare(p0, p1, half) {
  let t0 = 0;
  let t1 = 1;
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];

  const checks = [
    [-dx, p0[0] - -half],
    [dx, half - p0[0]],
    [-dy, p0[1] - -half],
    [dy, half - p0[1]],
  ];

  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  return [
    [p0[0] + t0 * dx, p0[1] + t0 * dy],
    [p0[0] + t1 * dx, p0[1] + t1 * dy],
  ];
}

/**
 * Bilinear sample of elevation (in meters above minimum elevation in bbox) at local metric (x, y).
 */
export function sampleElevationMeters(xMeters, yMeters, elevation, sizeMeters) {
  if (!elevation || !elevation.values || !elevation.gridSize || elevation.reliefMeters <= 0.1) {
    return 0;
  }
  const n = elevation.gridSize;
  const half = sizeMeters / 2;
  const u = Math.min(Math.max((xMeters + half) / sizeMeters, 0), 1);
  const v = Math.min(Math.max((yMeters + half) / sizeMeters, 0), 1);

  const gx = u * (n - 1);
  const gy = v * (n - 1);
  const c0 = Math.floor(gx);
  const r0 = Math.floor(gy);
  const c1 = Math.min(c0 + 1, n - 1);
  const r1 = Math.min(r0 + 1, n - 1);
  const fx = gx - c0;
  const fy = gy - r0;

  const v00 = elevation.values[r0 * n + c0] - elevation.min;
  const v10 = elevation.values[r0 * n + c1] - elevation.min;
  const v01 = elevation.values[r1 * n + c0] - elevation.min;
  const v11 = elevation.values[r1 * n + c1] - elevation.min;

  const top = v00 * (1 - fx) + v10 * fx;
  const bot = v01 * (1 - fx) + v11 * fx;
  return top * (1 - fy) + bot * fy;
}

/**
 * Fast pure-JS scanline rasterizer for closed water polygons (with holes!) and river lines
 * into a crisp res x res Float32 mask (0 = land, 1 = water).
 * Works identically in browser and Node.js.
 */
export function buildWaterMask({ waterPolygons, waterLines, innerSizeMm, mmPerMeter, res = 192 }) {
  const mask = new Float32Array(res * res);
  const pondMask = new Float32Array(res * res);
  const pondPolygons = [];
  const halfMm = innerSizeMm / 2;

  const toGridX = (xMm) => ((xMm + halfMm) / innerSizeMm) * (res - 1);
  const toGridY = (yNorthMm) => ((yNorthMm + halfMm) / innerSizeMm) * (res - 1);

  // Even-odd scanline fill for polygon (outer + holes)
  const fillPolygonWithHoles = (ringsMm, targetMask = mask) => {
    const ringsG = ringsMm
      .filter((r) => r && r.length >= 3)
      .map((r) => r.map(([x, y]) => [toGridX(x), toGridY(y)]));
    if (ringsG.length === 0) return;

    let minRow = res - 1;
    let maxRow = 0;
    for (const r of ringsG) {
      for (const [, y] of r) {
        if (y < minRow) minRow = Math.max(0, Math.floor(y));
        if (y > maxRow) maxRow = Math.min(res - 1, Math.ceil(y));
      }
    }

    for (let row = minRow; row <= maxRow; row++) {
      const sy = row === 0 ? 1e-4 : row === res - 1 ? res - 1 - 1e-4 : row + 1e-4;
      const xs = [];
      for (const r of ringsG) {
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
          const [x1, y1] = r[j];
          const [x2, y2] = r[i];
          if ((y1 <= sy && y2 > sy) || (y2 <= sy && y1 > sy)) {
            xs.push(x1 + ((sy - y1) * (x2 - x1)) / (y2 - y1));
          }
        }
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const cStart = Math.max(0, Math.ceil(xs[k] - 1e-4));
        const cEnd = Math.min(res - 1, Math.floor(xs[k + 1] + 1e-4));
        const rowOff = row * res;
        for (let c = cStart; c <= cEnd; c++) {
          targetMask[rowOff + c] = 1;
        }
      }
    }
  };

  for (const poly of waterPolygons || []) {
    const outerMm = clipPolygonToSquare(
      poly.outer.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]),
      halfMm
    );
    if (outerMm.length < 3) continue;
    const rings = [outerMm];
    for (const h of poly.holes || []) {
      const holeMm = clipPolygonToSquare(
        h.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]),
        halfMm
      );
      if (holeMm.length >= 3) rings.push(holeMm);
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of outerMm) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const touchesEdge =
      minX <= -halfMm + 1.8 ||
      maxX >= halfMm - 1.8 ||
      minY <= -halfMm + 1.8 ||
      maxY >= halfMm - 1.8;
    const areaMm2 = Math.abs(polygonSignedArea(outerMm));
    const isMajorWater = touchesEdge || areaMm2 >= Math.max(120, innerSizeMm * innerSizeMm * 0.018);

    if (isMajorWater) {
      fillPolygonWithHoles(rings, mask);
    } else {
      fillPolygonWithHoles(rings, pondMask);
      pondPolygons.push({ outer: poly.outer, holes: poly.holes || [] });
    }
  }

  // Stamp waterway lines as thick rounded strokes into the mask
  for (const line of waterLines || []) {
    const radCells = Math.max(1.2, ((line.width * mmPerMeter) / 2 / innerSizeMm) * res);
    for (let i = 0; i < line.points.length - 1; i++) {
      const a = [line.points[i][0] * mmPerMeter, line.points[i][1] * mmPerMeter];
      const b = [line.points[i + 1][0] * mmPerMeter, line.points[i + 1][1] * mmPerMeter];
      const clipped = clipSegmentToSquare(a, b, halfMm);
      if (!clipped) continue;
      const x0 = toGridX(clipped[0][0]);
      const y0 = toGridY(clipped[0][1]);
      const x1 = toGridX(clipped[1][0]);
      const y1 = toGridY(clipped[1][1]);
      const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
      const rInt = Math.ceil(radCells);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const cx = x0 + (x1 - x0) * t;
        const cy = y0 + (y1 - y0) * t;
        const cMin = Math.max(0, Math.floor(cx - rInt));
        const cMax = Math.min(res - 1, Math.ceil(cx + rInt));
        const rMin = Math.max(0, Math.floor(cy - rInt));
        const rMax = Math.min(res - 1, Math.ceil(cy + rInt));
        for (let rr = rMin; rr <= rMax; rr++) {
          for (let cc = cMin; cc <= cMax; cc++) {
            if ((cc - cx) ** 2 + (rr - cy) ** 2 <= radCells * radCells) {
              mask[rr * res + cc] = 1;
            }
          }
        }
      }
    }
  }

  // Build silky-smooth Gaussian-blurred versions of the water & pond masks
  const blurMask = (src, passes) => {
    const out = new Float32Array(src);
    const tmp = new Float32Array(res * res);
    const kernel = [0.06, 0.24, 0.4, 0.24, 0.06];
    for (let pass = 0; pass < passes; pass++) {
      for (let r = 0; r < res; r++) {
        const off = r * res;
        for (let c = 0; c < res; c++) {
          let sum = 0;
          for (let k = -2; k <= 2; k++) {
            const nc = Math.min(Math.max(c + k, 0), res - 1);
            sum += out[off + nc] * kernel[k + 2];
          }
          tmp[off + c] = sum;
        }
      }
      for (let r = 0; r < res; r++) {
        for (let c = 0; c < res; c++) {
          let sum = 0;
          for (let k = -2; k <= 2; k++) {
            const nr = Math.min(Math.max(r + k, 0), res - 1);
            sum += tmp[nr * res + c] * kernel[k + 2];
          }
          out[r * res + c] = sum;
        }
      }
    }
    return out;
  };

  const smoothMask = blurMask(mask, 2);
  const smoothPondMask = blurMask(pondMask, 1);

  const sampleFrom = (arr, xMm, yNorthMm) => {
    const gx = Math.min(Math.max(toGridX(xMm), 0), res - 1);
    const gy = Math.min(Math.max(toGridY(yNorthMm), 0), res - 1);
    const c0 = Math.floor(gx);
    const r0 = Math.floor(gy);
    const c1 = Math.min(c0 + 1, res - 1);
    const r1 = Math.min(r0 + 1, res - 1);
    const fx = gx - c0;
    const fy = gy - r0;
    const v00 = arr[r0 * res + c0];
    const v10 = arr[r0 * res + c1];
    const v01 = arr[r1 * res + c0];
    const v11 = arr[r1 * res + c1];
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
  };

  const sample = (xMm, yNorthMm) => sampleFrom(mask, xMm, yNorthMm);
  const sampleSmooth = (xMm, yNorthMm) => sampleFrom(smoothMask, xMm, yNorthMm);
  const samplePond = (xMm, yNorthMm) => sampleFrom(pondMask, xMm, yNorthMm);
  const samplePondSmooth = (xMm, yNorthMm) => sampleFrom(smoothPondMask, xMm, yNorthMm);

  let waterCells = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i] > 0.5) waterCells++;
  let pondCells = 0;
  for (let i = 0; i < pondMask.length; i++) if (pondMask[i] > 0.5) pondCells++;

  return {
    mask,
    smoothMask,
    pondMask,
    smoothPondMask,
    pondPolygons,
    res,
    sample,
    sampleSmooth,
    samplePond,
    samplePondSmooth,
    hasWater: waterCells > 0,
    hasPonds: pondCells > 0,
  };
}

/**
 * Build a 100% watertight solid terrain mesh with TRUE Z = 0 OPEN RIVER CUTOUTS:
 * — Rivers and lakes are cut cleanly all the way down to Z = 0 (ZERO 3D plastic in water!)
 * — Uses triangle-level Marching-Squares clipping so shorelines are crisp, manifold & leak-free for STL printing
 * — Visual-only flat light-blue paper plane sits at Y = 0.06 mm underneath to show real riverbank & bridge shadows.
 */
export function createSmoothRecessedTerrainAndWater({
  innerSizeMm,
  baseThicknessMm,
  elevation,
  sizeMeters,
  mmPerMeter,
  terrainExaggeration,
  waterMask,
  recessDepthMm = 1.65,
  segments = 112,
  maxReliefRatio = 0.24,
  contourSteps = 0,
}) {
  const halfMm = innerSizeMm / 2;
  const stride = segments + 1;
  const totalVerts = stride * stride;
  const maxReliefMm = innerSizeMm * maxReliefRatio;
  const rawMaxReliefMm = Math.min(
    Math.max(0.2, (elevation?.reliefMeters || 0) * mmPerMeter * terrainExaggeration),
    maxReliefMm
  );
  const terraceStepMm = contourSteps > 0 ? rawMaxReliefMm / contourSteps : 0;

  const gridX = new Float32Array(totalVerts);
  const gridZ = new Float32Array(totalVerts);
  const gridU = new Float32Array(totalVerts);
  const gridV = new Float32Array(totalVerts);
  const landHeights = new Float32Array(totalVerts);
  const topHeights = new Float32Array(totalVerts);
  const waterField = new Float32Array(totalVerts);

  let waterVerts = 0;
  for (let row = 0; row <= segments; row++) {
    const v = row / segments; // 0 = south (+halfMm), 1 = north (-halfMm)
    const yNorthMm = -halfMm + v * innerSizeMm;
    const zMm = halfMm - v * innerSizeMm;
    const yMeters = yNorthMm / mmPerMeter;
    for (let col = 0; col <= segments; col++) {
      const u = col / segments;
      const xMm = -halfMm + u * innerSizeMm;
      const xMeters = xMm / mmPerMeter;

      const elevM = sampleElevationMeters(xMeters, yMeters, elevation, sizeMeters);
      let reliefMm = Math.min(elevM * mmPerMeter * terrainExaggeration, maxReliefMm);
      if (terraceStepMm > 0.05) {
        reliefMm = Math.floor(reliefMm / terraceStepMm + 0.5) * terraceStepMm;
      }
      const landY = baseThicknessMm + reliefMm;

      const rawW = waterMask ? waterMask.sampleSmooth(xMm, yNorthMm) : 0;
      const rawPond = waterMask?.hasPonds ? waterMask.samplePondSmooth(xMm, yNorthMm) : 0;
      const bankT = Math.min(1, Math.max(0, (rawW - 0.22) / 0.28));
      const bankBevel = bankT * bankT * (3 - 2 * bankT) * Math.min(0.32, baseThicknessMm * 0.18);
      const pondS = rawPond * rawPond * (3 - 2 * rawPond);
      const pondDip = pondS * Math.min(0.90, Math.max(0.55, baseThicknessMm * 0.52));
      const topY = Math.max(0.55, landY - bankBevel - pondDip);
      if (rawW >= 0.5) waterVerts++;

      const idx = row * stride + col;
      gridX[idx] = xMm;
      gridZ[idx] = zMm;
      gridU[idx] = u;
      gridV[idx] = v;
      landHeights[idx] = landY;
      topHeights[idx] = topY;
      waterField[idx] = rawW;
    }
  }

  const hasOpenWater = Boolean(waterMask?.hasWater && waterVerts > 0);

  const sampleGrid = (arr, xMm, yNorthMm) => {
    const u = Math.min(Math.max((xMm + halfMm) / innerSizeMm, 0), 1);
    const v = Math.min(Math.max((yNorthMm + halfMm) / innerSizeMm, 0), 1);
    const gx = u * segments;
    const gy = v * segments;
    const c0 = Math.floor(gx);
    const r0 = Math.floor(gy);
    const c1 = Math.min(c0 + 1, segments);
    const r1 = Math.min(r0 + 1, segments);
    const fx = gx - c0;
    const fy = gy - r0;
    const h00 = arr[r0 * stride + c0];
    const h10 = arr[r0 * stride + c1];
    const h01 = arr[r1 * stride + c0];
    const h11 = arr[r1 * stride + c1];
    return (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy;
  };

  const sampleLandY = (xMm, yNorthMm) => sampleGrid(landHeights, xMm, yNorthMm);
  const isPointOnLand = (xMm, yNorthMm) => {
    if (hasOpenWater && sampleGrid(waterField, xMm, yNorthMm) >= 0.5) return false;
    if (waterMask?.hasPonds && waterMask.samplePond(xMm, yNorthMm) >= 0.45) return false;
    return true;
  };
  const sampleSurfaceY = (xMm, yNorthMm) => {
    if (hasOpenWater && sampleGrid(waterField, xMm, yNorthMm) >= 0.5) return 0;
    return sampleGrid(topHeights, xMm, yNorthMm);
  };

  const topBotPos = [];
  const topBotUv = [];
  const wallPos = [];
  const wallUv = [];

  const V = (idx) => ({
    idx,
    x: gridX[idx],
    z: gridZ[idx],
    u: gridU[idx],
    v: gridV[idx],
    topY: topHeights[idx],
    w: waterField[idx],
  });

  const isoCache = new Map();
  const edgeIso = (iA, iB) => {
    const lo = iA < iB ? iA : iB;
    const hi = iA < iB ? iB : iA;
    const key = lo * totalVerts + hi;
    let cached = isoCache.get(key);
    if (cached) return cached;
    const w0 = waterField[lo];
    const w1 = waterField[hi];
    const denom = w1 - w0;
    const t = Math.abs(denom) < 1e-6 ? 0.5 : Math.min(0.96, Math.max(0.04, (0.5 - w0) / denom));
    cached = {
      x: gridX[lo] + (gridX[hi] - gridX[lo]) * t,
      z: gridZ[lo] + (gridZ[hi] - gridZ[lo]) * t,
      u: gridU[lo] + (gridU[hi] - gridU[lo]) * t,
      v: gridV[lo] + (gridV[hi] - gridV[lo]) * t,
      topY: topHeights[lo] + (topHeights[hi] - topHeights[lo]) * t,
    };
    isoCache.set(key, cached);
    return cached;
  };

  const emitLandTri = (p0, p1, p2) => {
    // Top face (CCW +Y)
    topBotPos.push(
      p0.x, p0.topY, p0.z,
      p1.x, p1.topY, p1.z,
      p2.x, p2.topY, p2.z
    );
    topBotUv.push(p0.u, p0.v, p1.u, p1.v, p2.u, p2.v);
    // Flat bottom face at Y = 0 (CW -> -Y)
    topBotPos.push(
      p0.x, 0, p0.z,
      p2.x, 0, p2.z,
      p1.x, 0, p1.z
    );
    topBotUv.push(p0.u, p0.v, p2.u, p2.v, p1.u, p1.v);
  };

  const pushQuadWall = (A, B) => {
    const t0x = A.x, t0y = A.topY, t0z = A.z;
    const b0x = A.x, b0y = 0, b0z = A.z;
    const t1x = B.x, t1y = B.topY, t1z = B.z;
    const b1x = B.x, b1y = 0, b1z = B.z;
    wallPos.push(
      t0x, t0y, t0z,
      b0x, b0y, b0z,
      b1x, b1y, b1z,
      t0x, t0y, t0z,
      b1x, b1y, b1z,
      t1x, t1y, t1z
    );
    wallUv.push(0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1);
  };

  const emitClippedTri = (i0, i1, i2) => {
    const verts = [V(i0), V(i1), V(i2)];
    const land = verts.map((vt) => !hasOpenWater || vt.w < 0.5);
    const count = (land[0] ? 1 : 0) + (land[1] ? 1 : 0) + (land[2] ? 1 : 0);

    if (count === 0) return;

    if (count === 3) {
      emitLandTri(verts[0], verts[1], verts[2]);
      return;
    }

    if (count === 1) {
      const aIdx = land[0] ? 0 : land[1] ? 1 : 2;
      const vA = verts[aIdx];
      const vB = verts[(aIdx + 1) % 3];
      const vC = verts[(aIdx + 2) % 3];
      const P1 = edgeIso(vA.idx, vB.idx);
      const P2 = edgeIso(vC.idx, vA.idx);
      emitLandTri(vA, P1, P2);
      pushQuadWall(P1, P2);
      return;
    }

    // count === 2
    const cIdx = !land[0] ? 0 : !land[1] ? 1 : 2;
    const vA = verts[(cIdx + 1) % 3];
    const vB = verts[(cIdx + 2) % 3];
    const vC = verts[cIdx];
    const P1 = edgeIso(vB.idx, vC.idx);
    const P2 = edgeIso(vC.idx, vA.idx);
    emitLandTri(vA, vB, P1);
    emitLandTri(vA, P1, P2);
    pushQuadWall(P1, P2);
  };

  // 1) Watertight land top & bottom triangles + open shoreline vertical walls
  for (let row = 0; row < segments; row++) {
    for (let col = 0; col < segments; col++) {
      const a = row * stride + col;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      emitClippedTri(a, b, d);
      emitClippedTri(a, d, c);
    }
  }

  // 2) Outer perimeter cutaway walls clipped accurately where rivers meet the frame edge
  const pushBoundarySegment = (i0, i1) => {
    const l0 = !hasOpenWater || waterField[i0] < 0.5;
    const l1 = !hasOpenWater || waterField[i1] < 0.5;
    if (l0 && l1) {
      pushQuadWall(V(i0), V(i1));
    } else if (l0 && !l1) {
      pushQuadWall(V(i0), edgeIso(i0, i1));
    } else if (!l0 && l1) {
      pushQuadWall(edgeIso(i0, i1), V(i1));
    }
  };

  // South (row = 0, col = 0 -> segments)
  for (let col = 0; col < segments; col++) pushBoundarySegment(col, col + 1);
  // East (col = segments, row = 0 -> segments)
  for (let row = 0; row < segments; row++) pushBoundarySegment(row * stride + segments, (row + 1) * stride + segments);
  // North (row = segments, col = segments -> 0)
  for (let col = segments; col > 0; col--) pushBoundarySegment(segments * stride + col, segments * stride + (col - 1));
  // West (col = 0, row = segments -> 0)
  for (let row = segments; row > 0; row--) pushBoundarySegment(row * stride, (row - 1) * stride);

  const topBotVertCount = topBotPos.length / 3;
  const wallVertCount = wallPos.length / 3;
  const allPos = new Float32Array(topBotPos.length + wallPos.length);
  allPos.set(topBotPos, 0);
  allPos.set(wallPos, topBotPos.length);
  const allUv = new Float32Array(topBotUv.length + wallUv.length);
  allUv.set(topBotUv, 0);
  allUv.set(wallUv, topBotUv.length);

  const terrainGeometry = new THREE.BufferGeometry();
  terrainGeometry.setAttribute('position', new THREE.BufferAttribute(allPos, 3));
  terrainGeometry.setAttribute('uv', new THREE.BufferAttribute(allUv, 2));
  terrainGeometry.addGroup(0, topBotVertCount, 0);
  terrainGeometry.addGroup(topBotVertCount, wallVertCount, 1);
  terrainGeometry.computeVertexNormals();

  // 3) Flat Light-Blue Paper backing sheet at Y = 0.06 mm (VISUAL ONLY — NOT in STL!)
  let waterGeometry = null;
  if (hasOpenWater) {
    const yPaper = 0.06;
    const wPos = new Float32Array([
      -halfMm, yPaper,  halfMm,
       halfMm, yPaper,  halfMm,
       halfMm, yPaper, -halfMm,
      -halfMm, yPaper,  halfMm,
       halfMm, yPaper, -halfMm,
      -halfMm, yPaper, -halfMm,
    ]);
    const wUv = new Float32Array([
      0, 0,
      1, 0,
      1, 1,
      0, 0,
      1, 1,
      0, 1,
    ]);
    waterGeometry = new THREE.BufferGeometry();
    waterGeometry.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    waterGeometry.setAttribute('uv', new THREE.BufferAttribute(wUv, 2));
    waterGeometry.computeVertexNormals();
  }

  return {
    terrainGeometry,
    waterGeometry,
    hasRecessedWater: hasOpenWater,
    waterPercent: Math.round((waterVerts / totalVerts) * 100),
    sampleSurfaceY,
    sampleLandY,
    isPointOnLand,
  };
}

/**
 * Create a clean architectural bridge spanning straight across a river valley with:
 * - Level/smoothly graded solid deck connecting both riverbanks
 * - Crisp raised side parapet guardrails
 * - Solid vertical architectural piers seated down into the riverbed (100% 3D-printable without supports!)
 */
export function createArchitecturalBridgeGeometry(
  pointsMm,
  widthMm,
  sampleSurfaceY,
  sampleLandY,
  isPointOnLand = () => true,
  includeGuardrails = true,
  layerLevel = 1
) {
  if (!pointsMm || pointsMm.length < 2) return null;

  // Compute cumulative arc length along the bridge polyline
  const cumLen = [0];
  for (let i = 1; i < pointsMm.length; i++) {
    const seg = Math.hypot(pointsMm[i][0] - pointsMm[i - 1][0], pointsMm[i][1] - pointsMm[i - 1][1]);
    cumLen.push(cumLen[i - 1] + seg);
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen < 0.6) return null;

  const sampleAtDist = (dist) => {
    const clamped = Math.max(0, Math.min(totalLen, dist));
    let segIdx = 0;
    while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < clamped) segIdx++;
    const segLen = Math.max(1e-5, cumLen[segIdx + 1] - cumLen[segIdx]);
    const localT = (clamped - cumLen[segIdx]) / segLen;
    const a = pointsMm[segIdx];
    const b = pointsMm[segIdx + 1];
    return [a[0] + (b[0] - a[0]) * localT, a[1] + (b[1] - a[1]) * localT];
  };

  const sampleBankAnchorY = (fromStart) => {
    const p0 = fromStart ? pointsMm[0] : pointsMm[pointsMm.length - 1];
    const p1 = fromStart ? pointsMm[1] : pointsMm[pointsMm.length - 2];
    const dx = p0[0] - p1[0];
    const dy = p0[1] - p1[1];
    const len = Math.max(1e-5, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;

    let bestY = sampleLandY(p0[0], p0[1]);
    for (const dOut of [0.8, 1.8, 2.5]) {
      const px = p0[0] + ux * dOut;
      const py = p0[1] + uy * dOut;
      if (isPointOnLand(px, py)) {
        bestY = Math.max(bestY, sampleLandY(px, py));
      }
    }
    const maxScan = Math.min(totalLen * 0.16, 4.5);
    for (const frac of [0.33, 0.66, 1.0]) {
      const dist = fromStart ? maxScan * frac : totalLen - maxScan * frac;
      const [px, py] = sampleAtDist(dist);
      if (isPointOnLand(px, py)) {
        bestY = Math.max(bestY, sampleLandY(px, py));
      }
    }
    return bestY;
  };

  const bankStartY = sampleBankAnchorY(true);
  const bankEndY = sampleBankAnchorY(false);

  // Sample clearance along span so bridge stays cleanly above river valley walls & mid-stream obstacles
  let extraClearance = 0;
  for (let k = 1; k <= 7; k++) {
    const t = k / 8;
    const [px, py] = sampleAtDist(t * totalLen);
    const lin = bankStartY * (1 - t) + bankEndY * t;
    const surf = sampleSurfaceY(px, py);
    if (surf + 0.75 > lin + 0.5) {
      extraClearance = Math.max(extraClearance, (surf + 0.75 - (lin + 0.5)) / Math.max(0.35, Math.sin(t * Math.PI)));
    }
  }

  const extraLayerLift = Math.max(0, Math.min(2, (Number(layerLevel) || 1) - 1)) * 1.15;
  const deckAtFraction = (t) => {
    const lin = bankStartY * (1 - t) + bankEndY * t;
    const camber = Math.sin(t * Math.PI) * (Math.min(0.35, totalLen * 0.014) + Math.min(1.6, extraLayerLift > 0 ? Math.max(0.4, extraClearance) : extraClearance));
    return lin + 0.34 + extraLayerLift + camber;
  };

  const deckThick = Math.max(0.55, Math.min(0.95, widthMm * 0.22));
  const railH = 0.16;
  const railW = Math.min(0.24, Math.max(0.18, widthMm * 0.06));
  const bridgeW = Math.max(widthMm * 1.06, 1.3);

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const pushBoxSegment = (x0, y0, z0, x1, y1, z1, halfW, botOff, topOff) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 0.06) return;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy * halfW;
    const ny = ux * halfW;
    const cap = Math.min(halfW * 0.35, 0.25);

    const ax = x0 - ux * cap;
    const ay = y0 - uy * cap;
    const bx = x1 + ux * cap;
    const by = y1 + uy * cap;

    const p0tl = [ax + nx, z0 + topOff, -(ay + ny)];
    const p0tr = [ax - nx, z0 + topOff, -(ay - ny)];
    const p0bl = [ax + nx, z0 + botOff, -(ay + ny)];
    const p0br = [ax - nx, z0 + botOff, -(ay - ny)];

    const p1tl = [bx + nx, z1 + topOff, -(by + ny)];
    const p1tr = [bx - nx, z1 + topOff, -(by - ny)];
    const p1bl = [bx + nx, z1 + botOff, -(by + ny)];
    const p1br = [bx - nx, z1 + botOff, -(by - ny)];

    // Outward-facing CCW winding (Top +Y, Bottom -Y, Left, Right, Start cap, End cap)
    pushTri(p0tl, p1tr, p1tl); pushTri(p0tl, p0tr, p1tr);
    pushTri(p0bl, p1bl, p1br); pushTri(p0bl, p1br, p0br);
    pushTri(p0bl, p0tl, p1tl); pushTri(p0bl, p1tl, p1bl);
    pushTri(p0br, p1br, p1tr); pushTri(p0br, p1tr, p0tr);
    pushTri(p0bl, p0br, p0tr); pushTri(p0bl, p0tr, p0tl);
    pushTri(p1bl, p1tl, p1tr); pushTri(p1bl, p1tr, p1br);
  };

  const pushPillar = (cx, cy, botY, topY, wAlong, wAcross, angleRad, addHaunches = false, deckSlope = 0) => {
    const h = topY - botY;
    if (h < 0.45) return;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const hx = wAlong * 0.5;
    const hz = wAcross * 0.5;
    const topAt = (lx) => topY + lx * deckSlope;
    const v = (lx, y, lz) => [
      cx + lx * cos - lz * sin,
      y,
      -(cy + lx * sin + lz * cos),
    ];
    const b0 = v(-hx, botY, -hz);
    const b1 = v(hx, botY, -hz);
    const b2 = v(hx, botY, hz);
    const b3 = v(-hx, botY, hz);
    const t0 = v(-hx, topAt(-hx), -hz);
    const t1 = v(hx, topAt(hx), -hz);
    const t2 = v(hx, topAt(hx), hz);
    const t3 = v(-hx, topAt(-hx), hz);

    // 4 sides + top + bottom
    pushTri(b0, b1, t1); pushTri(b0, t1, t0);
    pushTri(b1, b2, t2); pushTri(b1, t2, t1);
    pushTri(b2, b3, t3); pushTri(b2, t3, t2);
    pushTri(b3, b0, t0); pushTri(b3, t0, t3);
    pushTri(t0, t1, t2); pushTri(t0, t2, t3);
    pushTri(b0, b2, b1); pushTri(b0, b3, b2);

    // Subtle 45-degree arched haunch brackets under deck (classic masonry viaduct silhouette + self-supporting overhang)
    if (addHaunches && h > 1.2) {
      const flareL = Math.min(0.55, Math.max(0.28, h * 0.24));
      const flareD = Math.min(0.55, Math.max(0.28, h * 0.28));
      const hhz = hz * 0.96;
      const inX = Math.max(0.05, hx - 0.08);
      for (const dir of [1, -1]) {
        const innerX = dir * inX;
        const outerX = dir * (hx + flareL);
        const pInTopY = topAt(innerX);
        const pOutTopY = topAt(outerX);
        const tipBottomY = Math.max(botY + 0.1, pInTopY - flareD);
        const pInBotL = v(innerX, tipBottomY, -hhz);
        const pInBotR = v(innerX, tipBottomY, hhz);
        const pInTopL = v(innerX, pInTopY, -hhz);
        const pInTopR = v(innerX, pInTopY, hhz);
        const pOutTopL = v(outerX, pOutTopY, -hhz);
        const pOutTopR = v(outerX, pOutTopY, hhz);

        // Side triangles + diagonal soffit + top cap + back cap
        if (dir > 0) {
          pushTri(pInBotL, pOutTopL, pInTopL);
          pushTri(pInBotR, pInTopR, pOutTopR);
          pushTri(pInTopL, pOutTopL, pOutTopR);
          pushTri(pInTopL, pOutTopR, pInTopR);
          pushTri(pInBotL, pInBotR, pOutTopR);
          pushTri(pInBotL, pOutTopR, pOutTopL);
          pushTri(pInBotL, pInTopL, pInTopR);
          pushTri(pInBotL, pInTopR, pInBotR);
        } else {
          pushTri(pInBotL, pInTopL, pOutTopL);
          pushTri(pInBotR, pOutTopR, pInTopR);
          pushTri(pInTopL, pInTopR, pOutTopR);
          pushTri(pInTopL, pOutTopR, pOutTopL);
          pushTri(pInBotL, pOutTopL, pOutTopR);
          pushTri(pInBotL, pOutTopR, pInBotR);
          pushTri(pInBotL, pInBotR, pInTopR);
          pushTri(pInBotL, pInTopR, pInTopL);
        }
      }
    }
  };

  // Build continuous level/graded deck + subtle side parapet rails along span
  for (let i = 0; i < pointsMm.length - 1; i++) {
    const a = pointsMm[i];
    const b = pointsMm[i + 1];
    const t0 = cumLen[i] / totalLen;
    const t1 = cumLen[i + 1] / totalLen;
    const y0 = deckAtFraction(t0);
    const y1 = deckAtFraction(t1);

    pushBoxSegment(a[0], a[1], y0, b[0], b[1], y1, bridgeW * 0.5, -deckThick, 0);

    if (includeGuardrails && bridgeW >= 2.2) {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len > 0.1) {
        const nx = (-dy / len) * (bridgeW * 0.5 - railW * 0.5);
        const ny = (dx / len) * (bridgeW * 0.5 - railW * 0.5);
        pushBoxSegment(a[0] + nx, a[1] + ny, y0, b[0] + nx, b[1] + ny, y1, railW * 0.5, -0.1, railH);
        pushBoxSegment(a[0] - nx, a[1] - ny, y0, b[0] - nx, b[1] - ny, y1, railW * 0.5, -0.1, railH);
      }
    }
  }

  // Place clean predictable masonry piers strictly where vertical clearance justifies them
  const spanCount = totalLen < 14 ? 2 : Math.min(5, Math.max(2, Math.round(totalLen / 11.5)));
  for (let p = 0; p <= spanCount; p++) {
    const t = spanCount === 0 ? 0.5 : p / spanCount;
    const targetDist = t * totalLen;
    let segIdx = 0;
    while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < targetDist) segIdx++;
    const segLen = Math.max(1e-5, cumLen[segIdx + 1] - cumLen[segIdx]);
    const localT = (targetDist - cumLen[segIdx]) / segLen;
    const a = pointsMm[segIdx];
    const b = pointsMm[segIdx + 1];
    const px = a[0] + (b[0] - a[0]) * localT;
    const py = a[1] + (b[1] - a[1]) * localT;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);

    const segT0 = cumLen[segIdx] / totalLen;
    const segT1 = cumLen[segIdx + 1] / totalLen;
    const segY0 = deckAtFraction(segT0);
    const segY1 = deckAtFraction(segT1);
    const deckY = segY0 + (segY1 - segY0) * localT;
    const deckSlope = (segY1 - segY0) / segLen;

    const groundY = sampleSurfaceY(px, py);
    const clearance = deckY - groundY;
    const isEndAbutment = p === 0 || p === spanCount;
    if (isEndAbutment && clearance < 0.95) continue;
    if (!isEndAbutment && (clearance < 0.75 || (isPointOnLand(px, py) && clearance < 1.15))) continue;

    const pierThickAlong = isEndAbutment
      ? Math.max(0.65, Math.min(1.05, bridgeW * 0.22))
      : Math.max(0.52, Math.min(0.95, bridgeW * 0.16));
    const pierWidthAcross = bridgeW * (isEndAbutment ? 0.80 : 0.78);
    pushPillar(
      px,
      py,
      Math.max(0.0, groundY - 0.8),
      deckY - deckThick * 0.72,
      pierThickAlong,
      pierWidthAcross,
      angle,
      !isEndAbutment && totalLen >= 11,
      deckSlope
    );
  }

  if (positions.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Create a watertight per-vertex terrain-draped road ribbon along a 2D clipped segment.
 * Every vertex hugs the exact sloped terrain surface underneath — ZERO clipping or Z-fighting!
 */
export function createDrapedRoadSegmentGeometry(p0Mm, p1Mm, widthMm, sampleSurfaceY, sampleLandY, isBridge = false) {
  const dx = p1Mm[0] - p0Mm[0];
  const dy = p1Mm[1] - p0Mm[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.12) return null;

  const steps = Math.max(2, Math.min(32, Math.ceil(len / 1.45)));
  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular left normal in (xEast, yNorth)
  const nx = -uy * (widthMm / 2);
  const ny = ux * (widthMm / 2);

  // Small endcap extension so road joints knit seamlessly
  const cap = widthMm * 0.28;
  const sx0 = p0Mm[0] - ux * cap;
  const sy0 = p0Mm[1] - uy * cap;
  const sx1 = p1Mm[0] + ux * cap;
  const sy1 = p1Mm[1] + uy * cap;

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const sampleProfile = (t) => {
    const cx = sx0 + (sx1 - sx0) * t;
    const cy = sy0 + (sy1 - sy0) * t;
    const lx = cx + nx;
    const ly = cy + ny;
    const rx = cx - nx;
    const ry = cy - ny;

    if (isBridge) {
      const deckY = Math.max(sampleLandY(cx, cy), sampleSurfaceY(cx, cy) + 1.45) + 0.65;
      const botY = deckY - 0.85;
      return {
        tl: [lx, deckY, -ly],
        tr: [rx, deckY, -ry],
        bl: [lx, botY, -ly],
        br: [rx, botY, -ry],
      };
    }

    const yl = sampleLandY(lx, ly);
    const yr = sampleLandY(rx, ry);
    const yc = sampleLandY(cx, cy);
    const topDeck = Math.max(yl, yr, yc) + 0.28;
    const botDeck = Math.max(0.0, Math.min(topDeck - 0.24, Math.min(yl, yr, yc) - 0.55));
    return {
      tl: [lx, topDeck, -ly],
      tr: [rx, topDeck, -ry],
      bl: [lx, botDeck, -ly],
      br: [rx, botDeck, -ry],
    };
  };

  let prev = sampleProfile(0);
  // Start endcap (facing backward)
  pushTri(prev.bl, prev.br, prev.tr);
  pushTri(prev.bl, prev.tr, prev.tl);

  for (let i = 1; i <= steps; i++) {
    const curr = sampleProfile(i / steps);
    // Top road surface (strictly facing +Y!)
    pushTri(prev.tl, curr.tr, curr.tl);
    pushTri(prev.tl, prev.tr, curr.tr);
    // Bottom face (facing -Y)
    pushTri(prev.bl, curr.bl, curr.br);
    pushTri(prev.bl, curr.br, prev.br);
    // Left side wall (facing outward left)
    pushTri(prev.bl, prev.tl, curr.tl);
    pushTri(prev.bl, curr.tl, curr.bl);
    // Right side wall (facing outward right)
    pushTri(prev.br, curr.br, curr.tr);
    pushTri(prev.br, curr.tr, prev.tr);
    prev = curr;
  }

  // End cap (facing forward)
  pushTri(prev.bl, prev.tl, prev.tr);
  pushTri(prev.bl, prev.tr, prev.br);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Merge an array of BufferGeometries into a single BufferGeometry safely.
 */
export function mergeBufferGeometries(geometries) {
  let totalVerts = 0;
  const nonIndexed = [];

  for (const raw of geometries) {
    if (!raw) continue;
    const g = raw.index ? raw.toNonIndexed() : raw;
    const pos = g.getAttribute('position');
    if (!pos || pos.count === 0) continue;
    nonIndexed.push(g);
    totalVerts += pos.count;
  }

  if (totalVerts === 0) return null;

  const positions = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    positions.set(pos.array, offset);
    offset += pos.count * 3;
    if (g !== geometries[0]) g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.computeVertexNormals();
  return merged;
}

/**
 * Extruded closed prism BufferGeometry from a 2D polygon in map mm coordinates.
 */
export function createExtrudedPrismGeometry(outerMm, holesMm, bottomY, topY) {
  const height = topY - bottomY;
  const outerCleaned = cleanPolygonRing(outerMm, 0.03);
  if (outerCleaned.length < 3 || height <= 0.05) return null;

  let outer = outerCleaned;
  if (polygonSignedArea(outer) < 0) {
    outer = [...outer].reverse();
  }

  const shape = new THREE.Shape();
  shape.moveTo(outer[0][0], outer[0][1]);
  for (let i = 1; i < outer.length; i++) {
    shape.lineTo(outer[i][0], outer[i][1]);
  }
  shape.closePath();

  if (holesMm && holesMm.length > 0) {
    for (let hole of holesMm) {
      if (!hole || hole.length < 3) continue;
      if (polygonSignedArea(hole) > 0) {
        hole = [...hole].reverse();
      }
      const path = new THREE.Path();
      path.moveTo(hole[0][0], hole[0][1]);
      for (let i = 1; i < hole.length; i++) {
        path.lineTo(hole[i][0], hole[i][1]);
      }
      path.closePath();
      shape.holes.push(path);
    }
  }

  try {
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: false,
      curveSegments: 1,
      steps: 1,
    });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, bottomY, 0);
    return geom;
  } catch {
    return null;
  }
}
