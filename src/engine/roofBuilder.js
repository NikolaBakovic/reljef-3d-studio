import * as THREE from 'three';
import { createExtrudedPrismGeometry, mergeBufferGeometries, polygonSignedArea } from './geometryUtils.js';

/**
 * Compute polygon centroid, bounding radius, and principal axis angle (from longest edge).
 */
function analyzeFootprint(ring) {
  let sx = 0;
  let sy = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let longestLenSq = 0;
  let axisAngle = 0;

  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sx += a[0];
    sy += a[1];
    if (a[0] < minX) minX = a[0];
    if (a[0] > maxX) maxX = a[0];
    if (a[1] < minY) minY = a[1];
    if (a[1] > maxY) maxY = a[1];

    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lenSq = dx * dx + dy * dy;
    if (lenSq > longestLenSq) {
      longestLenSq = lenSq;
      axisAngle = Math.atan2(dy, dx);
    }
  }

  const cx = sx / ring.length;
  const cy = sy / ring.length;

  // Project onto OBB axes aligned to longest edge
  const cos = Math.cos(-axisAngle);
  const sin = Math.sin(-axisAngle);
  let uMin = Infinity;
  let uMax = -Infinity;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const [x, y] of ring) {
    const rx = (x - cx) * cos - (y - cy) * sin;
    const ry = (x - cx) * sin + (y - cy) * cos;
    if (rx < uMin) uMin = rx;
    if (rx > uMax) uMax = rx;
    if (ry < vMin) vMin = ry;
    if (ry > vMax) vMax = ry;
  }

  const obbLen = uMax - uMin;
  const obbWid = vMax - vMin;
  const area = Math.abs(polygonSignedArea(ring));
  const rectangularity = obbLen * obbWid > 1e-4 ? area / (obbLen * obbWid) : 0;

  return {
    cx,
    cy,
    width: maxX - minX,
    depth: maxY - minY,
    radiusX: (maxX - minX) / 2,
    radiusY: (maxY - minY) / 2,
    obbLen,
    obbWid,
    uMin,
    uMax,
    vMin,
    vMax,
    axisAngle,
    area,
    rectangularity,
  };
}

/**
 * Watertight triangular pyramid / cone roof over an arbitrary 2D polygon ring,
 * rising from `baseY` to apex `(cx, topY, -cy)`.
 */
function createPyramidalRoofGeometry(ring, baseY, topY) {
  if (!ring || ring.length < 3 || topY - baseY < 0.15) return null;
  let pts = ring;
  if (polygonSignedArea(pts) < 0) pts = [...pts].reverse();

  const { cx, cy } = analyzeFootprint(pts);
  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const apex = [cx, topY, -cy];
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % pts.length];
    const v0 = [p0[0], baseY, -p0[1]];
    const v1 = [p1[0], baseY, -p1[1]];
    // Side slope facing outward (CCW in XZ map -> v0, v1, apex faces outward!)
    pushTri(v0, v1, apex);
  }

  // Flat cap underneath so roof is independently watertight even if inspected alone
  const vec2s = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  const faces = THREE.ShapeUtils.triangulateShape(vec2s, []);
  for (const [ia, ib, ic] of faces) {
    const a = [pts[ia][0], baseY, -pts[ia][1]];
    const b = [pts[ib][0], baseY, -pts[ib][1]];
    const c = [pts[ic][0], baseY, -pts[ic][1]];
    pushTri(a, c, b);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Watertight tapered frustum / mansard / hipped cap built by shrinking the polygon
 * gently toward its centroid (works cleanly on convex and near-convex polygons).
 */
function createTaperedCapGeometry(ring, baseY, topY, shrinkFactor = 0.55) {
  if (!ring || ring.length < 3 || topY - baseY < 0.12) return null;
  let pts = ring;
  if (polygonSignedArea(pts) < 0) pts = [...pts].reverse();
  const { cx, cy } = analyzeFootprint(pts);

  const inner = pts.map(([x, y]) => [
    cx + (x - cx) * shrinkFactor,
    cy + (y - cy) * shrinkFactor,
  ]);

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  for (let i = 0; i < pts.length; i++) {
    const n = (i + 1) % pts.length;
    const b0 = [pts[i][0], baseY, -pts[i][1]];
    const b1 = [pts[n][0], baseY, -pts[n][1]];
    const t0 = [inner[i][0], topY, -inner[i][1]];
    const t1 = [inner[n][0], topY, -inner[n][1]];
    pushTri(b0, b1, t1);
    pushTri(b0, t1, t0);
  }

  // Top flat face
  const topVecs = inner.map((p) => new THREE.Vector2(p[0], p[1]));
  const topFaces = THREE.ShapeUtils.triangulateShape(topVecs, []);
  for (const [ia, ib, ic] of topFaces) {
    pushTri(
      [inner[ia][0], topY, -inner[ia][1]],
      [inner[ib][0], topY, -inner[ib][1]],
      [inner[ic][0], topY, -inner[ic][1]]
    );
  }

  // Bottom cap
  const botVecs = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  const botFaces = THREE.ShapeUtils.triangulateShape(botVecs, []);
  for (const [ia, ib, ic] of botFaces) {
    pushTri(
      [pts[ia][0], baseY, -pts[ia][1]],
      [pts[ic][0], baseY, -pts[ic][1]],
      [pts[ib][0], baseY, -pts[ib][1]]
    );
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Watertight OBB-aligned gabled or hipped roof for rectangular/near-rectangular buildings.
 */
function createGabledOrHippedRoofGeometry(ring, baseY, topY, mode = 'hipped') {
  const info = analyzeFootprint(ring);
  const h = topY - baseY;
  if (h < 0.15 || info.obbLen < 0.4 || info.obbWid < 0.4) return null;

  // If footprint is non-rectangular (e.g. L-shape / courtyard), fall back to clean tapered hip cap
  if (info.rectangularity < 0.72) {
    return createTaperedCapGeometry(ring, baseY, topY, 0.38);
  }

  const halfL = info.obbLen / 2;
  const halfW = info.obbWid / 2;
  const ridgeHalfL = mode === 'gabled' ? halfL : Math.max(0.05, halfL - halfW * 0.65);

  const cos = Math.cos(info.axisAngle);
  const sin = Math.sin(info.axisAngle);
  const toWorld = (u, v, y) => {
    const x = info.cx + u * cos - v * sin;
    const yNorth = info.cy + u * sin + v * cos;
    return [x, y, -yNorth];
  };

  // Base corners in OBB local space (CCW)
  const bSW = toWorld(info.uMin, info.vMin, baseY);
  const bSE = toWorld(info.uMax, info.vMin, baseY);
  const bNE = toWorld(info.uMax, info.vMax, baseY);
  const bNW = toWorld(info.uMin, info.vMax, baseY);

  const midU = (info.uMin + info.uMax) / 2;
  const midV = (info.vMin + info.vMax) / 2;
  const rW = toWorld(midU - ridgeHalfL, midV, topY);
  const rE = toWorld(midU + ridgeHalfL, midV, topY);

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  // South slope
  pushTri(bSW, bSE, rE);
  pushTri(bSW, rE, rW);
  // North slope
  pushTri(bNE, bNW, rW);
  pushTri(bNE, rW, rE);
  // East end (gable triangle or hip slope)
  pushTri(bSE, bNE, rE);
  // West end
  pushTri(bNW, bSW, rW);
  // Flat bottom closure
  pushTri(bSW, bNW, bNE);
  pushTri(bSW, bNE, bSE);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Watertight directional skillion (sloped) solid prism — essential for OSM Simple 3D Buildings
 * (handles sloped roofs AND slanted tower struts like Eiffel Tower `roof:shape=skillion`!).
 */
function createSkillionPrismGeometry(ring, bottomY, eaveY, topY, directionDeg) {
  if (!ring || ring.length < 3) return null;
  let pts = ring;
  if (polygonSignedArea(pts) < 0) pts = [...pts].reverse();

  // OSM `roof:direction` is compass bearing (0 = North, 90 = East) pointing DOWNHILL from high to low
  const dirRad = ((directionDeg ?? 0) * Math.PI) / 180;
  // Unit vector pointing downhill in (xEast, yNorth):
  const dx = Math.sin(dirRad);
  const dy = Math.cos(dirRad);

  let minProj = Infinity;
  let maxProj = -Infinity;
  const projs = pts.map(([x, y]) => {
    const p = x * dx + y * dy;
    if (p < minProj) minProj = p;
    if (p > maxProj) maxProj = p;
    return p;
  });

  const span = Math.max(maxProj - minProj, 1e-4);
  const topHeights = projs.map((p) => {
    // Low side is at maxProj (downhill), high side is at minProj (uphill)
    const t = (maxProj - p) / span;
    return eaveY + t * (topY - eaveY);
  });

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  // Side walls
  for (let i = 0; i < pts.length; i++) {
    const n = (i + 1) % pts.length;
    const b0 = [pts[i][0], bottomY, -pts[i][1]];
    const b1 = [pts[n][0], bottomY, -pts[n][1]];
    const t0 = [pts[i][0], topHeights[i], -pts[i][1]];
    const t1 = [pts[n][0], topHeights[n], -pts[n][1]];
    pushTri(b0, b1, t1);
    pushTri(b0, t1, t0);
  }

  // Triangulate top & bottom faces
  const vec2s = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  const faces = THREE.ShapeUtils.triangulateShape(vec2s, []);
  for (const [ia, ib, ic] of faces) {
    // Top sloped face (facing +Y)
    pushTri(
      [pts[ia][0], topHeights[ia], -pts[ia][1]],
      [pts[ib][0], topHeights[ib], -pts[ib][1]],
      [pts[ic][0], topHeights[ic], -pts[ic][1]]
    );
    // Bottom flat face (facing -Y)
    pushTri(
      [pts[ia][0], bottomY, -pts[ia][1]],
      [pts[ic][0], bottomY, -pts[ic][1]],
      [pts[ib][0], bottomY, -pts[ib][1]]
    );
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Watertight sculpted hemispherical or onion dome fitted over a polygon footprint.
 */
function createDomeGeometry(ring, baseY, topY, isOnion = false, addCross = false) {
  const info = analyzeFootprint(ring);
  const domeH = topY - baseY;
  const rx = Math.max(0.45, Math.min(info.radiusX, info.radiusY) * 0.96);
  const rz = Math.max(0.45, Math.min(info.radiusX, info.radiusY) * 0.96);
  if (domeH < 0.25) return null;

  const parts = [];
  if (isOnion) {
    // Onion cupola profile via LatheGeometry
    const profile = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(rx * 0.88, 0),
      new THREE.Vector2(rx * 1.05, domeH * 0.28),
      new THREE.Vector2(rx * 0.78, domeH * 0.6),
      new THREE.Vector2(rx * 0.26, domeH * 0.85),
      new THREE.Vector2(0.01, domeH),
    ];
    const lathe = new THREE.LatheGeometry(profile, 20);
    lathe.translate(info.cx, baseY, -info.cy);
    parts.push(lathe);
  } else {
    const sphere = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    sphere.scale(rx, domeH, rz);
    sphere.translate(info.cx, baseY, -info.cy);
    parts.push(sphere);

    // Solid bottom disk closure
    const baseCap = new THREE.CylinderGeometry(rx * 0.98, rx * 0.98, Math.min(0.6, domeH * 0.2), 20);
    baseCap.translate(info.cx, baseY + Math.min(0.3, domeH * 0.1), -info.cy);
    parts.push(baseCap);
  }

  if (addCross && rx > 1.1) {
    const crossH = Math.max(1.2, domeH * 0.38);
    const t = Math.max(0.28, rx * 0.11);
    const stem = new THREE.BoxGeometry(t, crossH, t);
    stem.translate(info.cx, topY + crossH * 0.42, -info.cy);
    const arm = new THREE.BoxGeometry(crossH * 0.62, t, t);
    arm.translate(info.cx, topY + crossH * 0.62, -info.cy);
    parts.push(stem, arm);
  }

  return mergeBufferGeometries(parts);
}

/**
 * Shared single-source-of-truth roof shape + eave height resolver used by both
 * roof geometry generation and facade detail placement so parapets/windows never overshoot domes or pitched roofs.
 */
export function resolveEffectiveRoofAndEave({
  outerMm,
  holesMm,
  bottomY,
  eaveY,
  topY,
  roofShape,
  kind = 'yes',
  denomination = '',
  isPart = false,
  enhanceRoofs = true,
}) {
  const totalH = topY - bottomY;
  const info = analyzeFootprint(outerMm);
  const k = String(kind || '').toLowerCase();
  const isReligious =
    k === 'cathedral' ||
    k === 'church' ||
    k === 'chapel' ||
    k === 'mosque' ||
    k === 'synagogue' ||
    k === 'temple';

  let shape = roofShape || null;
  let actualEaveY = eaveY;

  if (!shape && enhanceRoofs && !isPart) {
    if (isReligious && totalH > 2.2) {
      shape = String(denomination || '').toLowerCase().includes('orthodox') ? 'dome' : 'hipped';
    } else if (
      (k === 'house' ||
        k === 'detached' ||
        k === 'semidetached_house' ||
        k === 'terrace' ||
        k === 'residential' ||
        k === 'yes') &&
      info.area > 1.4 &&
      info.area < 24 &&
      totalH > 1.2 &&
      totalH < 5.2 &&
      info.rectangularity > 0.78 &&
      (!holesMm || holesMm.length === 0)
    ) {
      const hash = Math.abs(Math.sin(info.cx * 12.9898 + info.cy * 78.233));
      shape = hash > 0.48 ? 'gabled' : 'hipped';
    }
  }

  const defaultRoofFrac =
    shape === 'dome' || shape === 'onion'
      ? 0.34
      : shape === 'pyramidal' || shape === 'cone'
        ? 0.32
        : shape === 'gabled' || shape === 'hipped' || shape === 'half-hipped' || shape === 'mansard' || shape === 'gambrel'
          ? 0.24
          : 0;

  if (actualEaveY >= topY - 0.1 && defaultRoofFrac > 0) {
    const maxNaturalRoof = Math.min(totalH * defaultRoofFrac, Math.min(info.obbWid, info.obbLen) * 0.58);
    actualEaveY = Math.max(bottomY + 0.3, topY - Math.max(0.35, maxNaturalRoof));
  }

  const hasFlatRoof = !shape || shape === 'flat' || shape === 'parapet';
  return { shape, actualEaveY, hasFlatRoof, isReligious, info };
}

/**
 * Main Simple 3D Building (S3DB) builder:
 * Generates watertight wall prism + shaped roof (or parapet/smart European roof)
 * with proper `minHeight` support.
 */
export function buildDetailedBuildingGeometry({
  outerMm,
  holesMm,
  bottomY,
  eaveY,
  topY,
  roofShape,
  roofDirection,
  kind,
  denomination,
  isPart,
  enhanceRoofs = true,
}) {
  const totalH = topY - bottomY;
  if (totalH < 0.2 || !outerMm || outerMm.length < 3) return null;

  const { shape, actualEaveY, isReligious, info } = resolveEffectiveRoofAndEave({
    outerMm,
    holesMm,
    bottomY,
    eaveY,
    topY,
    roofShape,
    kind,
    denomination,
    isPart,
    enhanceRoofs,
  });

  // Skillion (directional slope) — e.g. sloped roofs & Eiffel Tower sloped struts
  if (shape === 'skillion') {
    const lowTop = Math.max(bottomY + 0.15, Math.min(actualEaveY, topY - 0.15));
    return createSkillionPrismGeometry(outerMm, bottomY, lowTop, topY, roofDirection);
  }

  const parts = [];

  // 1) Base walls from bottomY to actualEaveY (or topY for flat/parapet)
  const wallTopY = shape && shape !== 'flat' && shape !== 'parapet' ? actualEaveY : topY;
  if (wallTopY - bottomY > 0.1) {
    const wallGeom = createExtrudedPrismGeometry(outerMm, holesMm, bottomY, wallTopY);
    if (wallGeom) parts.push(wallGeom);
  }

  // 2) Roof geometry seated slightly into the walls (0.12mm overlap) for 100% solid 3D print union
  const seatY = Math.max(bottomY + 0.1, wallTopY - 0.12);

  if (shape === 'dome' || shape === 'onion') {
    const dome = createDomeGeometry(outerMm, seatY, topY, shape === 'onion', isReligious);
    if (dome) parts.push(dome);
  } else if (shape === 'pyramidal' || shape === 'cone') {
    const pyr = createPyramidalRoofGeometry(outerMm, seatY, topY);
    if (pyr) parts.push(pyr);
  } else if (shape === 'gabled') {
    const gable = createGabledOrHippedRoofGeometry(outerMm, seatY, topY, 'gabled');
    if (gable) parts.push(gable);
  } else if (shape === 'hipped' || shape === 'half-hipped' || shape === 'gambrel') {
    const hip = createGabledOrHippedRoofGeometry(outerMm, seatY, topY, 'hipped');
    if (hip) parts.push(hip);
  } else if (shape === 'mansard') {
    const mansard = createTaperedCapGeometry(outerMm, seatY, topY, 0.72);
    if (mansard) parts.push(mansard);
  } else if (shape === 'parapet' && info.area > 30) {
    // Subtle architectural rooftop mechanical/penthouse step for large flat buildings
    const stepH = Math.min(0.65, totalH * 0.12);
    const step = createTaperedCapGeometry(outerMm, Math.max(bottomY + 0.1, topY - 0.1), topY + stepH, 0.62);
    if (step) parts.push(step);
  }

  if (parts.length === 0) {
    return createExtrudedPrismGeometry(outerMm, holesMm, bottomY, topY);
  }
  return parts.length === 1 ? parts[0] : mergeBufferGeometries(parts);
}
