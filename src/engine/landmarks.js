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
 * KULA BEOGRAD (Belgrade Waterfront — iconic 168m St. Regis twisting hourglass tower)
 * Exact OSM layout: podium way/670824807 (87 x 43m, rot=63.6°), tower way/933848544 offset (-23.8, -0.5)
 * - Stepped St. Regis riverside podium with entry colonnade groove & roof terrace parapet
 * - Flared structural base skirt transitioning into 90-degree twisting rounded-superellipse shaft
 * - 12 sculpted helical structural fins (thick enough for crisp 0.4mm FDM print)
 * - Cantilevered crown observatory ring & stepped rooftop mechanical lantern (168m total)
 */
function buildKulaBeogradMeters() {
  const parts = [];

  // 1. Stepped St. Regis podium centered at (0, 0) (matches way/670824807: 87 x 43m)
  parts.push(makeBox(85, 5.5, 41, 0, 2.75, 0));
  parts.push(makeBox(82, 4.5, 38, 0, 7.75, 0));
  // Subtle recessed colonnade reveal band + cantilevered podium cornice
  parts.push(makeBox(79, 2.2, 35, 0, 11.1, 0));
  parts.push(makeBox(83.5, 1.8, 39.5, 0, 13.1, 0));
  // Stepped hotel mezzanine terrace flanking the tower base
  parts.push(makeBox(48, 5.0, 32, -16, 16.5, 0));
  parts.push(makeBox(36, 3.0, 28, -21, 19.8, 0));

  // Tower centerline offset matching real OSM way/933848544 inside way/670824807
  const tx = -23.8;
  const tz = -0.5;

  // 2. Flared structural base collar anchoring tower seamlessly to podium
  parts.push(makeCyl(17.5, 21.0, 8.0, 28, tx, 20.0, tz));

  // 3. Smooth watertight 90° twisted hourglass loft (y = 14m -> 161m)
  const rings = 28;
  const segs = 32;
  const ringVerts = [];
  const towerProfile = (t) => {
    const y = 14 + t * 147;
    // Pinched waist around t=0.45, graceful flared base & broad shoulder crown
    const waist = 1 - 0.16 * Math.sin(Math.pow(t, 0.92) * Math.PI);
    const flareBot = t < 0.12 ? 1 + (1 - t / 0.12) * 0.14 : 1;
    const rx = (21.5 - t * 3.0) * waist * flareBot;
    const rz = (12.2 + t * 1.8) * waist * flareBot;
    const twist = t * (Math.PI / 2);
    return { y, rx, rz, twist };
  };

  for (let ir = 0; ir <= rings; ir++) {
    const t = ir / rings;
    const { y, rx, rz, twist } = towerProfile(t);
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    const ring = [];
    for (let is = 0; is < segs; is++) {
      const phi = (is / segs) * Math.PI * 2;
      const cx = Math.cos(phi);
      const sz = Math.sin(phi);
      const lx = Math.sign(cx) * Math.pow(Math.abs(cx), 0.50) * rx;
      const lz = -Math.sign(sz) * Math.pow(Math.abs(sz), 0.50) * rz;
      ring.push([tx + lx * cosT - lz * sinT, y, tz + lx * sinT + lz * cosT]);
    }
    ringVerts.push(ring);
  }

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  for (let ir = 0; ir < rings; ir++) {
    const r0 = ringVerts[ir];
    const r1 = ringVerts[ir + 1];
    for (let is = 0; is < segs; is++) {
      const next = (is + 1) % segs;
      const a = r0[is];
      const b = r0[next];
      const c = r1[is];
      const d = r1[next];
      pushTri(a, b, d);
      pushTri(a, d, c);
    }
  }

  // Watertight bottom & top caps
  const botCenter = [tx, 14, tz];
  const topCenter = [tx, 161, tz];
  const botRing = ringVerts[0];
  const topRing = ringVerts[rings];
  for (let is = 0; is < segs; is++) {
    const next = (is + 1) % segs;
    pushTri(botCenter, botRing[next], botRing[is]);
    pushTri(topCenter, topRing[is], topRing[next]);
  }

  const loft = new THREE.BufferGeometry();
  loft.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  parts.push(loft);

  // 4. 12 sculptural helical structural ribs/fins following the 90° twist (robust >= 1.6m thick)
  const finCount = 12;
  const finSteps = 14;
  for (let fi = 0; fi < finCount; fi++) {
    const phi = (fi / finCount) * Math.PI * 2;
    const cx = Math.cos(phi);
    const sz = Math.sin(phi);
    for (let si = 0; si < finSteps; si++) {
      const t0 = si / finSteps;
      const t1 = (si + 1) / finSteps;
      const p0Info = towerProfile(t0);
      const p1Info = towerProfile(t1);
      const mkPt = (info) => {
        const lx = Math.sign(cx) * Math.pow(Math.abs(cx), 0.50) * (info.rx + 0.55);
        const lz = -Math.sign(sz) * Math.pow(Math.abs(sz), 0.50) * (info.rz + 0.55);
        return new THREE.Vector3(
          tx + lx * Math.cos(info.twist) - lz * Math.sin(info.twist),
          info.y,
          tz + lx * Math.sin(info.twist) + lz * Math.cos(info.twist)
        );
      };
      const a = mkPt(p0Info);
      const b = mkPt(p1Info);
      const dir = b.clone().sub(a);
      const fin = new THREE.BoxGeometry(1.7, dir.length() + 1.0, 1.9);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      fin.applyQuaternion(q);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      fin.translate(mid.x, mid.y, mid.z);
      parts.push(fin);
    }
  }

  // 5. Crown observatory ring + recessed mechanical lantern parapet (total height ~168.5m)
  parts.push(makeCyl(16.8, 15.8, 2.2, 28, tx, 161.2, tz));
  parts.push(makeCyl(17.6, 17.2, 1.8, 28, tx, 163.2, tz));
  parts.push(makeCyl(13.2, 14.0, 3.6, 24, tx, 165.4, tz));
  parts.push(makeCyl(9.0, 10.2, 1.8, 20, tx, 167.6, tz));

  return mergeBufferGeometries(parts);
}

/**
 * SPOMENIK KNEZU MIHAILU "KONJ" (Trg Republike, Beograd — way/392952280)
 * Iconic 1882 equestrian monument facing SE (+X in local frame, rotated -48°):
 * - Stepped granite octagon/rectangle platform (9.2 x 6.8m)
 * - Tall bronze relief plinth with cornice collar & corner moldings
 * - Solid print-ready sculpted horse + Prince Mihailo rider silhouette pointing SE
 */
function buildSpomenikKnezuMihailuMeters() {
  const parts = [];

  // 1. Stepped granite base platform
  parts.push(makeBox(9.2, 0.9, 6.8, 0, 0.45, 0));
  parts.push(makeBox(7.8, 1.1, 5.4, 0, 1.35, 0));
  parts.push(makeBox(6.2, 1.0, 4.2, 0, 2.3, 0));

  // 2. Vertical relief plinth shaft + top cornice slab
  parts.push(makeBox(4.8, 3.4, 3.1, 0, 4.4, 0));
  parts.push(makeBox(5.5, 0.7, 3.7, 0, 6.3, 0));
  parts.push(makeBox(4.9, 0.4, 3.2, 0, 6.8, 0));

  // 3. Sculpted bronze equestrian silhouette facing +X (SE at rotationDeg = -48°)
  // Horse barrel body (solid horizontal capsule-like core)
  const horseBody = new THREE.CylinderGeometry(1.05, 1.15, 3.6, 12);
  horseBody.rotateZ(Math.PI / 2);
  horseBody.translate(-0.1, 8.85, 0);
  parts.push(horseBody);
  // Horse chest & haunches
  parts.push(makeCyl(1.05, 1.05, 1.1, 10, 1.5, 8.85, 0));
  parts.push(makeCyl(1.12, 1.08, 1.1, 10, -1.7, 8.8, 0));
  // 4 sturdy legs solidly anchored into cornice (print-ready thickness)
  for (const [lx, lz] of [
    [1.35, 0.62],
    [1.35, -0.62],
    [-1.45, 0.62],
    [-1.45, -0.62],
  ]) {
    parts.push(makeCyl(0.32, 0.36, 2.1, 8, lx, 7.8, lz));
  }
  // Proud arched neck & head facing +X
  const neck = new THREE.CylinderGeometry(0.55, 0.85, 1.9, 10);
  neck.rotateZ(-0.42);
  neck.translate(1.95, 9.75, 0);
  parts.push(neck);
  const head = new THREE.BoxGeometry(1.25, 0.68, 0.68);
  head.rotateZ(-0.35);
  head.translate(2.55, 10.45, 0);
  parts.push(head);
  // Solid sculpted tail anchored to haunches
  const tail = new THREE.CylinderGeometry(0.28, 0.42, 1.7, 8);
  tail.rotateZ(0.35);
  tail.translate(-2.35, 8.2, 0);
  parts.push(tail);

  // 4. Prince Mihailo rider silhouette + signature raised right arm pointing SE (+X)
  parts.push(makeCyl(0.62, 0.72, 1.5, 10, -0.1, 10.25, 0)); // torso
  parts.push(makeCyl(0.36, 0.44, 0.45, 10, -0.1, 11.15, 0)); // collar
  const riderHead = new THREE.SphereGeometry(0.42, 10, 8);
  riderHead.translate(-0.1, 11.6, 0);
  parts.push(riderHead);
  // Raised right arm pointing forward-right toward Stambol (SE)
  const arm = new THREE.CylinderGeometry(0.22, 0.28, 1.65, 8);
  arm.rotateZ(-1.12);
  arm.translate(0.75, 10.95, 0.45);
  parts.push(arm);

  return mergeBufferGeometries(parts);
}

/**
 * NARODNI MUZEJ SRBIJE (Trg Republike, Beograd — way/23067279)
 * Classical symmetrical palace (62m depth along X, 50m width along Z),
 * with grand pedimented entrance portico on +X facing Konj & Trg Republike:
 * - Stepped podium + flanking symmetrical wings + roof parapet
 * - Grand projecting 6-column portico + entablature + triangular pediment (+X face)
 * - 4 corner pavilion cupolas + central tall ribbed dome & lantern (~34m)
 */
function buildNarodniMuzejMeters() {
  const parts = [];

  // 1. Stepped stone podium
  parts.push(makeBox(62, 2.8, 50, 0, 1.4, 0));
  parts.push(makeBox(60, 1.4, 48, 0, 3.2, 0));

  // 2. Main classical block & projecting corner pavilions
  parts.push(makeBox(56, 17.5, 44, 0, 12.2, 0));
  parts.push(makeBox(58.5, 1.6, 46.5, 0, 21.0, 0)); // cornice

  for (const sx of [-23, 23]) {
    for (const sz of [-17.5, 17.5]) {
      parts.push(makeBox(13, 19.2, 13, sx, 13.0, sz));
      parts.push(makeBox(14.2, 1.5, 14.2, sx, 22.8, sz));
      // Corner pavilion cupolas
      parts.push(makeCyl(3.9, 4.3, 2.6, 14, sx, 24.6, sz));
      parts.push(makeDome(4.0, 3.8, 4.0, sx, 25.8, sz, 16));
      parts.push(makeCyl(0.65, 1.0, 2.4, 8, sx, 30.2, sz));
    }
  }

  // 3. Grand projecting entrance portico on +X face (directly facing Konj & Trg Republike)
  parts.push(makeBox(8.5, 3.4, 24, 30.5, 4.0, 0)); // entrance stairs podium
  for (let i = 0; i < 6; i++) {
    const cz = -9.5 + i * 3.8;
    parts.push(makeCyl(0.95, 1.1, 13.2, 10, 32.6, 12.0, cz));
  }
  parts.push(makeBox(9.0, 2.4, 25.2, 30.5, 19.5, 0)); // entablature
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-12.8, 0);
  pedShape.lineTo(12.8, 0);
  pedShape.lineTo(0, 5.2);
  pedShape.closePath();
  const ped = new THREE.ExtrudeGeometry(pedShape, { depth: 8.6, bevelEnabled: false });
  ped.rotateY(Math.PI / 2);
  ped.translate(26.2, 20.6, 0);
  parts.push(ped);

  // 4. Central raised hall + square tambour + ribbed neoclassical dome (~34.5m)
  parts.push(makeBox(22, 6.2, 22, 0, 23.6, 0));
  parts.push(makeBox(24, 1.5, 24, 0, 26.6, 0));
  parts.push(makeCyl(9.2, 9.8, 3.8, 20, 0, 28.8, 0));
  parts.push(makeDome(9.4, 7.6, 9.4, 0, 30.6, 0, 24));
  parts.push(makeCyl(1.4, 1.9, 2.4, 10, 0, 38.4, 0));
  parts.push(makeCyl(0.65, 0.9, 2.0, 8, 0, 40.4, 0));

  return mergeBufferGeometries(parts);
}

/**
 * SAVA CENTAR — Main Brutalist Congress Hall (way/203161878, rot=57.6°)
 * Stojan Maksimović's iconic 1977 twin 45° sloped glass/concrete prism halls:
 * - Long stepped concrete terrace podium (~246 x 104m)
 * - Twin dramatic chamfered/sloped 45° concrete-ribbed glass prism pavilions
 * - Enclosed skybridge reaching toward Crowne Plaza (+Z / SE side, x=+58m)
 */
function buildSavaCentarMeters() {
  const parts = [];

  // 1. Long stepped concrete terrace base (aligned along X axis = NE-SW spine)
  parts.push(makeBox(244, 4.2, 100, 0, 2.1, 0));
  parts.push(makeBox(232, 3.2, 88, 0, 5.6, 0));

  // Helper: brutalist trapezoidal 45° sloped prism hall extruded along X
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

  // 2. Twin iconic 45° sloped prism congress halls (east & west wings)
  addSlopedPrism(98, 72, 42, 6.8, 17.5, -56, 0);
  addSlopedPrism(98, 72, 42, 6.8, 17.5, 58, 0);
  // Central connector lobby hall (slightly lower horizontal glass bridge spine)
  parts.push(makeBox(38, 13.0, 56, 1, 13.0, 0));
  // Signature brutalist horizontal concrete slab brise-soleils & overhang cornices
  for (const cx of [-56, 58]) {
    parts.push(makeBox(102, 1.8, 45, cx, 24.4, 0));
    parts.push(makeBox(100, 1.4, 62, cx, 14.5, 0));
    // Vertical structural concrete fins across sloped glass walls
    for (let i = -3; i <= 3; i++) {
      parts.push(makeBox(2.2, 17.0, 58, cx + i * 14, 15.2, 0));
    }
  }
  // Low flanking corner entry pavilions on north & south flanks
  parts.push(makeBox(42, 8.5, 22, -96, 9.8, 36));
  parts.push(makeBox(46, 8.5, 22, 92, 9.8, -36));

  // 3. Elevated enclosed skybridge connector reaching toward Crowne Plaza (+Z / SE)
  // Supported cleanly on sturdy brutalist piers so zero parts float
  parts.push(makeBox(11.5, 5.2, 60, 58, 11.8, 72));
  parts.push(makeBox(13.0, 1.4, 62, 58, 14.8, 72));
  for (const pz of [58, 86]) {
    parts.push(makeBox(4.8, 10.5, 4.2, 58, 5.25, pz));
  }

  return mergeBufferGeometries(parts);
}

/**
 * SAVA CENTAR — PLAVA DVORANA (Blue Hall auditorium wing, way/1384308588, rot=57.6°)
 * Separate entry so Crowne Plaza (way/203161795) stays 100% preserved as real OSM:
 * - Stepped amphitheater concrete podium (~82 x 138m)
 * - Sloped brutalist auditorium wedge roof rising toward main hall (-Z)
 * - Signature chamfered vertical concrete ribs
 */
function buildSavaCentarPlavaDvoranaMeters() {
  const parts = [];

  // 1. Wide brutalist auditorium podium
  parts.push(makeBox(80, 4.8, 134, 0, 2.4, 0));
  parts.push(makeBox(74, 4.2, 122, 0, 6.6, -2));

  // 2. Monumental sloped wedge auditorium volume (higher at main hall end -Z, lower at stage +Z)
  const shape = new THREE.Shape();
  shape.moveTo(-54, 8.0);
  shape.lineTo(54, 8.0);
  shape.lineTo(50, 20.5);
  shape.lineTo(-48, 30.0);
  shape.closePath();
  const wedge = new THREE.ExtrudeGeometry(shape, { depth: 62, bevelEnabled: false });
  wedge.rotateY(Math.PI / 2);
  wedge.translate(-31, 0, 0);
  parts.push(wedge);

  // Brutalist concrete side ribs & crowning overhang parapet
  for (let i = -2; i <= 2; i++) {
    parts.push(makeBox(2.8, 22.0, 96, i * 15, 16.5, -2));
  }
  parts.push(makeBox(68, 2.0, 32, 0, 28.8, -32));
  parts.push(makeBox(66, 1.8, 28, 0, 21.0, 36));

  // Neck connector toward Sava Centar main hall (-Z)
  parts.push(makeBox(44, 12.5, 22, 0, 11.2, -62));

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
    rotationDeg: 63.6,
    clearRadiusMeters: 50,
    clearHalfX: 46,
    clearHalfZ: 25,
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
    clearRadiusMeters: 36,
    clearHalfX: 33,
    clearHalfZ: 27,
    buildMeters: buildNarodniMuzejMeters,
  },
  {
    id: 'sava-centar',
    name: 'Sava Centar',
    lat: 44.809167,
    lon: 20.431882,
    rotationDeg: 57.6,
    clearRadiusMeters: 132,
    clearHalfX: 132,
    clearHalfZ: 58,
    buildMeters: buildSavaCentarMeters,
  },
  {
    id: 'sava-centar-plava-dvorana',
    name: 'Sava Centar - Plava dvorana',
    lat: 44.808181,
    lon: 20.432937,
    rotationDeg: 57.6,
    clearRadiusMeters: 74,
    clearHalfX: 46,
    clearHalfZ: 74,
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
