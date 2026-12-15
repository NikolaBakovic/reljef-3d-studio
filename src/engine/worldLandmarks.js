import * as THREE from 'three';
import { mergeBufferGeometries } from './geometryUtils.js';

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

function makeCone(r, h, segs, x = 0, y = 0, z = 0, rotY = 0) {
  const g = new THREE.ConeGeometry(r, h, segs);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

function makeDome(rx, ry, rz, x = 0, y = 0, z = 0, segs = 24) {
  const g = new THREE.SphereGeometry(1, segs, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  g.scale(rx, ry, rz);
  g.translate(x, y, z);
  return g;
}

function makeOnionDome(rx, h, x = 0, y = 0, z = 0, segs = 20) {
  const profile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(rx * 0.88, 0),
    new THREE.Vector2(rx * 1.05, h * 0.28),
    new THREE.Vector2(rx * 0.78, h * 0.6),
    new THREE.Vector2(rx * 0.26, h * 0.85),
    new THREE.Vector2(0.01, h),
  ];
  const g = new THREE.LatheGeometry(profile, segs);
  g.translate(x, y, z);
  return g;
}

function makeCross(heightM, x = 0, baseY = 0, z = 0) {
  const t = Math.max(heightM * 0.16, 1.0);
  const v = makeBox(t, heightM, t, x, baseY + heightM * 0.48, z);
  const h = makeBox(heightM * 0.62, t, t, x, baseY + heightM * 0.65, z);
  return [v, h];
}

function makeStrut(p0, p1, thickness) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  if (len < 0.05) return null;
  const g = new THREE.BoxGeometry(thickness, len + 0.6, thickness);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  g.applyQuaternion(q);
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

/**
 * 1. PONTE DOM LUIS I (Porto, Portugal — iconic 1886 Gustave Eiffel / Seyrig double-deck iron arch)
 * Local X axis runs across the Douro river (-193m .. +193m).
 */
function buildPonteLuisIMeters() {
  const parts = [];

  // 1. Twin monumental stone riverbank abutment towers (x = +/-92m) + plinths
  for (const sx of [-1, 1]) {
    parts.push(makeBox(17, 10, 18, sx * 92, 5, 0));
    parts.push(makeBox(13.5, 42, 15.5, sx * 92, 29, 0));
    parts.push(makeBox(15, 2.8, 17, sx * 92, 48.8, 0));
    // Cliff approach viaduct piers
    parts.push(makeBox(7.5, 49, 11.5, sx * 136, 24.5, 0));
    parts.push(makeBox(7.5, 49, 11.5, sx * 173, 24.5, 0));
  }

  // 2. Twin parallel parabolic wrought-iron main arch ribs (176m span, rising to y=46.5m)
  const archHalf = 90;
  const segs = 28;
  const archShape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = -archHalf + t * archHalf * 2;
    const u = x / archHalf;
    const yOut = 4.5 + (1 - u * u) * 42.5;
    if (i === 0) archShape.moveTo(x, yOut);
    else archShape.lineTo(x, yOut);
  }
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const x = -archHalf + t * archHalf * 2;
    const u = x / archHalf;
    const yIn = 0.0 + (1 - u * u) * 40.5;
    archShape.lineTo(x, yIn);
  }
  archShape.closePath();

  const ribProto = new THREE.ExtrudeGeometry(archShape, {
    depth: 2.5,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  for (const zOff of [-4.2, 4.2]) {
    const rib = ribProto.clone();
    rib.translate(0, 0, zOff - 1.25);
    parts.push(rib);
  }
  ribProto.dispose();

  // Transverse iron cross-struts tying the two arch ribs together
  for (let i = -4; i <= 4; i++) {
    const x = i * 18;
    const u = x / archHalf;
    const yMid = 2.2 + (1 - u * u) * 41.5;
    parts.push(makeBox(2.4, 2.2, 10.6, x, yMid, 0));
  }

  // 3. Lower roadway deck (192m span, y = 10.5m) + low side girders + arch suspenders
  parts.push(makeBox(192, 2.6, 11.0, 0, 10.5, 0));
  parts.push(makeBox(192, 1.2, 1.0, 0, 12.2, -5.0));
  parts.push(makeBox(192, 1.2, 1.0, 0, 12.2, 5.0));

  for (const sx of [-1, 1]) {
    // Support piers near banks under lower deck
    parts.push(makeBox(3.5, 11, 10.5, sx * 76, 5.5, 0));
    parts.push(makeBox(3.5, 11, 10.5, sx * 64, 5.5, 0));
    // Vertical suspender hangers from arch rib to lower deck (over central 110m span)
    for (const xAbs of [16, 34, 52]) {
      const x = sx * xAbs;
      const u = x / archHalf;
      const archY = 2.2 + (1 - u * u) * 41.5;
      if (archY > 12) {
        const h = archY - 10.5;
        for (const zOff of [-4.2, 4.2]) {
          parts.push(makeBox(1.8, h + 1.0, 1.8, x, 10.5 + h * 0.5, zOff));
        }
      }
    }
  }

  // 4. Upper Metro & Pedestrian Deck (386m full span, y = 48.5m) + safety parapets
  parts.push(makeBox(386, 3.0, 11.4, 0, 48.5, 0));
  parts.push(makeBox(386, 1.5, 1.0, 0, 50.6, -5.2));
  parts.push(makeBox(386, 1.5, 1.0, 0, 50.6, 5.2));

  // Spandrel trestle columns rising from parabolic arch up into the upper deck
  for (const sx of [-1, 1]) {
    for (const xAbs of [16, 34, 52, 70]) {
      const x = sx * xAbs;
      const u = x / archHalf;
      const archTopY = 4.0 + (1 - u * u) * 41.5;
      const colH = 48.5 - archTopY;
      if (colH > 1.0) {
        for (const zOff of [-4.2, 4.2]) {
          parts.push(makeBox(2.2, colH + 1.5, 2.2, x, archTopY + colH * 0.5, zOff));
        }
        parts.push(makeBox(1.8, 1.8, 10.2, x, archTopY + colH * 0.55, 0));
      }
    }
    // Diagonal spandrel bracing near riverbank towers
    for (const zOff of [-4.2, 4.2]) {
      parts.push(makeStrut(new THREE.Vector3(sx * 70, 21, zOff), new THREE.Vector3(sx * 52, 48, zOff), 1.6));
      parts.push(makeStrut(new THREE.Vector3(sx * 52, 31, zOff), new THREE.Vector3(sx * 34, 48, zOff), 1.6));
    }
  }

  return mergeBufferGeometries(parts);
}

/**
 * 2. TOWER BRIDGE (London — iconic twin Neo-Gothic towers + high walkways + bascule deck)
 */
function buildTowerBridgeMeters() {
  const parts = [];
  // Lower roadway deck & bascule span (270m long)
  parts.push(makeBox(270, 3.2, 18, 0, 9.5, 0));
  // High-level twin pedestrian walkways (y = 43m between main towers at x = +/-44m)
  parts.push(makeBox(92, 3.2, 4.2, 0, 43, -6.2));
  parts.push(makeBox(92, 3.2, 4.2, 0, 43, 6.2));
  parts.push(makeBox(4.5, 2.6, 16.5, -22, 43, 0));
  parts.push(makeBox(4.5, 2.6, 16.5, 22, 43, 0));

  for (const sx of [-1, 1]) {
    const tx = sx * 45;
    // River pier stone cutwater base
    parts.push(makeBox(24, 12, 26, tx, 6, 0));
    // Main Neo-Gothic tower shaft (18m x 44m x 20m)
    parts.push(makeBox(17, 36, 19, tx, 28, 0));
    parts.push(makeBox(18.5, 2.4, 20.5, tx, 45.5, 0));
    // Steep pyramidal roof
    parts.push(makeCone(11.5, 19, 4, tx, 56, 0, Math.PI / 4));
    // 4 Octagonal corner turrets with spires
    for (const cx of [-7.5, 7.5]) {
      for (const cz of [-8.5, 8.5]) {
        parts.push(makeCyl(2.1, 2.3, 40, 8, tx + cx, 31, cz));
        parts.push(makeCone(2.6, 8.5, 8, tx + cx, 55, cz));
      }
    }
    // Shore abutment tower
    parts.push(makeBox(12, 28, 20, sx * 124, 14, 0));
    parts.push(makeCone(8.2, 11, 4, sx * 124, 33, 0, Math.PI / 4));
    // Solid suspension chain bars from main tower down to shore abutment
    for (const cz of [-7.5, 7.5]) {
      parts.push(makeStrut(new THREE.Vector3(tx + sx * 6, 44, cz), new THREE.Vector3(sx * 122, 18, cz), 2.0));
      parts.push(makeBox(1.6, 14, 1.6, sx * 85, 17, cz));
      parts.push(makeBox(1.6, 22, 1.6, sx * 68, 21, cz));
    }
  }
  return mergeBufferGeometries(parts);
}

/**
 * 3. MOST NA ADI (Beograd — iconic 200m single-pylon asymmetrical cable-stayed bridge)
 */
function buildMostNaAdiMeters() {
  const parts = [];
  // Wide 45m deck (390m main river span centered on pylon)
  parts.push(makeBox(390, 4.0, 38, 0, 20, 0));
  // Side deck barriers
  parts.push(makeBox(390, 1.6, 1.2, 0, 22.6, -18.2));
  parts.push(makeBox(390, 1.6, 1.2, 0, 22.6, 18.2));
  // Concrete river support pier under pylon & end piers
  parts.push(makeBox(26, 20, 44, -22, 10, 0));
  parts.push(makeBox(12, 20, 36, -175, 10, 0));
  parts.push(makeBox(12, 20, 36, 175, 10, 0));

  // Tapered 200m conical concrete pylon needle at x = -22m
  parts.push(makeCyl(2.8, 9.8, 198, 16, -22, 100, 0));
  // Iconic stainless-steel top cone finial
  parts.push(makeCone(2.6, 12, 16, -22, 204, 0));

  // Printable stay-cable harp fans anchored inside pylon & deck
  const pylonTop = new THREE.Vector3(-22, 182, 0);
  const pylonMid = new THREE.Vector3(-22, 152, 0);
  for (const xOff of [40, 75, 110, 145, 175]) {
    parts.push(makeStrut(pylonTop, new THREE.Vector3(-22 + xOff, 21, 0), 2.2));
    parts.push(makeStrut(pylonMid, new THREE.Vector3(-22 + xOff * 0.72, 21, 0), 2.0));
  }
  for (const xOff of [35, 68, 100, 132]) {
    parts.push(makeStrut(pylonTop, new THREE.Vector3(-22 - xOff, 21, 0), 2.2));
    parts.push(makeStrut(pylonMid, new THREE.Vector3(-22 - xOff * 0.75, 21, 0), 2.0));
  }

  return mergeBufferGeometries(parts);
}

/**
 * 4. STARI MOST (Mostar — Ottoman humped single-arch stone bridge + Halebija & Tara towers)
 */
function buildStariMostMeters() {
  const parts = [];
  const half = 15.5;
  const segs = 22;
  const shape = new THREE.Shape();
  shape.moveTo(-half - 5, 0);
  shape.lineTo(-half - 5, 17);
  shape.lineTo(0, 21.5);
  shape.lineTo(half + 5, 17);
  shape.lineTo(half + 5, 0);
  shape.lineTo(half, 0);
  for (let i = 0; i <= segs; i++) {
    const ang = (i / segs) * Math.PI;
    shape.lineTo(Math.cos(ang) * half, Math.sin(ang) * 16.5);
  }
  shape.lineTo(-half, 0);
  shape.closePath();

  const arch = new THREE.ExtrudeGeometry(shape, { depth: 4.8, bevelEnabled: false, curveSegments: 1, steps: 1 });
  arch.translate(0, 0, -2.4);
  parts.push(arch);

  // Flanking stone fortified towers (Tara & Halebija)
  parts.push(makeBox(9, 27, 9, -24, 13.5, 2));
  parts.push(makeCone(6.5, 5.5, 4, -24, 29.5, 2, Math.PI / 4));
  parts.push(makeBox(10, 29, 10, 25, 14.5, -2));
  parts.push(makeCone(7.2, 6.0, 4, 25, 31.8, -2, Math.PI / 4));
  return mergeBufferGeometries(parts);
}

/**
 * 5. COLOSSEUM (Rome — iconic 189m x 156m elliptical 4-tier amphitheater with stepped ruined outer ring)
 */
function buildColosseumMeters() {
  const parts = [];
  const segs = 40;
  const aOut = 94.5;
  const bOut = 78.0;

  // Arena floor & hypogeum ribs
  const arena = makeCyl(1, 1, 5, 28, 0, 2.5, 0);
  arena.scale(48, 1, 34);
  parts.push(arena);

  // Inner stepped cavea seating bowl (3 concentric rings)
  for (const [rx, rz, yTop] of [
    [60, 46, 13],
    [71, 56, 22],
    [82, 67, 32],
  ]) {
    const ring = buildEllipticalRingSolid(rx, rz, rx - 11, rz - 10, 0, yTop, segs);
    parts.push(ring);
  }

  // Outer 4-tier facade wall (full 48m on northern semicircle, iconic lower 33m ruined tier on south half)
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const ang = (t + 0.5 / segs) * Math.PI * 2;
    const isIntactNorth = Math.sin(ang) >= -0.15;
    const h = isIntactNorth ? 48.5 : 33.5;
    const arcLen = ((Math.PI * 2 * aOut) / segs) * 1.16;
    const px = Math.cos(ang) * (aOut - 4.5);
    const pz = -Math.sin(ang) * (bOut - 4.5);
    const tangentAngle = Math.atan2(-Math.cos(ang) * bOut, -Math.sin(ang) * aOut);
    parts.push(makeBox(arcLen, h, 8.5, px, h * 0.5, pz, tangentAngle));
    // Classical pilaster rib on exterior face
    parts.push(makeBox(2.2, h + 1.0, 2.2, Math.cos(ang) * aOut, h * 0.5, -Math.sin(ang) * bOut, tangentAngle));
  }
  return mergeBufferGeometries(parts);
}

function buildEllipticalRingSolid(rxOut, rzOut, rxIn, rzIn, yBot, yTop, segs = 32) {
  const positions = [];
  const pushTri = (a, b, c) => positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);

    const ob0 = [rxOut * c0, yBot, -rzOut * s0];
    const ob1 = [rxOut * c1, yBot, -rzOut * s1];
    const ot0 = [rxOut * c0, yTop, -rzOut * s0];
    const ot1 = [rxOut * c1, yTop, -rzOut * s1];

    const ib0 = [rxIn * c0, yBot, -rzIn * s0];
    const ib1 = [rxIn * c1, yBot, -rzIn * s1];
    const it0 = [rxIn * c0, yTop, -rzIn * s0];
    const it1 = [rxIn * c1, yTop, -rzIn * s1];

    // Outer face
    pushTri(ob0, ob1, ot1);
    pushTri(ob0, ot1, ot0);
    // Inner face (facing center)
    pushTri(ib1, ib0, it0);
    pushTri(ib1, it0, it1);
    // Top cap
    pushTri(ot0, ot1, it1);
    pushTri(ot0, it1, it0);
    // Bottom cap
    pushTri(ib0, ib1, ob1);
    pushTri(ib0, ob1, ob0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return g;
}

/**
 * 6. SAGRADA FAMILIA (Barcelona — 18-spire basilica rising to 172.5m Tower of Jesus Christ)
 */
function buildSagradaFamiliaMeters() {
  const parts = [];
  // Cruciform basilica body
  parts.push(makeBox(52, 42, 92, 0, 21, 0));
  parts.push(makeBox(74, 42, 34, 0, 21, 0));
  parts.push(makeBox(26, 52, 26, 0, 26, 0));

  // Nativity & Passion facade bell spires (4 each = 8 spires ~102m)
  for (const sx of [-1, 1]) {
    for (const dz of [-15, -5.5, 5.5, 15]) {
      const h = Math.abs(dz) < 8 ? 108 : 98;
      parts.push(makeCyl(2.2, 4.4, h, 8, sx * 36, h * 0.5, dz));
      parts.push(makeCone(2.6, 10, 8, sx * 36, h + 4.5, dz));
    }
  }
  // Four Evangelist towers around crossing (~135m)
  for (const [ex, ez] of [
    [-16, -16],
    [16, -16],
    [-16, 16],
    [16, 16],
  ]) {
    parts.push(makeCyl(3.0, 5.5, 130, 8, ex, 65, ez));
    parts.push(makeCone(3.5, 12, 8, ex, 135, ez));
  }
  // Virgin Mary tower (north apse ~138m)
  parts.push(makeCyl(5.5, 8.5, 122, 12, 0, 61, -30));
  parts.push(makeCone(5.8, 18, 12, 0, 130, -30));
  // Central 172.5m Tower of Jesus Christ + crown cross
  parts.push(makeCyl(7.5, 13.5, 140, 12, 0, 70, 0));
  parts.push(makeCone(7.6, 22, 12, 0, 150, 0));
  parts.push(...makeCross(14, 0, 160, 0));
  return mergeBufferGeometries(parts);
}

/**
 * 7. BIG BEN / ELIZABETH TOWER (London — 96m Neo-Gothic clock tower)
 */
function buildBigBenMeters() {
  const parts = [];
  parts.push(makeBox(15, 58, 15, 0, 29, 0));
  // Projecting clock housing tier
  parts.push(makeBox(17.5, 14, 17.5, 0, 62, 0));
  parts.push(makeBox(18.5, 2.2, 18.5, 0, 69.5, 0));
  // Open-look cast-iron lantern belfry & steep Gothic spire
  parts.push(makeBox(13, 10, 13, 0, 75, 0));
  parts.push(makeCone(9.0, 22, 4, 0, 90, 0, Math.PI / 4));
  parts.push(makeCyl(0.8, 1.4, 7, 8, 0, 102, 0));
  return mergeBufferGeometries(parts);
}

/**
 * 8. LEANING TOWER OF PISA (57m 8-story marble cylinder tilted 4.2 deg)
 */
function buildPisaTowerMeters() {
  const parts = [];
  parts.push(makeCyl(8.6, 9.2, 5.5, 24, 0, 2.75, 0));
  for (let i = 0; i < 6; i++) {
    const y = 7.5 + i * 6.8;
    parts.push(makeCyl(7.8, 8.0, 5.4, 24, 0, y, 0));
    parts.push(makeCyl(8.3, 8.3, 1.2, 24, 0, y + 3.1, 0));
  }
  // Recessed top belfry
  parts.push(makeCyl(5.8, 6.2, 8.0, 20, 0, 51.5, 0));
  parts.push(makeCyl(6.4, 6.4, 1.2, 20, 0, 55.8, 0));
  const merged = mergeBufferGeometries(parts);
  // Real-world ~4-degree lean toward south
  if (merged) {
    merged.rotateZ((-4.2 * Math.PI) / 180);
    merged.translate(0, -0.5, 0);
  }
  return merged;
}

/**
 * 9. BRANDENBURGER TOR (Berlin — 12 Doric columns, entablature & Quadriga)
 */
function buildBrandenburgGateMeters() {
  const parts = [];
  // Stepped stone base plinths
  parts.push(makeBox(65, 2.5, 16, 0, 1.25, 0));
  // 6 columns front + 6 columns back (forming 5 passages)
  for (const x of [-25, -15, -5, 5, 15, 25]) {
    for (const z of [-4.2, 4.2]) {
      parts.push(makeCyl(1.4, 1.75, 14, 12, x, 9.5, z));
    }
    // Cross pier beam tying front & back columns
    parts.push(makeBox(3.4, 14, 10, x, 9.5, 0));
  }
  // Classical entablature & attic
  parts.push(makeBox(66, 4.2, 16, 0, 18.2, 0));
  parts.push(makeBox(26, 4.5, 12, 0, 22.3, 0));
  // Quadriga sculpture plinth + silhouette
  parts.push(makeBox(10, 4.2, 7.5, 0, 26.2, 0));
  return mergeBufferGeometries(parts);
}

/**
 * 10. CAMPANILE DI SAN MARCO (Venice — 98.6m bell tower)
 */
function buildVeniceCampanileMeters() {
  const parts = [];
  parts.push(makeBox(13, 52, 13, 0, 26, 0));
  parts.push(makeBox(14.5, 2.2, 14.5, 0, 52.5, 0));
  // Open-loggia belfry with 4 corner piers
  for (const sx of [-4.8, 4.8]) {
    for (const sz of [-4.8, 4.8]) {
      parts.push(makeBox(2.8, 12, 2.8, sx, 59, sz));
    }
  }
  parts.push(makeBox(14.2, 2.5, 14.2, 0, 65.5, 0));
  parts.push(makeBox(12.2, 8.5, 12.2, 0, 70.5, 0));
  parts.push(makeCone(8.2, 24, 4, 0, 86, 0, Math.PI / 4));
  return mergeBufferGeometries(parts);
}

/**
 * 11. BASILICA DI SAN MARCO (Venice — 5-dome Byzantine cathedral)
 */
function buildVeniceBasilicaMeters() {
  const parts = [];
  parts.push(makeBox(54, 16, 44, 0, 8, 0));
  parts.push(makeBox(14, 14, 48, -24, 7, 0));
  for (const [dx, dz, r, h] of [
    [0, 0, 10.5, 11],
    [-17, 0, 7.5, 8.5],
    [17, 0, 7.5, 8.5],
    [0, -14, 7.5, 8.5],
    [0, 14, 7.5, 8.5],
  ]) {
    parts.push(makeCyl(r * 0.96, r, 5, 16, dx, 18, dz));
    parts.push(makeOnionDome(r * 0.95, h, dx, 20, dz, 18));
    parts.push(...makeCross(3.5, dx, 20 + h, dz));
  }
  return mergeBufferGeometries(parts);
}

/**
 * 12. EMPIRE STATE BUILDING (New York — 443m Art Deco stepped limestone tower)
 */
function buildEmpireStateMeters() {
  const parts = [];
  parts.push(makeBox(124, 24, 62, 0, 12, 0));
  parts.push(makeBox(92, 64, 52, 0, 56, 0));
  parts.push(makeBox(56, 155, 42, 0, 165, 0));
  parts.push(makeBox(42, 95, 32, 0, 285, 0));
  parts.push(makeBox(30, 38, 24, 0, 350, 0));
  parts.push(makeCyl(7.5, 10.5, 34, 16, 0, 384, 0));
  parts.push(makeCyl(1.5, 3.8, 44, 10, 0, 422, 0));
  return mergeBufferGeometries(parts);
}

/**
 * 13. STATUE OF LIBERTY (New York — star fort base + pedestal + torch-bearing figure)
 */
function buildStatueOfLibertyMeters() {
  const parts = [];
  // 11-pointed Fort Wood star base approximation (two rotated star boxes + podium)
  for (let i = 0; i < 6; i++) {
    parts.push(makeBox(68, 9, 32, 0, 4.5, 0, (i * Math.PI) / 6));
  }
  // Pedestal base & shaft
  parts.push(makeBox(28, 12, 28, 0, 14, 0));
  parts.push(makeBox(20, 26, 20, 0, 32, 0));
  parts.push(makeBox(22, 4, 22, 0, 46, 0));
  // Draped figure + crown + raised right arm & torch
  parts.push(makeCyl(5.5, 9.0, 28, 14, 0, 61, 0));
  parts.push(makeDome(4.2, 4.5, 4.2, 0, 76, 0, 14));
  parts.push(makeStrut(new THREE.Vector3(3.5, 70, 0), new THREE.Vector3(6.5, 90, 2), 2.8));
  parts.push(makeCone(2.6, 5.5, 10, 6.5, 92, 2));
  return mergeBufferGeometries(parts);
}

/**
 * 14. BURJ KHALIFA (Dubai — 828m Y-wing spiraling mega-tower)
 */
function buildBurjKhalifaMeters() {
  const parts = [];
  // Podium
  parts.push(makeCyl(62, 68, 24, 12, 0, 12, 0));
  // 18 spiraling setback tiers along 3 Y-wings (120 degrees apart)
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const y0 = 20 + i * 33;
    const tierH = 38;
    const armLen = Math.max(8, 66 * Math.pow(1 - t, 1.35));
    const armW = Math.max(5.5, 20 * (1 - t * 0.72));
    // Central core
    parts.push(makeCyl(armW * 0.65, armW * 0.72, tierH, 12, 0, y0 + tierH * 0.5, 0));
    // 3 Y-wings
    for (let w = 0; w < 3; w++) {
      const ang = (w * Math.PI * 2) / 3 + (i % 3) * 0.04;
      const cx = Math.cos(ang) * (armLen * 0.48);
      const cz = Math.sin(ang) * (armLen * 0.48);
      parts.push(makeBox(armLen, tierH, armW, cx, y0 + tierH * 0.5, cz, -ang));
    }
  }
  // Telescopic spire to 828m
  parts.push(makeCyl(4.2, 8.0, 105, 12, 0, 665, 0));
  parts.push(makeCyl(1.4, 4.2, 115, 10, 0, 770, 0));
  return mergeBufferGeometries(parts);
}

/**
 * 15. SYDNEY OPERA HOUSE (Sydney — monumental podium + interlocking spherical sail vaults)
 */
function buildSydneyOperaHouseMeters() {
  const parts = [];
  parts.push(makeBox(92, 11, 148, 0, 5.5, 0));
  parts.push(makeBox(74, 5, 128, 0, 13, 0));

  const addSailShell = (x, z, w, h, d, leanX) => {
    const sail = new THREE.SphereGeometry(1, 14, 12, 0, Math.PI, 0, Math.PI * 0.68);
    sail.scale(w, h, d);
    sail.rotateX(-leanX);
    sail.translate(x, 14, z);
    parts.push(sail);
    // Solid wedge base closure so every sail prints cleanly
    parts.push(makeBox(w * 1.3, 6, d * 1.1, x, 15, z));
  };

  for (const zCluster of [-36, 18]) {
    addSailShell(-14, zCluster - 14, 15, 36, 16, 0.22);
    addSailShell(-14, zCluster + 2, 18, 46, 19, 0.16);
    addSailShell(-14, zCluster + 20, 14, 30, 15, -0.2);
    addSailShell(15, zCluster - 8, 14, 34, 15, 0.2);
    addSailShell(15, zCluster + 10, 16, 41, 17, -0.18);
  }
  return mergeBufferGeometries(parts);
}

/**
 * 16. TAJ MAHAL (Agra — marble plinth, 4 minarets, mausoleum & monumental onion dome)
 */
function buildTajMahalMeters() {
  const parts = [];
  // Raised plinth
  parts.push(makeBox(96, 7.5, 96, 0, 3.75, 0));
  // 4 corner minarets
  for (const sx of [-42, 42]) {
    for (const sz of [-42, 42]) {
      parts.push(makeCyl(2.4, 3.4, 38, 12, sx, 26, sz));
      parts.push(makeOnionDome(2.6, 5.2, sx, 44.5, sz, 12));
    }
  }
  // Central chamfered mausoleum
  parts.push(makeBox(56, 30, 56, 0, 22.5, 0));
  parts.push(makeCyl(36, 36, 30, 8, 0, 22.5, 0));
  // Pishtaq arched entrance wings
  parts.push(makeBox(26, 34, 60, 0, 24.5, 0));
  parts.push(makeBox(60, 34, 26, 0, 24.5, 0));
  // 4 corner roof chhatris
  for (const sx of [-18, 18]) {
    for (const sz of [-18, 18]) {
      parts.push(makeCyl(4.2, 4.2, 6, 10, sx, 40, sz));
      parts.push(makeOnionDome(4.6, 7.2, sx, 42.5, sz, 12));
    }
  }
  // Monumental central drum + onion dome + finial
  parts.push(makeCyl(13.5, 14.0, 11, 24, 0, 42.5, 0));
  parts.push(makeOnionDome(14.5, 24, 0, 47.5, 0, 24));
  parts.push(makeCone(1.2, 9, 8, 0, 74, 0));
  return mergeBufferGeometries(parts);
}

/**
 * 17. PARTHENON (Athens — stepped stylobate + 8x17 Doric columns + pediment roof)
 */
function buildParthenonMeters() {
  const parts = [];
  parts.push(makeBox(34, 3.5, 72, 0, 1.75, 0));
  parts.push(makeBox(22, 11, 56, 0, 9.0, 0));
  for (let ix = 0; ix < 8; ix++) {
    const x = -13.5 + (ix / 7) * 27;
    for (let iz = 0; iz < 17; iz++) {
      if (ix > 0 && ix < 7 && iz > 0 && iz < 16) continue;
      const z = -33 + (iz / 16) * 66;
      parts.push(makeCyl(0.82, 1.0, 11, 10, x, 9.0, z));
    }
  }
  parts.push(makeBox(32, 2.8, 70, 0, 15.8, 0));
  const roof = new THREE.CylinderGeometry(16.5, 16.5, 70, 3);
  roof.rotateX(Math.PI / 2);
  roof.scale(1, 0.34, 1);
  roof.translate(0, 19.6, 0);
  parts.push(roof);
  return mergeBufferGeometries(parts);
}

/**
 * 18. PETROVARADINSKI SAT ("Pijani sat", Petrovaradinska tvrđava, Novi Sad)
 */
function buildPetrovaradinSatMeters() {
  const parts = [];
  parts.push(makeBox(9.5, 4.5, 9.5, 0, 2.25, 0));
  parts.push(makeBox(6.8, 12.5, 6.8, 0, 10.5, 0));
  parts.push(makeBox(7.8, 1.6, 7.8, 0, 17.2, 0));
  parts.push(makeOnionDome(4.0, 6.5, 0, 17.8, 0, 14));
  parts.push(makeCone(0.9, 4.2, 8, 0, 25.8, 0));
  return mergeBufferGeometries(parts);
}

export const WORLD_LANDMARKS = [
  {
    id: 'ponte-luis-i',
    name: 'Ponte Dom Luís I (Porto)',
    lat: 41.14017,
    lon: -8.60952,
    rotationDeg: 102,
    clearRadiusMeters: 42,
    isBridge: true,
    bridgeHalfLenM: 205,
    bridgeHalfWidM: 24,
    buildMeters: buildPonteLuisIMeters,
  },
  {
    id: 'tower-bridge',
    name: 'Tower Bridge (London)',
    lat: 51.505584,
    lon: -0.075286,
    rotationDeg: 70,
    clearRadiusMeters: 42,
    isBridge: true,
    bridgeHalfLenM: 160,
    bridgeHalfWidM: 24,
    buildMeters: buildTowerBridgeMeters,
  },
  {
    id: 'most-na-adi',
    name: 'Most na Adi (Beograd)',
    lat: 44.794980,
    lon: 20.426296,
    rotationDeg: 96,
    clearRadiusMeters: 34,
    isBridge: true,
    bridgeHalfLenM: 225,
    bridgeHalfWidM: 32,
    buildMeters: buildMostNaAdiMeters,
  },
  {
    id: 'stari-most-mostar',
    name: 'Stari most (Mostar)',
    lat: 43.337262,
    lon: 17.815029,
    rotationDeg: 8,
    clearRadiusMeters: 20,
    isBridge: true,
    bridgeHalfLenM: 32,
    bridgeHalfWidM: 12,
    buildMeters: buildStariMostMeters,
  },
  {
    id: 'colosseum',
    name: 'Colosseo (Rim)',
    lat: 41.890210,
    lon: 12.492231,
    rotationDeg: -10,
    clearRadiusMeters: 98,
    buildMeters: buildColosseumMeters,
  },
  {
    id: 'sagrada-familia',
    name: 'Sagrada Família (Barselona)',
    lat: 41.403592,
    lon: 2.174349,
    rotationDeg: 45,
    clearRadiusMeters: 56,
    buildMeters: buildSagradaFamiliaMeters,
  },
  {
    id: 'big-ben',
    name: 'Big Ben / Elizabeth Tower',
    lat: 51.500712,
    lon: -0.124552,
    rotationDeg: 10,
    clearRadiusMeters: 16,
    buildMeters: buildBigBenMeters,
  },
  {
    id: 'pisa-tower',
    name: 'Krivi toranj u Pizi',
    lat: 43.723009,
    lon: 10.396637,
    rotationDeg: 0,
    clearRadiusMeters: 14,
    buildMeters: buildPisaTowerMeters,
  },
  {
    id: 'brandenburg-gate',
    name: 'Brandenburška kapija',
    lat: 52.516276,
    lon: 13.377705,
    rotationDeg: 102,
    clearRadiusMeters: 36,
    buildMeters: buildBrandenburgGateMeters,
  },
  {
    id: 'venice-campanile',
    name: 'Campanile di San Marco',
    lat: 45.434064,
    lon: 12.339015,
    rotationDeg: -26,
    clearRadiusMeters: 14,
    buildMeters: buildVeniceCampanileMeters,
  },
  {
    id: 'venice-basilica',
    name: 'Basilica di San Marco',
    lat: 45.434544,
    lon: 12.339686,
    rotationDeg: -38,
    clearRadiusMeters: 42,
    buildMeters: buildVeniceBasilicaMeters,
  },
  {
    id: 'empire-state',
    name: 'Empire State Building',
    lat: 40.748524,
    lon: -73.986038,
    rotationDeg: -29,
    clearRadiusMeters: 62,
    buildMeters: buildEmpireStateMeters,
  },
  {
    id: 'statue-of-liberty',
    name: 'Kip slobode (NYC)',
    lat: 40.689327,
    lon: -74.044587,
    rotationDeg: -63,
    clearRadiusMeters: 48,
    buildMeters: buildStatueOfLibertyMeters,
  },
  {
    id: 'burj-khalifa',
    name: 'Burj Khalifa (Dubai)',
    lat: 25.197220,
    lon: 55.274155,
    rotationDeg: 47,
    clearRadiusMeters: 78,
    buildMeters: buildBurjKhalifaMeters,
  },
  {
    id: 'sydney-opera-house',
    name: 'Sydney Opera House',
    lat: -33.856784,
    lon: 151.215297,
    rotationDeg: -12,
    clearRadiusMeters: 82,
    buildMeters: buildSydneyOperaHouseMeters,
  },
  {
    id: 'taj-mahal',
    name: 'Taj Mahal (Agra)',
    lat: 27.174990,
    lon: 78.042078,
    rotationDeg: 0,
    clearRadiusMeters: 58,
    buildMeters: buildTajMahalMeters,
  },
  {
    id: 'parthenon',
    name: 'Partenon (Atina)',
    lat: 37.971548,
    lon: 23.726690,
    rotationDeg: 13,
    clearRadiusMeters: 42,
    buildMeters: buildParthenonMeters,
  },
  {
    id: 'petrovaradin-sat',
    name: 'Petrovaradinski sat',
    lat: 45.253512,
    lon: 19.861268,
    rotationDeg: -41,
    clearRadiusMeters: 10,
    buildMeters: buildPetrovaradinSatMeters,
  },
];
