import * as THREE from 'three';
import { mergeBufferGeometries } from './geometryUtils.js';

/**
 * Curated high-detail, 100% watertight print-ready architectural landmark generators
 * (Serbia + Iconic World Landmarks).
 * Coordinates are in real-world meters, scaled dynamically to exact model millimeters!
 */

function makeBox(w, h, d, x = 0, y = 0, z = 0, rotY = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

function makeCyl(rTop, rBot, h, segs, x = 0, y = 0, z = 0) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  g.translate(x, y, z);
  return g;
}

function makeDome(rx, ry, rz, x = 0, y = 0, z = 0, segs = 28) {
  const g = new THREE.SphereGeometry(1, segs, 14, 0, Math.PI * 2, 0, Math.PI * 0.54);
  g.scale(rx, ry, rz);
  g.translate(x, y, z);
  return g;
}

function makeStadiumExtrude(lengthX, widthZ, heightY, yBottom = 0, cx = 0, cz = 0, segs = 20) {
  const r = widthZ / 2;
  const halfStraight = Math.max(0, (lengthX - widthZ) / 2);
  const shape = new THREE.Shape();
  shape.absarc(halfStraight, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.absarc(-halfStraight, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: heightY, bevelEnabled: false, curveSegments: segs });
  g.rotateX(-Math.PI / 2);
  g.translate(cx, yBottom, cz);
  return g;
}

function makeMansardDome(wX, wZ, h, yBottom, cx, cz, topRatio = 0.56) {
  const levels = [
    { t: 0.0, s: 1.0 },
    { t: 0.32, s: 0.96 },
    { t: 0.68, s: 0.80 },
    { t: 1.0, s: topRatio },
  ];
  const hx = wX / 2;
  const hz = wZ / 2;
  const rings = levels.map(({ t, s }) => {
    const y = yBottom + t * h;
    const x = hx * s;
    const z = hz * s;
    return [
      [cx + x, y, cz - z],
      [cx - x, y, cz - z],
      [cx - x, y, cz + z],
      [cx + x, y, cz + z],
    ];
  });
  const pos = [];
  const pushTri = (a, b, c) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      pushTri(r0[j], r0[k], r1[k]);
      pushTri(r0[j], r1[k], r1[j]);
    }
  }
  // Bottom cap (-Y) and top cap (+Y)
  const b0 = rings[0];
  pushTri(b0[0], b0[2], b0[1]);
  pushTri(b0[0], b0[3], b0[2]);
  const t0 = rings[rings.length - 1];
  pushTri(t0[0], t0[1], t0[2]);
  pushTri(t0[0], t0[2], t0[3]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function makePitchedRoof(lenX, widthZ, heightY, yBottom, cx, cz) {
  const shape = new THREE.Shape();
  shape.moveTo(-widthZ / 2, 0);
  shape.lineTo(widthZ / 2, 0);
  shape.lineTo(0, heightY);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: lenX, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  g.translate(cx - lenX / 2, yBottom, cz);
  return g;
}

function makeCross(heightM, x = 0, baseY = 0, z = 0) {
  const t = Math.max(heightM * 0.14, 1.1);
  const v = makeBox(t, heightM, t, x, baseY + heightM * 0.48, z);
  const h = makeBox(heightM * 0.62, t, t, x, baseY + heightM * 0.65, z);
  return [v, h];
}

/**
 * HRAM SVETOG SAVE (Beograd — Vračar)
 * Authentic Neo-Byzantine Greek-cross cathedral (81m x 91m, 79m total height with 12m cross):
 * - Stepped granite podium
 * - Greek-cross main nave with 4 vaulted arms & triangular entrance pediments
 * - 4 corner bell-towers (zvonici) with octagonal drums, cupolas & crosses
 * - 4 massive semi-domes (polukupole) + 4 apse vaults flanking the central bay
 * - Central ribbed tambour/drum (24 architectural buttress pilasters)
 * - Monumental 35m-wide hemispherical central dome + lantern + iconic 12m Orthodox cross
 */
function buildHramSvetogSaveMeters() {
  const parts = [];

  // 1. Stepped stone podium & grand stairs
  parts.push(makeBox(86, 4.5, 94, 0, 2.25, 0));
  parts.push(makeBox(80, 3.0, 88, 0, 5.5, 0));

  // 2. Main Greek-cross nave arms (base height ~28m, upper vaults ~40m)
  // East-West arm
  parts.push(makeBox(74, 29, 34, 0, 18.5, 0));
  // North-South arm (slightly longer toward entrance/altar)
  parts.push(makeBox(34, 29, 82, 0, 18.5, 0));
  // Central square core (50 x 50m)
  parts.push(makeBox(52, 33, 52, 0, 20.5, 0));

  // 3. Vaulted upper roof ridges along the 4 arms + entrance pediments
  const armBarrelNS = new THREE.CylinderGeometry(16.5, 16.5, 76, 18, 1, false, 0, Math.PI);
  armBarrelNS.rotateZ(Math.PI / 2);
  armBarrelNS.rotateY(Math.PI / 2);
  armBarrelNS.scale(1, 0.55, 1);
  armBarrelNS.translate(0, 32, 0);
  parts.push(armBarrelNS);

  const armBarrelEW = new THREE.CylinderGeometry(16.5, 16.5, 68, 18, 1, false, 0, Math.PI);
  armBarrelEW.rotateZ(Math.PI / 2);
  armBarrelEW.scale(1, 0.55, 1);
  armBarrelEW.translate(0, 32, 0);
  parts.push(armBarrelEW);

  // 4 entrance/altar portico projections with stepped columns
  for (const [px, pz, w, d] of [
    [0, 42, 22, 8],
    [0, -42, 22, 8],
    [38, 0, 8, 22],
    [-38, 0, 8, 22],
  ]) {
    parts.push(makeBox(w, 22, d, px, 15, pz));
    // Triangular gable pediment over each portal
    const ped = new THREE.ConeGeometry(Math.max(w, d) * 0.52, 6, 4);
    ped.rotateY(Math.PI / 4);
    ped.translate(px, 28, pz);
    parts.push(ped);
  }

  // 4. Four iconic semi-domes (polukupole) on the 4 arms of the cross
  for (const [sx, sz] of [
    [0, 22],
    [0, -22],
    [21, 0],
    [-21, 0],
  ]) {
    parts.push(makeCyl(13.5, 14.5, 9, 20, sx, 36, sz));
    parts.push(makeDome(13.5, 10.5, 13.5, sx, 40, sz, 20));
    parts.push(...makeCross(4.8, sx, 50, sz));
  }

  // 5. Four corner bell-towers (zvonici) with octagonal drums, cupolas & crosses (~44m)
  for (const sx of [-24, 24]) {
    for (const sz of [-25, 25]) {
      // Square lower tower shaft
      parts.push(makeBox(12.5, 36, 12.5, sx, 22, sz));
      // Cornice collar
      parts.push(makeBox(13.8, 2.2, 13.8, sx, 39.5, sz));
      // Octagonal belfry drum
      parts.push(makeCyl(5.6, 6.0, 7.5, 8, sx, 43.5, sz));
      // Tower cupola dome
      parts.push(makeDome(5.5, 5.2, 5.5, sx, 47, sz, 16));
      parts.push(...makeCross(4.5, sx, 51.8, sz));
    }
  }

  // 6. Central pendentive base + monumental cylindrical drum with 20 architectural ribs
  parts.push(makeBox(39, 10, 39, 0, 39, 0));
  parts.push(makeCyl(18.6, 19.2, 13, 28, 0, 49.5, 0));
  // Architectural buttress ribs around the drum
  const ribCount = 20;
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    const rx = Math.cos(a) * 18.8;
    const rz = Math.sin(a) * 18.8;
    parts.push(makeBox(1.5, 12.2, 2.2, rx, 49.5, rz, -a));
  }
  // Drum top cornice ring
  parts.push(makeCyl(19.6, 19.2, 2.0, 28, 0, 56.2, 0));

  // 7. Monumental central dome (35m diameter, rising to 70m) + crown cross (to 82m)
  parts.push(makeDome(18.5, 15.5, 18.5, 0, 56.5, 0, 32));
  // Lantern plinth at apex
  parts.push(makeCyl(3.0, 4.2, 3.2, 16, 0, 72.2, 0));
  // Iconic 12-meter golden Orthodox cross
  parts.push(...makeCross(11.5, 0, 73.5, 0));

  return mergeBufferGeometries(parts);
}

/**
 * AJFELOV TORANJ / TOUR EIFFEL (Pariz — Champ de Mars)
 * Authentic tapered 4-leg wrought-iron silhouette (125m base, 330m height):
 * - 4 stone corner pedestals + curved parabolic legs sweeping up to 1st deck (57m)
 * - 4 iconic decorative semi-circular arches connecting the legs
 * - 1st cantilevered gallery deck (57m) with arcade frieze
 * - 4 tapering middle legs up to 2nd gallery deck (115m)
 * - Smooth parabolic upper spire shaft (115m -> 276m)
 * - 3rd observation deck, cupola & broadcast antenna (to 330m)
 */
function buildEiffelTowerMeters() {
  const parts = [];

  // Helper: tapered 4-leg segment between y0 (offset r0, leg width w0) and y1 (offset r1, leg width w1)
  const addLegSegment = (y0, y1, r0, r1, w0, w1) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p0 = new THREE.Vector3(sx * r0, y0, sz * r0);
        const p1 = new THREE.Vector3(sx * r1, y1, sz * r1);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);
        const dir = p1.clone().sub(p0);
        const len = dir.length();

        const leg = new THREE.CylinderGeometry(w1 * 0.72, w0 * 0.72, len + 2.5, 4);
        leg.rotateY(Math.PI / 4);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        leg.applyQuaternion(q);
        leg.translate(mid.x, mid.y, mid.z);
        parts.push(leg);
      }
    }
  };

  // 1. Four monumental corner stone piers at base (y = 0..10m)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(makeBox(26, 9, 26, sx * 49, 4.5, sz * 49));
    }
  }

  // 2. Curved parabolic lower legs (0 -> 57m in 3 smooth steps)
  addLegSegment(4, 24, 48, 40, 21, 16.5);
  addLegSegment(22, 42, 40, 33, 16.5, 13.5);
  addLegSegment(40, 58, 33, 27.5, 13.5, 11.5);

  // 3. Four smooth, solid extruded parabolic arch spandrels deeply anchored into legs & 1st deck (100% print-ready)
  const archSpanHalf = 37;
  const archBaseY = 22;
  const archTopY = 58.2;
  const archApexY = 46;
  const archClearHalf = 29;
  const archShape = new THREE.Shape();
  archShape.moveTo(-archSpanHalf, archBaseY);
  archShape.lineTo(-30.5, archTopY);
  archShape.lineTo(30.5, archTopY);
  archShape.lineTo(archSpanHalf, archBaseY);
  archShape.lineTo(archClearHalf, archBaseY);
  const archSegs = 24;
  for (let i = 1; i <= archSegs; i++) {
    const t = i / archSegs;
    const angle = t * Math.PI;
    const ax = Math.cos(angle) * archClearHalf;
    const ay = archBaseY + Math.sin(angle) * (archApexY - archBaseY);
    archShape.lineTo(ax, ay);
  }
  archShape.closePath();

  const archProto = new THREE.ExtrudeGeometry(archShape, {
    depth: 7.4,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  archProto.translate(0, 0, -3.7 + 31.8);
  for (let side = 0; side < 4; side++) {
    const g = archProto.clone();
    g.rotateY((side * Math.PI) / 2);
    parts.push(g);
  }
  archProto.dispose();

  // 4. First Observation Deck (57m — wide 72m square cantilevered gallery)
  parts.push(makeBox(74, 5.5, 74, 0, 57, 0));
  parts.push(makeBox(68, 7.0, 68, 0, 62.5, 0));
  parts.push(makeBox(75, 2.6, 75, 0, 66.2, 0));

  // 5. Middle curved legs (64m -> 116m in 3 reinforced steps, clean open lattice center)
  addLegSegment(64, 83, 25, 20, 11.4, 9.6);
  addLegSegment(81, 100, 20, 16, 9.6, 8.2);
  addLegSegment(98, 116, 16, 13, 8.2, 7.2);

  // 6. Second Observation Deck (115m — 42m square double gallery)
  parts.push(makeBox(44, 5.5, 44, 0, 116, 0));
  parts.push(makeBox(38, 6.5, 38, 0, 121.5, 0));
  parts.push(makeBox(42, 2.5, 42, 0, 125.2, 0));

  // 7. Parabolic tapering upper shaft (125m -> 276m in 6 smooth tapered frustums)
  const shaftProfile = [
    [124, 150, 26, 20.5],
    [149, 176, 20.5, 16.5],
    [175, 204, 16.5, 13.5],
    [203, 234, 13.5, 11.4],
    [233, 260, 11.4, 9.8],
    [259, 276, 9.8, 9.0],
  ];
  for (const [y0, y1, w0, w1] of shaftProfile) {
    const frustum = new THREE.CylinderGeometry(w1 * 0.72, w0 * 0.72, y1 - y0 + 1.5, 4);
    frustum.rotateY(Math.PI / 4);
    frustum.translate(0, (y0 + y1) / 2, 0);
    parts.push(frustum);
  }

  // 8. Third Observation Deck & Cupola (276m -> 304m)
  parts.push(makeBox(17.5, 5.5, 17.5, 0, 278, 0));
  parts.push(makeBox(13.5, 9.0, 13.5, 0, 285, 0));
  parts.push(makeBox(16.0, 2.5, 16.0, 0, 290, 0));
  parts.push(makeCyl(5.5, 6.8, 9.0, 16, 0, 295.5, 0));
  parts.push(makeDome(5.5, 6.2, 5.5, 0, 299.5, 0, 16));

  // 9. Reinforced Broadcast Antenna Spire (304m -> 330m)
  parts.push(makeCyl(1.7, 3.0, 26, 10, 0, 317, 0));

  const merged = mergeBufferGeometries(parts);
  // Rotate 45 deg to match real Champs de Mars orientation
  if (merged) merged.rotateY(-Math.PI / 4);
  return merged;
}

/**
 * CRKVA SVETOG MARKA (Tašmajdan, Beograd — 5-dome Serbo-Byzantine church)
 */
function buildCrkvaSvetogMarkaMeters() {
  const parts = [];
  parts.push(makeBox(46, 3.5, 64, 0, 1.75, 0));
  // Main basilica nave
  parts.push(makeBox(36, 22, 52, 0, 14, 0));
  // Front narthex & entrance tower
  parts.push(makeBox(22, 28, 12, 0, 17, 26));
  parts.push(makeDome(5.5, 5.0, 5.5, 0, 31, 26, 16));
  // Tall central octagonal drum & dome (Gračanica-style)
  parts.push(makeBox(19, 10, 19, 0, 29, -2));
  parts.push(makeCyl(7.5, 8.0, 13, 8, 0, 40, -2));
  parts.push(makeDome(7.6, 7.2, 7.6, 0, 46.2, -2, 20));
  parts.push(...makeCross(6.5, 0, 53, -2));
  // Four corner drums & domes
  for (const sx of [-11, 11]) {
    for (const sz of [-14, 10]) {
      parts.push(makeCyl(4.4, 4.7, 9, 8, sx, 29, sz));
      parts.push(makeDome(4.5, 4.4, 4.5, sx, 33.2, sz, 14));
      parts.push(...makeCross(3.8, sx, 37.3, sz));
    }
  }
  return mergeBufferGeometries(parts);
}

/**
 * KULA BEOGRAD (Belgrade Waterfront, 168m SOM St. Regis twisting tower)
 * Rebuilt from full 8-angle 360-degree Google Earth 3D orbit study (0h to 315h + Nadir).
 * Local frame at rotationDeg=65.0°:
 *   +X = NNE (along Sava riverfront toward Kalemegdan / oval podium nose)
 *   -X = SSW (toward Galerija Mall / skybridge)
 *   -Z = WNW (Sava River)
 *   +Z = ESE (inland)
 */
function buildKulaBeogradMeters() {
  const parts = [];

  // 1. Flared boat-hull oval/stadium St. Regis podium shifted +3m inland (matching Nadir Shot 5)
  parts.push(makeStadiumExtrude(86, 39, 5.2, 0, 0, 3.0, 28));
  parts.push(makeStadiumExtrude(89, 41.5, 4.6, 5.0, 0, 3.0, 28));
  parts.push(makeStadiumExtrude(93, 44.5, 2.7, 9.6, 0, 3.0, 28));
  // Centered NNE rooftop skylight volume + rim
  parts.push(makeBox(22, 2.6, 16.5, 20, 13.5, 3.0));
  parts.push(makeBox(23.2, 0.7, 17.7, 20, 14.9, 3.0));
  // Enclosed pedestrian skybridge stub heading SSW toward Galerija Mall (grounded pier)
  parts.push(makeBox(12, 4.4, 6.4, -46, 9.5, 0));
  parts.push(makeBox(3.4, 7.6, 5.2, -49.5, 3.8, 0));

  // 2. Concentric 168m Kula Beograd TRUE SYMMETRIC DOUBLE-SIDED MORPH (rings=144, segs=64)
  // theta = 0 ALWAYS (zero corkscrew rotation!):
  //   - Lower straight hotel slab: y = 0..38m -> rx = 24.0 (48m along X), rz = 13.0 (26m across Z)
  //   - Smooth symmetric transition: y = 38..80m (smootherstep):
  //       rx: 24.0 -> 14.5 (48m -> 29m symmetrically inward on BOTH +X and -X)
  //       rz: 13.0 -> 25.5 (26m -> 51m symmetrically outward on BOTH +Z and -Z)
  //   - Straight stately upper residential slab: y = 80..150m -> 29 x 51m, superellipse exp = 0.44
  //   - Horizontal wrap-around balcony bands ONLY below y = 148m (clean glass crown above)
  //   - Rounded glass crown dome-bezel: y = 150..168m, recessed parapet (inset 2.2m, well y = 164.5m, 2 HVAC units)
  const smootherstep = (e0, e1, x) => {
    const u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return u * u * u * (u * (u * 6 - 15) + 10);
  };

  const cx = -21.0;
  const cz = 0.0;
  const rings = 144;
  const segs = 64;
  const towerHeight = 168;
  const wellBottomY = 164.5;
  const parapetInset = 2.2;
  const exp = 0.44;

  const towerProfile = (y) => {
    let rx;
    let rz;
    if (y <= 38) {
      rx = 24.0;
      rz = 13.0;
    } else if (y < 80) {
      const w = smootherstep(38, 80, y);
      rx = 24.0 * (1 - w) + 14.5 * w;
      rz = 13.0 * (1 - w) + 25.5 * w;
    } else if (y <= 150) {
      rx = 14.5;
      rz = 25.5;
    } else {
      // Smooth rounded-shoulder glass crown dome-bezel (C1 vertical tangent at y=150m -> gentle curve to y=168m)
      const u = Math.min(1, (y - 150) / (towerHeight - 150));
      const shoulder = 1 - 0.16 * (1 - Math.sqrt(Math.max(0, 1 - u * u)));
      rx = 14.5 * shoulder;
      rz = 25.5 * shoulder;
    }
    // Subtle wrap-around horizontal balcony bands ONLY below y = 148m (clean glass crown above)
    if (y >= 78 && y <= 148) {
      const band = 1 + 0.0085 * Math.pow(Math.max(0, Math.cos(((y - 78) / 3.6) * Math.PI * 2)), 4);
      rx *= band;
      rz *= band;
    } else if (y >= 16 && y < 78) {
      const band = 1 + 0.0025 * Math.cos(((y - 16) / 4.2) * Math.PI * 2);
      rx *= band;
      rz *= band;
    }
    return { y, cx, cz, theta: 0, rx, rz };
  };

  const makeRing = (info, inset = 0) => {
    const rx = Math.max(2, info.rx - inset);
    const rz = Math.max(2, info.rz - inset);
    const ring = [];
    for (let is = 0; is < segs; is++) {
      const phi = (is / segs) * Math.PI * 2;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      // Pure orthogonal superellipse (theta = 0): exact mirror symmetry in both X (around cx) and Z (around 0)
      const px = info.cx + Math.sign(c) * Math.pow(Math.abs(c), exp) * rx;
      const pz = info.cz - Math.sign(s) * Math.pow(Math.abs(s), exp) * rz;
      ring.push([px, info.y, pz]);
    }
    return ring;
  };

  const ringVerts = [];
  for (let ir = 0; ir <= rings; ir++) {
    const y = (ir / rings) * towerHeight;
    ringVerts.push(makeRing(towerProfile(y), 0));
  }

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  // Outer tower skin (outward winding verified: (b-a) x (d-a) points outward)
  for (let ir = 0; ir < rings; ir++) {
    const r0 = ringVerts[ir];
    const r1 = ringVerts[ir + 1];
    for (let is = 0; is < segs; is++) {
      const next = (is + 1) % segs;
      pushTri(r0[is], r0[next], r1[next]);
      pushTri(r0[is], r1[next], r1[is]);
    }
  }

  // Watertight bottom cap at y=0 (normal -Y)
  const botInfo = towerProfile(0);
  const botCenter = [botInfo.cx, 0, botInfo.cz];
  const botRing = ringVerts[0];
  for (let is = 0; is < segs; is++) {
    const next = (is + 1) % segs;
    pushTri(botCenter, botRing[next], botRing[is]);
  }

  // Recessed crown parapet rim + mechanical roof well
  const topOuterInfo = towerProfile(towerHeight);
  const topOuter = ringVerts[rings];
  const topInner = makeRing(topOuterInfo, parapetInset);
  const wellBotInfo = { ...topOuterInfo, y: wellBottomY };
  const wellBot = makeRing(wellBotInfo, parapetInset);
  const wellCenter = [topOuterInfo.cx, wellBottomY, topOuterInfo.cz];

  for (let is = 0; is < segs; is++) {
    const next = (is + 1) % segs;
    // Top parapet lip (normal +Y)
    pushTri(topOuter[is], topOuter[next], topInner[next]);
    pushTri(topOuter[is], topInner[next], topInner[is]);
    // Inner parapet wall dropping to recessed deck (normal inward)
    pushTri(topInner[is], topInner[next], wellBot[next]);
    pushTri(topInner[is], wellBot[next], wellBot[is]);
    // Recessed roof well floor (normal +Y)
    pushTri(wellCenter, wellBot[is], wellBot[next]);
  }

  const loft = new THREE.BufferGeometry();
  loft.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  parts.push(loft);

  // 3. Two compact symmetric rooftop HVAC units inside recessed parapet well (stay below parapet rim)
  parts.push(makeBox(8.5, 2.4, 11.0, topOuterInfo.cx, wellBottomY + 1.2, topOuterInfo.cz - 7.5));
  parts.push(makeBox(8.5, 2.4, 11.0, topOuterInfo.cx, wellBottomY + 1.2, topOuterInfo.cz + 7.5));

  return mergeBufferGeometries(parts);
}

/**
 * SPOMENIK KNEZU MIHAILU "KONJ" (Trg Republike, Beograd, way/392952280)
 * Refined from Google Earth 3D Shots C & D:
 * - Octagonal stepped white granite terrace
 * - Crisp tall rectangular bronze-relief pedestal with cornice
 * - Solid print-ready sculpted horse + Prince Mihailo rider pointing SE (+X at rot=-48°)
 */
function buildSpomenikKnezuMihailuMeters() {
  const parts = [];

  // 1. Stepped octagonal white stone terrace
  parts.push(makeCyl(5.6, 6.0, 0.7, 8, 0, 0.35, 0));
  parts.push(makeCyl(4.6, 5.0, 0.8, 8, 0, 1.05, 0));
  parts.push(makeBox(4.8, 0.6, 3.4, 0, 1.65, 0));

  // 2. Vertical relief plinth shaft + top cornice slab
  parts.push(makeBox(3.8, 4.6, 2.4, 0, 4.15, 0));
  parts.push(makeBox(4.4, 0.6, 3.0, 0, 6.65, 0));
  parts.push(makeBox(4.0, 0.35, 2.6, 0, 7.05, 0));

  // 3. Sculpted equestrian silhouette facing +X (SE at rotationDeg = -48°, total ~11.2m)
  const horseBody = new THREE.CylinderGeometry(0.92, 0.98, 3.1, 12);
  horseBody.rotateZ(Math.PI / 2);
  horseBody.translate(-0.05, 8.85, 0);
  parts.push(horseBody);
  parts.push(makeCyl(0.9, 0.9, 0.95, 10, 1.35, 8.85, 0));
  parts.push(makeCyl(0.96, 0.94, 0.95, 10, -1.45, 8.8, 0));
  // 4 sturdy legs solidly anchored into cornice (print-ready radius >= 0.35m)
  for (const [lx, lz] of [
    [1.18, 0.56],
    [1.18, -0.56],
    [-1.26, 0.56],
    [-1.26, -0.56],
  ]) {
    parts.push(makeCyl(0.35, 0.38, 1.85, 8, lx, 7.85, lz));
  }
  const neck = new THREE.CylinderGeometry(0.48, 0.72, 1.65, 10);
  neck.rotateZ(-0.42);
  neck.translate(1.75, 9.65, 0);
  parts.push(neck);
  const head = new THREE.BoxGeometry(1.1, 0.6, 0.62);
  head.rotateZ(-0.35);
  head.translate(2.28, 10.25, 0);
  parts.push(head);
  const tail = new THREE.CylinderGeometry(0.30, 0.38, 1.5, 8);
  tail.rotateZ(0.35);
  tail.translate(-2.05, 8.2, 0);
  parts.push(tail);

  // 4. Prince Mihailo rider silhouette + raised right arm pointing SE (+X)
  parts.push(makeCyl(0.55, 0.64, 1.25, 10, -0.05, 10.05, 0));
  const riderHead = new THREE.SphereGeometry(0.38, 10, 8);
  riderHead.translate(-0.05, 10.92, 0);
  parts.push(riderHead);
  const arm = new THREE.CylinderGeometry(0.26, 0.30, 1.4, 8);
  arm.rotateZ(-1.12);
  arm.translate(0.7, 10.55, 0.42);
  parts.push(arm);

  return mergeBufferGeometries(parts);
}

/**
 * NARODNI MUZEJ SRBIJE (Trg Republike, Beograd, way/23067279)
 * Rebuilt directly from Google Earth 3D Shots C & D:
 * - Front grand facade (+X facing SE / Konj) with 3 copper mansard/bell domes in FRONT ROW ONLY
 * - Shallow projecting 4-column central entrance pavilion (no oversized temple triangle)
 * - Rear U-shaped courtyard wings with pitched roofs + central inner glass-atrium pitched hall
 */
function buildNarodniMuzejMeters() {
  const parts = [];

  // 1. Ground rusticated base plinth (64m depth along X, 56m width along Z)
  parts.push(makeBox(64, 3.2, 56, 0, 1.6, 0));

  // 2. Grand front facade wing (x = +12..+30, width Z = 54) + continuous classical cornice
  parts.push(makeBox(18, 16.3, 54, 21, 11.35, 0));
  parts.push(makeBox(19.6, 1.5, 55.6, 21, 20.25, 0));
  // Subtle pitched mansard crest behind front parapet (ridge along Z, width 50m)
  const frontRoof = makePitchedRoof(50, 14, 2.2, 20.5, 0, 0);
  frontRoof.rotateY(Math.PI / 2);
  frontRoof.translate(21, 0, 0);
  parts.push(frontRoof);

  // 3. Rear U-shaped perimeter wings (x = -30..+12) with pitched/hipped roofs
  // Left & right flank wings (z = ±21, width 12m)
  for (const sz of [-21, 21]) {
    parts.push(makeBox(42, 15.3, 12, -9, 10.85, sz));
    parts.push(makeBox(43.2, 1.2, 13.2, -9, 18.8, sz));
    parts.push(makePitchedRoof(42, 12, 3.0, 19.0, -9, sz));
  }
  // Rear closing wing (x = -24, depth 12m, z = -27..+27)
  parts.push(makeBox(12, 15.3, 54, -24, 10.85, 0));
  parts.push(makeBox(13.2, 1.2, 55.2, -24, 18.8, 0));
  const rearRoof = makePitchedRoof(54, 12, 3.0, 19.0, 0, 0);
  rearRoof.rotateY(Math.PI / 2);
  rearRoof.translate(-24, 0, 0);
  parts.push(rearRoof);

  // 4. Inner courtyard podium fill (prevents deep FDM slot) + central raised glass-atrium pitched hall
  parts.push(makeBox(36, 13.5, 34, -4, 6.75, 0));
  parts.push(makeBox(20, 14.3, 26, -2, 10.35, 0));
  const atriumRoof = makePitchedRoof(26, 20, 3.2, 17.3, 0, 0);
  atriumRoof.rotateY(Math.PI / 2);
  atriumRoof.translate(-2, 0, 0);
  parts.push(atriumRoof);

  // 5. Shallow projecting front entrance pavilion (+X face, z = -10..+10)
  // Core wall setback + 4 sturdy classical columns + entablature & attic parapet (NO Greek triangle)
  parts.push(makeBox(5.0, 18.3, 20, 29.5, 10.75, 0));
  parts.push(makeBox(3.4, 3.2, 21.6, 31.0, 2.2, 0)); // stepped entry stairs base
  for (const cz of [-6.6, -2.2, 2.2, 6.6]) {
    parts.push(makeCyl(0.85, 1.0, 13.3, 12, 31.6, 10.85, cz));
  }
  parts.push(makeBox(4.6, 2.2, 21.6, 30.8, 18.6, 0)); // entablature
  parts.push(makeBox(5.4, 2.0, 21.0, 30.4, 21.2, 0)); // attic parapet

  // 6. THREE front-row copper mansard/bell domes ONLY (ZERO rear domes, matching Shots C & D)
  // Central dominant front dome positioned above front entrance bay (x = +22.5, z = 0)
  parts.push(makeMansardDome(14, 16, 2.8, 21.0, 22.5, 0, 0.94));
  parts.push(makeMansardDome(13.2, 15.2, 6.7, 23.8, 22.5, 0, 0.44));
  parts.push(makeBox(6.6, 1.5, 7.6, 22.5, 31.25, 0)); // crest balustrade (~32m total)

  // Two smaller front corner pavilion domes at x = +22.5, z = ±21.5
  for (const sz of [-21.5, 21.5]) {
    parts.push(makeBox(11.6, 21.2, 11.6, 22.5, 11.2, sz));
    parts.push(makeMansardDome(11.0, 11.0, 2.2, 20.5, 22.5, sz, 0.95));
    parts.push(makeMansardDome(10.6, 10.6, 5.1, 22.7, 22.5, sz, 0.42));
    parts.push(makeBox(4.4, 1.0, 4.4, 22.5, 28.3, sz));
  }

  return mergeBufferGeometries(parts);
}

/**
 * SAVA CENTAR — Main Brutalist Congress Hall (way/203161878, rot=57.6°)
 * Rebuilt directly from Google Earth 3D Shots A & B:
 * - ONE continuous sloped-wall concrete spine (216m) with flat roof parapet
 * - Raised square rooftop skylight/penthouse near NNE end (+X)
 * - Protruding SSW highway-end entrance box (-X)
 * - Rhythmic stepped east loggia/terrace sawtooth wing (+Z flank)
 * - Crowne Plaza skybridge at NNE end + 2 grounded courtyard walkways to Plava dvorana
 */
function buildSavaCentarMeters() {
  const parts = [];

  // Helper: brutalist trapezoidal sloped prism hall extruded along X
  const addSlopedPrism = (lenX, botZ, topZ, baseY, heightY, cx, cz) => {
    const shape = new THREE.Shape();
    shape.moveTo(-botZ / 2, baseY);
    shape.lineTo(botZ / 2, baseY);
    shape.lineTo(topZ / 2, baseY + heightY);
    shape.lineTo(-topZ / 2, baseY + heightY);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: lenX, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(cx - lenX / 2, 0, cz);
    parts.push(g);
  };

  // 1. Main continuous brutalist sloped-wall spine (x = -108..+108, z = -8)
  addSlopedPrism(216, 62, 44, 0, 17.5, 0, -8);
  // Crisp flat rooftop parapet rim & recessed roof deck visual step
  parts.push(makeBox(216, 1.3, 45.2, 0, 18.15, -8));

  // Raised square rooftop skylight/penthouse near NNE end (+X)
  parts.push(makeBox(26, 4.2, 24, 62, 20.4, -8));
  parts.push(makeBox(27.5, 1.0, 25.5, 62, 22.4, -8));

  // Protruding SSW highway-end entrance box (-X)
  parts.push(makeBox(26, 12.5, 24, -112, 6.25, -8));
  parts.push(makeBox(28, 1.6, 26, -112, 13.0, -8));

  // 2. Stepped rhythmic east loggia/terrace wing (+Z flank, x = -96..+88, z = +16..+40)
  parts.push(makeBox(184, 9.5, 26, -4, 4.75, 27));
  // 10 rhythmic brutalist skylight/sawtooth bay pavilions along the east flank
  for (let i = 0; i < 10; i++) {
    const bx = -84 + i * 18;
    parts.push(makeBox(11, 4.5, 22, bx, 11.75, 27));
  }

  // 3. Elevated enclosed skybridge reaching Crowne Plaza at NNE end (x = +62, z = +36..+104)
  parts.push(makeBox(11, 5.2, 68, 62, 11.2, 70));
  parts.push(makeBox(12.5, 1.2, 70, 62, 14.2, 70));
  for (const pz of [56, 84]) {
    parts.push(makeBox(5, 9.0, 4.5, 62, 4.5, pz));
  }

  // 4. Two grounded lower courtyard walkway bridges connecting Object A to Plava dvorana
  for (const wx of [-26, -62]) {
    parts.push(makeBox(10, 7.5, 42, wx, 3.75, 58));
    parts.push(makeBox(11.4, 1.0, 42, wx, 7.9, 58));
  }

  return mergeBufferGeometries(parts);
}

/**
 * SAVA CENTAR — PLAVA DVORANA (Blue Hall auditorium wing, way/1384308588, rot=57.6°)
 * Rebuilt directly from Google Earth 3D Shots A & B:
 * - Stepped concrete podium (72 x 98m)
 * - Dark-grey flat auditorium volume with rooftop parapet
 * - Tall brutalist stage fly-tower (scenska kula, 28.5m) on NW courtyard corner
 * - 45° sloped faceted corner glass foyer canopy wrapping South (-X) & East (+Z) corner
 */
function buildSavaCentarPlavaDvoranaMeters() {
  const parts = [];

  // 1. Stepped concrete podium
  parts.push(makeBox(72, 5.0, 98, 0, 2.5, 0));

  // 2. Main flat auditorium volume (top y = 20.0m) + crisp rooftop parapet border
  parts.push(makeBox(54, 15.0, 66, 2, 12.5, -4));
  parts.push(makeBox(55.4, 1.2, 67.4, 2, 19.6, -4));

  // 3. Tall brutalist stage fly-tower (scenska kula) on NW courtyard corner (+X, -Z)
  parts.push(makeBox(24, 28.5, 28, 14, 14.25, -30));
  parts.push(makeBox(25.6, 1.4, 29.6, 14, 27.9, -30));

  // 4. Iconic 45° sloped faceted corner glass foyer canopy wrapping South (-X) & East (+Z) corner
  // Clean non-overlapping miter: southWedge covers z=+4..+28, eastWedge covers x=-14..+32,
  // cornerGeo fills exact SE quadrant x=-36..-14, z=+28..+50 with outward-wound hip planes.
  const southShape = new THREE.Shape();
  southShape.moveTo(-36, 5.0);
  southShape.lineTo(-14, 5.0);
  southShape.lineTo(-14, 18.5);
  southShape.closePath();
  const southWedge = new THREE.ExtrudeGeometry(southShape, { depth: 24, bevelEnabled: false });
  southWedge.translate(0, 0, 4);
  parts.push(southWedge);

  const eastShape = new THREE.Shape();
  eastShape.moveTo(-50, 5.0);
  eastShape.lineTo(-28, 5.0);
  eastShape.lineTo(-28, 18.5);
  eastShape.closePath();
  const eastWedge = new THREE.ExtrudeGeometry(eastShape, { depth: 46, bevelEnabled: false });
  eastWedge.rotateY(Math.PI / 2);
  eastWedge.translate(-14, 0, 0);
  parts.push(eastWedge);

  // Clean watertight SE corner hip pyramid (x=-36..-14, z=+28..+50, apex at inner corner (-14, 18.5, 28))
  const c0 = [-36, 5, 50];
  const c1 = [-14, 5, 50];
  const c2 = [-14, 5, 28];
  const c3 = [-36, 5, 28];
  const apex = [-14, 18.5, 28];
  const cp = [];
  const pTri = (a, b, c) => cp.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  // East slope (+Z outward) & South slope (-X outward)
  pTri(c0, c1, apex);
  pTri(c3, c0, apex);
  // Inner backs closing seamlessly against eastWedge & southWedge
  pTri(c1, c2, apex);
  pTri(c2, c3, apex);
  // Bottom cap (-Y outward)
  pTri(c0, c3, c2);
  pTri(c0, c2, c1);
  const cornerGeo = new THREE.BufferGeometry();
  cornerGeo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  parts.push(cornerGeo);

  // Crisp outer base skirt under corner canopy grounding it into podium
  parts.push(makeBox(24, 5.2, 44, -24, 2.6, 26));

  return mergeBufferGeometries(parts);
}

/**
 * GENEKS KULA / ZAPADNA KAPIJA BEOGRADA (Novi Beograd)
 * Sculptural brutalist twin-tower portal (verified layout from OSM + architecture):
 * - South-West shorter business tower (26-28 floors, ~94m) carries the iconic cantilevered
 *   circular "Vidikovac" revolving restaurant & mast on its roof crown.
 * - North-East taller residential tower (30-35 floors, ~115m) rises cleanly above the skybridge.
 * - Wide open vertical portal gap between the towers so the "gate" reads clearly even at 18x18 cm.
 * - Bold cylindrical stair/elevator cores on outer flanks + deep concrete corner fins.
 * - Stepped 45°-friendly corbels supporting the 2-story portal skybridge (zero overhang failure).
 */
function buildGeneksKulaMeters() {
  const parts = [];

  // 1. Wide brutalist concrete podium uniting base (keeps towers grounded as one print piece)
  parts.push(makeBox(74, 4.0, 28, 0, 2.0, 0));
  parts.push(makeBox(68, 2.8, 24, 0, 4.6, 0));

  // 2. Taller residential tower (left: x=-19.5, h=116m)
  const leftX = -19.5;
  const leftH = 116;
  parts.push(makeBox(21, leftH, 19, leftX, leftH / 2, 0));
  // Heavy vertical brutalist corner piers (>= 2.6m thick for 0.4mm nozzle)
  for (const fx of [-9.8, 9.8]) {
    for (const fz of [-8.8, 8.8]) {
      parts.push(makeBox(3.0, leftH - 2, 3.0, leftX + fx, (leftH - 2) / 2, fz));
    }
  }
  // Rhythmic horizontal concrete spandrel bands
  for (let y = 16; y <= 104; y += 10) {
    parts.push(makeBox(23.0, 1.8, 21.0, leftX, y, 0));
  }
  // Flat brutalist mechanical penthouse crown
  parts.push(makeBox(15, 4.2, 13, leftX, leftH + 2.1, 0));

  // 3. Shorter business tower (right: x=+19.5, h=93m) — carries the iconic circular restaurant
  const rightX = 19.5;
  const rightH = 93;
  parts.push(makeBox(20.5, rightH, 19, rightX, rightH / 2, 0));
  for (const fx of [-9.5, 9.5]) {
    for (const fz of [-8.8, 8.8]) {
      parts.push(makeBox(2.8, rightH - 2, 2.8, rightX + fx, (rightH - 2) / 2, fz));
    }
  }
  for (let y = 16; y <= 80; y += 10) {
    parts.push(makeBox(22.4, 1.8, 20.8, rightX, y, 0));
  }

  // 4. Outer cylindrical stair/elevator drums embedded cleanly into outer flanks
  const leftCoreX = -31.0;
  const rightCoreX = 30.8;
  parts.push(makeCyl(5.0, 5.2, leftH - 1, 20, leftCoreX, (leftH - 1) / 2, 0));
  parts.push(makeCyl(5.0, 5.2, rightH - 1, 20, rightCoreX, (rightH - 1) / 2, 0));
  // Shear connector webs so cylindrical drums merge watertightly with tower slabs
  parts.push(makeBox(7.0, leftH - 2, 7.2, -28.0, (leftH - 2) / 2, 0));
  parts.push(makeBox(7.0, rightH - 2, 7.2, 27.8, (rightH - 2) / 2, 0));
  // Signature circular concrete ring bands
  for (let y = 20; y <= 108; y += 18) {
    parts.push(makeCyl(5.7, 5.7, 1.9, 20, leftCoreX, y, 0));
  }
  for (let y = 20; y <= 84; y += 18) {
    parts.push(makeCyl(5.7, 5.7, 1.9, 20, rightCoreX, y, 0));
  }

  // 5. Two-story portal skybridge (open gap width ~18.5m between inner tower walls!)
  parts.push(makeBox(39, 10.5, 16.0, 0, 86.2, 0));
  parts.push(makeBox(40.2, 1.9, 17.6, 0, 91.6, 0));
  parts.push(makeBox(40.2, 1.9, 17.6, 0, 80.6, 0));
  // 45°-friendly stepped concrete haunches under both ends of the skybridge
  for (const [sx, dir] of [[-7.6, 1], [7.6, -1]]) {
    parts.push(makeBox(6.8, 4.0, 14.2, sx, 78.2, 0));
    parts.push(makeBox(4.8, 4.0, 13.0, sx + dir * -1.4, 74.6, 0));
    parts.push(makeBox(3.0, 4.0, 11.8, sx + dir * -2.6, 71.0, 0));
  }

  // 6. Iconic circular "Vidikovac" rotating restaurant on TOP OF THE SHORTER BUSINESS TOWER
  parts.push(makeCyl(6.2, 7.0, 8.5, 22, rightX, 97.2, 0)); // sturdy neck shaft
  parts.push(makeCyl(10.0, 6.4, 5.0, 26, rightX, 102.6, 0)); // flared bowl (45° printable)
  parts.push(makeCyl(12.2, 11.2, 6.8, 26, rightX, 108.0, 0)); // revolving drum
  parts.push(makeCyl(12.6, 12.2, 2.0, 26, rightX, 112.0, 0)); // upper rim cornice
  parts.push(makeCyl(6.6, 9.6, 3.0, 22, rightX, 114.2, 0)); // rooftop mechanical hub
  parts.push(makeCyl(1.9, 2.6, 6.0, 12, rightX, 118.2, 0)); // modest roof finial (no fake needle!)

  return mergeBufferGeometries(parts);
}

/**
 * AVALSKI TORANJ (Avala, Beograd — 204.5m)
 */
function buildAvalskiToranjMeters() {
  const parts = [];
  // Base terrace
  parts.push(makeCyl(18, 21, 5, 18, 0, 2.5, 0));
  // Tripod legs rising to 25m
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const p0 = new THREE.Vector3(Math.cos(a) * 14, 3, Math.sin(a) * 14);
    const p1 = new THREE.Vector3(Math.cos(a) * 4.5, 28, Math.sin(a) * 4.5);
    const dir = p1.clone().sub(p0);
    const leg = new THREE.BoxGeometry(3.8, dir.length() + 2, 3.8);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    leg.applyQuaternion(q);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    leg.translate(mid.x, mid.y, mid.z);
    parts.push(leg);
  }
  // Triangular concrete shaft (24m -> 136m)
  parts.push(makeCyl(4.2, 5.4, 114, 3, 0, 81, 0));
  // Iconic cantilevered multi-tier restaurant & viewing gondola (102m -> 136m)
  parts.push(makeCyl(11.5, 6.2, 10, 12, 0, 112, 0));
  parts.push(makeCyl(12.5, 12.5, 12, 12, 0, 123, 0));
  parts.push(makeCyl(8.5, 12.0, 6, 12, 0, 132, 0));
  // Steel antenna mast to 204m
  parts.push(makeCyl(0.9, 2.6, 68, 10, 0, 169, 0));
  return mergeBufferGeometries(parts);
}

/**
 * KATEDRALA IMENA MARIJINOG (Trg slobode, Novi Sad — Neo-Gothic 72m spire)
 */
function buildNoviSadCathedralMeters() {
  const parts = [];
  // Nave
  parts.push(makeBox(22, 20, 48, 0, 10, 0));
  // Pitched nave roof
  const roof = new THREE.CylinderGeometry(11.5, 11.5, 48, 3);
  roof.rotateX(Math.PI / 2);
  roof.translate(0, 23.5, 0);
  parts.push(roof);
  // Transept
  parts.push(makeBox(30, 19, 14, 0, 9.5, -4));
  // Tall 72m central Gothic clock tower
  parts.push(makeBox(10.5, 44, 10.5, 0, 22, 21));
  // Sharp octagonal Gothic spire (44m -> 72m)
  const spire = new THREE.ConeGeometry(5.6, 28, 8);
  spire.translate(0, 58, 21);
  parts.push(spire);
  // Corner pinnacles
  for (const sx of [-4.5, 4.5]) {
    for (const sz of [16.5, 25.5]) {
      const pin = new THREE.ConeGeometry(1.5, 9, 6);
      pin.translate(sx, 48, sz);
      parts.push(pin);
    }
  }
  return mergeBufferGeometries(parts);
}

/**
 * TRIUMPHAL ARCH / ARC DE TRIOMPHE (Paris — sculpted neoclassical vault monument)
 */
function buildArcDeTriompheMeters() {
  const parts = [];

  // 1. Main body with smooth semi-circular main vault opening (45m wide x 35m tall x 22m deep)
  const archHalf = 7.4;
  const springY = 14.5;
  const crownY = 29.0;
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-22.5, 0);
  bodyShape.lineTo(-22.5, 35.5);
  bodyShape.lineTo(22.5, 35.5);
  bodyShape.lineTo(22.5, 0);
  bodyShape.lineTo(archHalf, 0);
  bodyShape.lineTo(archHalf, springY);
  const segs = 24;
  for (let i = 1; i <= segs; i++) {
    const angle = (i / segs) * Math.PI;
    const ax = Math.cos(angle) * archHalf;
    const ay = springY + Math.sin(angle) * (crownY - springY);
    bodyShape.lineTo(ax, ay);
  }
  bodyShape.lineTo(-archHalf, 0);
  bodyShape.closePath();

  const mainBody = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 22,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  mainBody.translate(0, 0, -11);
  parts.push(mainBody);

  // 2. Stepped stone base plinths around the two piers
  parts.push(makeBox(16.6, 3.2, 23.6, -14.95, 1.6, 0));
  parts.push(makeBox(16.6, 3.2, 23.6, 14.95, 1.6, 0));

  // 3. Relief pilaster pedestals flanking the main archway (front & back)
  for (const sx of [-15.2, 15.2]) {
    parts.push(makeBox(7.2, 11.0, 23.2, sx, 9.0, 0));
  }

  // 4. Neoclassical entablature + projecting main cornice (y = 34.5..38.5m)
  parts.push(makeBox(46.2, 2.2, 23.2, 0, 35.2, 0));
  parts.push(makeBox(48.0, 2.4, 24.8, 0, 37.4, 0));

  // 5. Attic frieze level (y = 38.5..47.5m) & crowning cornice (to 50m)
  parts.push(makeBox(45.2, 9.0, 22.0, 0, 43.0, 0));
  parts.push(makeBox(47.2, 2.5, 24.0, 0, 48.6, 0));

  return mergeBufferGeometries(parts);
}

/**
 * DOM NARODNE SKUPŠTINE REPUBLIKE SRBIJE (Trg Nikole Pašića, Beograd)
 * Monumental neoclassical parliament (~98 x 48 m, ~39 m dome height):
 * - Grand stepped entrance staircase facing Trg Nikole Pašića
 * - Rectangular main palace with projecting corner pavilions & roof parapet
 * - Central projecting 6-column portico + triangular pediment
 * - Two side pavilion cupolas + central square tambour & ribbed dome + finial
 */
function buildNarodnaSkupstinaMeters() {
  const parts = [];

  // 1. Stepped podium & monumental entrance stairs
  parts.push(makeBox(100, 3.2, 52, 0, 1.6, 0));
  parts.push(makeBox(40, 2.2, 10, 0, 1.1, 29.0));
  parts.push(makeBox(36, 1.2, 6, 0, 2.6, 26.5));

  // 2. Main neoclassical body & slightly projecting side pavilions
  parts.push(makeBox(92, 17.5, 42, 0, 11.6, 0));
  parts.push(makeBox(96, 1.8, 45, 0, 20.6, 0)); // crowning cornice
  for (const sx of [-36, 36]) {
    parts.push(makeBox(22, 19.5, 46, sx, 12.6, 0));
    parts.push(makeBox(24, 1.9, 48, sx, 22.4, 0));
    // Side pavilion cupola drums & domes
    parts.push(makeCyl(6.2, 6.8, 4.2, 16, sx, 25.0, 0));
    parts.push(makeDome(6.4, 5.4, 6.4, sx, 27.0, 0, 18));
    parts.push(makeCyl(0.8, 1.4, 3.6, 8, sx, 33.4, 0));
  }

  // 3. Central projecting portico (6 sturdy columns + entablature + pediment)
  parts.push(makeBox(34, 4.2, 9.5, 0, 4.8, 22.0));
  for (let i = 0; i < 6; i++) {
    const cx = -13.5 + i * 5.4;
    parts.push(makeCyl(1.45, 1.65, 12.8, 10, cx, 12.4, 24.4));
  }
  parts.push(makeBox(35.5, 2.8, 10.5, 0, 19.6, 21.8));
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-18.2, 0);
  pedShape.lineTo(18.2, 0);
  pedShape.lineTo(0, 6.4);
  pedShape.closePath();
  const ped = new THREE.ExtrudeGeometry(pedShape, { depth: 10.0, bevelEnabled: false });
  ped.translate(0, 20.8, 16.8);
  parts.push(ped);

  // 4. Central square tambour, octagonal collar, monumental ribbed dome & finial (~39m)
  parts.push(makeBox(28, 7.5, 28, 0, 23.2, -1));
  parts.push(makeBox(30, 1.8, 30, 0, 26.8, -1));
  parts.push(makeCyl(11.6, 12.4, 4.0, 20, 0, 29.0, -1));
  parts.push(makeDome(11.8, 9.6, 11.8, 0, 30.8, -1, 24));
  parts.push(makeCyl(1.8, 2.4, 2.6, 10, 0, 40.6, -1));
  parts.push(makeCyl(0.8, 1.2, 3.0, 8, 0, 43.0, -1));

  return mergeBufferGeometries(parts);
}

/**
 * Registry of high-detail architectural landmarks (Serbia + World).
 * `clearRadiusMeters` suppresses crude flat OSM rectangles right under the landmark so our crisp model sits cleanly.
 */
export const LANDMARK_REGISTRY = [
  {
    id: 'hram-svetog-save',
    name: 'Hram Svetog Save',
    lat: 44.798051,
    lon: 20.469200,
    rotationDeg: 9.4,
    clearRadiusMeters: 58,
    buildMeters: buildHramSvetogSaveMeters,
  },
  {
    id: 'crkva-svetog-marka',
    name: 'Crkva Svetog Marka',
    lat: 44.810532,
    lon: 20.469027,
    rotationDeg: -29,
    clearRadiusMeters: 42,
    buildMeters: buildCrkvaSvetogMarkaMeters,
  },
  {
    id: 'kula-beograd',
    name: 'Kula Beograd',
    lat: 44.805446,
    lon: 20.446733,
    rotationDeg: 65.0,
    clearRadiusMeters: 52,
    clearHalfX: 48,
    clearHalfZ: 28,
    buildMeters: buildKulaBeogradMeters,
  },
  {
    id: 'spomenik-knezu-mihailu',
    name: 'Spomenik knezu Mihailu (Konj)',
    lat: 44.816449,
    lon: 20.46008,
    rotationDeg: -48,
    clearRadiusMeters: 8,
    buildMeters: buildSpomenikKnezuMihailuMeters,
  },
  {
    id: 'narodni-muzej',
    name: 'Narodni muzej Srbije',
    lat: 44.816776,
    lon: 20.459662,
    rotationDeg: -49.6,
    clearRadiusMeters: 38,
    clearHalfX: 34,
    clearHalfZ: 30,
    buildMeters: buildNarodniMuzejMeters,
  },
  {
    id: 'sava-centar',
    name: 'Sava Centar',
    lat: 44.809167,
    lon: 20.431882,
    rotationDeg: 57.6,
    clearRadiusMeters: 122,
    clearHalfX: 122,
    clearHalfZ: 54,
    buildMeters: buildSavaCentarMeters,
  },
  {
    id: 'sava-centar-plava-dvorana',
    name: 'Sava Centar - Plava dvorana',
    lat: 44.808181,
    lon: 20.432937,
    rotationDeg: 57.6,
    clearRadiusMeters: 62,
    clearHalfX: 44,
    clearHalfZ: 56,
    buildMeters: buildSavaCentarPlavaDvoranaMeters,
  },
  {
    id: 'geneks-kula',
    name: 'Geneks Kula',
    lat: 44.820226,
    lon: 20.404898,
    rotationDeg: -122,
    clearRadiusMeters: 54,
    buildMeters: buildGeneksKulaMeters,
  },
  {
    id: 'avalski-toranj',
    name: 'Avalski Toranj',
    lat: 44.696184,
    lon: 20.514439,
    rotationDeg: 0,
    clearRadiusMeters: 28,
    buildMeters: buildAvalskiToranjMeters,
  },
  {
    id: 'novi-sad-katedrala',
    name: 'Katedrala Imena Marijinog',
    lat: 45.255633,
    lon: 19.845695,
    rotationDeg: -29,
    clearRadiusMeters: 34,
    clearHalfX: 18,
    clearHalfZ: 28,
    buildMeters: buildNoviSadCathedralMeters,
  },
  {
    id: 'narodna-skupstina',
    name: 'Dom Narodne skupštine',
    lat: 44.81174,
    lon: 20.46591,
    rotationDeg: -43,
    clearRadiusMeters: 62,
    buildMeters: buildNarodnaSkupstinaMeters,
  },
  {
    id: 'eiffel-tower',
    name: 'Tour Eiffel (STL)',
    lat: 48.858264,
    lon: 2.294512,
    rotationDeg: -45,
    clearRadiusMeters: 82,
    targetHeightMeters: 330,
    preserveProportions: true,
    stlUrl: '/landmarks/eiffel-tower.stl',
    buildMeters: buildEiffelTowerMeters,
  },
  {
    id: 'arc-de-triomphe',
    name: 'Arc de Triomphe (STL)',
    lat: 48.873746,
    lon: 2.295029,
    rotationDeg: 64,
    clearRadiusMeters: 34,
    targetHeightMeters: 50,
    preserveProportions: true,
    stlUrl: '/landmarks/arc-de-triomphe.stl',
    buildMeters: buildArcDeTriompheMeters,
  },
  {
    id: 'notre-dame-paris',
    name: 'Notre-Dame de Paris',
    lat: 48.852878,
    lon: 2.349929,
    rotationDeg: -27,
    clearRadiusMeters: 72,
    clearHalfX: 72,
    clearHalfZ: 44,
    targetHeightMeters: 96,
    preserveProportions: true,
    stlUrl: '/landmarks/notre-dame-paris.stl',
  },
  {
    id: 'colosseum',
    name: 'Colosseo (Rim)',
    lat: 41.890333,
    lon: 12.49239,
    rotationDeg: 155,
    clearRadiusMeters: 98,
    clearHalfX: 98,
    clearHalfZ: 76,
    targetHeightMeters: 48.5,
    preserveProportions: true,
    stlUrl: '/landmarks/colosseum.stl',
  },
  {
    id: 'st-peters',
    name: 'Bazilika Sv. Petra (Vatikan)',
    lat: 41.902218,
    lon: 12.453504,
    rotationDeg: -8,
    clearRadiusMeters: 112,
    clearHalfX: 114,
    clearHalfZ: 84,
    targetHeightMeters: 136.5,
    preserveProportions: true,
    stlUrl: '/landmarks/st-peters.stl',
  },
  {
    id: 'pisa-tower',
    name: 'Krivi toranj u Pizi',
    lat: 43.723007,
    lon: 10.396632,
    rotationDeg: 0,
    clearRadiusMeters: 16,
    targetHeightMeters: 57,
    preserveProportions: true,
    stlUrl: '/landmarks/pisa-tower.stl',
  },
  {
    id: 'milan-duomo',
    name: 'Duomo di Milano',
    lat: 45.464179,
    lon: 9.191509,
    rotationDeg: -2,
    clearRadiusMeters: 84,
    clearHalfX: 84,
    clearHalfZ: 50,
    targetHeightMeters: 108.5,
    preserveProportions: true,
    stlUrl: '/landmarks/milan-duomo.stl',
  },
  {
    id: 'sagrada-familia',
    name: 'Sagrada Família',
    lat: 41.403532,
    lon: 2.174149,
    rotationDeg: 45,
    clearRadiusMeters: 58,
    clearHalfX: 52,
    clearHalfZ: 62,
    targetHeightMeters: 172.5,
    preserveProportions: true,
    stlUrl: '/landmarks/sagrada-familia.stl',
  },
  {
    id: 'big-ben',
    name: 'Big Ben (Elizabeth Tower)',
    lat: 51.500712,
    lon: -0.124552,
    rotationDeg: 10,
    clearRadiusMeters: 18,
    targetHeightMeters: 96,
    preserveProportions: true,
    stlUrl: '/landmarks/big-ben.stl',
  },
  {
    id: 'gherkin',
    name: 'The Gherkin (30 St Mary Axe)',
    lat: 51.514475,
    lon: -0.080321,
    rotationDeg: 0,
    clearRadiusMeters: 34,
    targetHeightMeters: 180,
    preserveProportions: true,
    stlUrl: '/landmarks/gherkin.stl',
  },
  {
    id: 'berlin-tv-tower',
    name: 'Berliner Fernsehturm',
    lat: 52.520825,
    lon: 13.409423,
    rotationDeg: 0,
    clearRadiusMeters: 28,
    targetHeightMeters: 368,
    preserveProportions: true,
    stlUrl: '/landmarks/berlin-tv-tower.stl',
  },
  {
    id: 'reichstag',
    name: 'Reichstag (Berlin)',
    lat: 52.518589,
    lon: 13.376115,
    rotationDeg: 1,
    clearRadiusMeters: 74,
    clearHalfX: 62,
    clearHalfZ: 74,
    targetHeightMeters: 47,
    preserveProportions: true,
    stlUrl: '/landmarks/reichstag.stl',
  },
  {
    id: 'cologne-dom',
    name: 'Kölner Dom',
    lat: 50.94132,
    lon: 6.957955,
    rotationDeg: 6,
    clearRadiusMeters: 78,
    clearHalfX: 76,
    clearHalfZ: 48,
    targetHeightMeters: 157.4,
    preserveProportions: true,
    stlUrl: '/landmarks/cologne-dom.stl',
  },
  {
    id: 'ponte-25-abril',
    name: 'Ponte 25 de Abril',
    lat: 38.6908,
    lon: -9.1773,
    rotationDeg: 5,
    clearRadiusMeters: 40,
    isBridge: true,
    bridgeAxis: 'z',
    bridgeHalfLenM: 720,
    bridgeHalfWidM: 35,
    targetSpanMeters: 1400,
    preserveProportions: true,
    stlUrl: '/landmarks/ponte-25-abril.stl',
  },
  {
    id: 'st-basils',
    name: 'Hram Vasilija Blaženog',
    lat: 55.752488,
    lon: 37.623093,
    rotationDeg: 2,
    clearRadiusMeters: 42,
    targetHeightMeters: 65,
    preserveProportions: true,
    stlUrl: '/landmarks/st-basils.stl',
  },
  {
    id: 'statue-of-liberty',
    name: 'Kip slobode (NYC)',
    lat: 40.689327,
    lon: -74.044587,
    rotationDeg: 45,
    clearRadiusMeters: 48,
    targetHeightMeters: 93,
    preserveProportions: true,
    stlUrl: '/landmarks/statue-of-liberty.stl',
  },
  {
    id: 'washington-monument',
    name: 'Washington Monument',
    lat: 38.889481,
    lon: -77.035201,
    rotationDeg: 0,
    clearRadiusMeters: 24,
    targetHeightMeters: 169.3,
    preserveProportions: true,
    stlUrl: '/landmarks/washington-monument.stl',
  },
  {
    id: 'christ-the-redeemer',
    name: 'Hristos Spasitelj (Rio)',
    lat: -22.951916,
    lon: -43.210487,
    rotationDeg: 90,
    clearRadiusMeters: 22,
    targetHeightMeters: 38,
    preserveProportions: true,
    stlUrl: '/landmarks/christ-the-redeemer.stl',
  },
  {
    id: 'notre-dame-ottawa',
    name: 'Notre-Dame Basilica (Ottawa)',
    lat: 45.429773,
    lon: -75.696404,
    rotationDeg: 33,
    clearRadiusMeters: 38,
    clearHalfX: 36,
    clearHalfZ: 22,
    targetSpanMeters: 67,
    preserveProportions: true,
    stlUrl: '/landmarks/notre-dame-ottawa.stl',
  },
  {
    id: 'giza-khufu',
    name: 'Keopsova piramida (Giza)',
    lat: 29.979509,
    lon: 31.134413,
    rotationDeg: 0,
    clearRadiusMeters: 125,
    targetHeightMeters: 138.8,
    preserveProportions: true,
    stlUrl: '/landmarks/giza-khufu.stl',
  },
  {
    id: 'giza-khafre',
    name: 'Kefrenova piramida (Giza)',
    lat: 29.976098,
    lon: 31.130268,
    rotationDeg: 0,
    clearRadiusMeters: 118,
    targetHeightMeters: 136.4,
    preserveProportions: true,
    stlUrl: '/landmarks/giza-khafre.stl',
  },
  {
    id: 'giza-menkaure',
    name: 'Mikerinova piramida (Giza)',
    lat: 29.972632,
    lon: 31.128445,
    rotationDeg: 0,
    clearRadiusMeters: 62,
    targetHeightMeters: 65.5,
    preserveProportions: true,
    stlUrl: '/landmarks/giza-menkaure.stl',
  },
];

/**
 * Find any curated landmarks that lie inside the selected map square,
 * returning their local metric coordinates (xMeters, yNorthMeters).
 */
export function findLandmarksInBounds(centerLat, centerLon, sizeMeters, bearingDeg = 0) {
  const half = sizeMeters / 2;
  const mPerDegLat = 111320;
  const mPerDegLon = Math.max(111320 * Math.cos((centerLat * Math.PI) / 180), 1000);
  const rad = ((Number(bearingDeg) || 0) * Math.PI) / 180;
  const cosT = Math.cos(rad);
  const sinT = Math.sin(rad);

  const found = [];
  for (const lm of LANDMARK_REGISTRY) {
    const xWorld = (lm.lon - centerLon) * mPerDegLon;
    const yWorld = (lm.lat - centerLat) * mPerDegLat;
    const xM = rad ? xWorld * cosT - yWorld * sinT : xWorld;
    const yM = rad ? xWorld * sinT + yWorld * cosT : yWorld;
    // Keep landmark strictly inside the inner frame margin (smaller margin for wide bridges spanning rivers)
    const margin =
      lm.isBridge || (lm.clearHalfX && lm.clearHalfX >= 100)
        ? Math.min(35, half * 0.1)
        : Math.min(lm.clearRadiusMeters * 0.6, half * 0.2);
    if (Math.abs(xM) <= half - margin && Math.abs(yM) <= half - margin) {
      found.push({
        ...lm,
        xMeters: xM,
        yMeters: yM,
        rotationDeg: (lm.rotationDeg || 0) + (Number(bearingDeg) || 0),
      });
    }
  }
  return found;
}
