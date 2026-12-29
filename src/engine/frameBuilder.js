import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Normalize a BufferGeometry for clean non-indexed merging with consistent position & normal attributes.
 */
function prepareForMerge(geom) {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  return g;
}

/**
 * Extrude a CCW 2D profile defined in (Y, Z) along world X from xStart to xEnd.
 * Determinant = +1 (preserves outward triangle winding).
 */
function extrudeProfileAlongX(pointsYZ, xStart, xEnd) {
  const shape = new THREE.Shape();
  shape.moveTo(pointsYZ[0][0], pointsYZ[0][1]);
  for (let i = 1; i < pointsYZ.length; i++) {
    shape.lineTo(pointsYZ[i][0], pointsYZ[i][1]);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: xEnd - xStart,
    bevelEnabled: false,
    steps: 1,
  });

  // (sx, sy, sz) -> (sz + xStart, sx, sy)
  const m = new THREE.Matrix4().set(
    0, 0, 1, xStart,
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 0, 1
  );
  geom.applyMatrix4(m);
  return prepareForMerge(geom);
}

/**
 * Extrude a CCW 2D profile defined in (Z, X) along world Y from yStart to yEnd.
 * Determinant = +1 (preserves outward triangle winding).
 */
function extrudeProfileAlongY(pointsZX, yStart, yEnd) {
  const shape = new THREE.Shape();
  shape.moveTo(pointsZX[0][0], pointsZX[0][1]);
  for (let i = 1; i < pointsZX.length; i++) {
    shape.lineTo(pointsZX[i][0], pointsZX[i][1]);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: yEnd - yStart,
    bevelEnabled: false,
    steps: 1,
  });

  // (sx, sy, sz) -> (sy, sz + yStart, sx)
  const m = new THREE.Matrix4().set(
    0, 1, 0, 0,
    0, 0, 1, yStart,
    1, 0, 0, 0,
    0, 0, 0, 1
  );
  geom.applyMatrix4(m);
  return prepareForMerge(geom);
}

/**
 * Build a sleek, zero-support, 100% watertight 3D-printable gallery shadow-box frame
 * for MAKETA reliefs (Z-up, flat back at Z=0, centered at X=0, Y=0).
 *
 * Defaults tailored for 180 x 180 mm net relief on Bambu Lab A1 (256 x 256 mm plate):
 * - Inner cavity: 181.2 x 181.2 mm (+0.6 mm clearance per side)
 * - Outer size:   205.2 x 205.2 x 16.0 mm (12 mm architectural border, stands upright on desk)
 * - Solid integrated backplate: 2.2 mm thick (no HDF cutting needed)
 * - Front bevel:  1.2 mm 45-degree gallery chamfer
 * - Wall mount:   28 mm wide self-leveling 45-degree undercut slot on top rear wall (no supports!)
 */
export function buildPrintableFrameMesh(options = {}) {
  const {
    innerSizeMm = 180,
    clearanceMm = 1.2,
    borderMm = 12.0,
    totalHeightMm = 16.0,
    backThicknessMm = 2.2,
    chamferMm = 1.2,
    hangSlotWidthMm = 28.0,
  } = options;

  const cavityMm = innerSizeMm + clearanceMm;
  const innerHalf = cavityMm / 2;
  const outerHalf = innerHalf + borderMm;
  const H = totalHeightMm;
  const c = Math.min(chamferMm, borderMm * 0.3, H * 0.25);
  const slotHalf = Math.min(hangSlotWidthMm / 2, innerHalf - 20);
  const ov = 0.1; // tiny overlap at joints for guaranteed watertight boolean union in slicer

  const parts = [];

  // 1. Bottom bar (full width, Y in [-outerHalf, -innerHalf]) — CCW in (Y, Z)
  const bottomProfileYZ = [
    [-outerHalf, 0],
    [-innerHalf, 0],
    [-innerHalf, H - c],
    [-innerHalf - c, H],
    [-outerHalf + c, H],
    [-outerHalf, H - c],
  ];
  parts.push(extrudeProfileAlongX(bottomProfileYZ, -outerHalf, outerHalf));

  // 2. Left bar (X in [-outerHalf, -innerHalf], Y in [-innerHalf-ov, innerHalf+ov]) — CCW in (Z, X)
  const leftProfileZX = [
    [0, -outerHalf],
    [H - c, -outerHalf],
    [H, -outerHalf + c],
    [H, -innerHalf - c],
    [H - c, -innerHalf],
    [0, -innerHalf],
  ];
  parts.push(extrudeProfileAlongY(leftProfileZX, -innerHalf - ov, innerHalf + ov));

  // 3. Right bar (X in [innerHalf, outerHalf], Y in [-innerHalf-ov, innerHalf+ov]) — CCW in (Z, X)
  const rightProfileZX = [
    [0, innerHalf],
    [H - c, innerHalf],
    [H, innerHalf + c],
    [H, outerHalf - c],
    [H - c, outerHalf],
    [0, outerHalf],
  ];
  parts.push(extrudeProfileAlongY(rightProfileZX, -innerHalf - ov, innerHalf + ov));

  // 4. Top bar (full width, Y in [innerHalf, outerHalf]), split into 3 segments around 28mm wall-mount slot
  const topSolidProfileYZ = [
    [innerHalf, 0],
    [outerHalf, 0],
    [outerHalf, H - c],
    [outerHalf - c, H],
    [innerHalf + c, H],
    [innerHalf, H - c],
  ];

  // 4a. Left solid top segment
  parts.push(extrudeProfileAlongX(topSolidProfileYZ, -outerHalf, -slotHalf + 0.05));
  // 4b. Right solid top segment
  parts.push(extrudeProfileAlongX(topSolidProfileYZ, slotHalf - 0.05, outerHalf));

  // 4c. Center top segment with 45-degree undercut wall-mount slot (zero supports!)
  const yInnerWall = innerHalf + 1.4; // solid barrier from maketa cavity
  const yEntryTop = yInnerWall + 5.6; // rear slot entry opening (5.6 mm tall)
  const yUndercutTop = outerHalf - 2.4; // solid outer top rim (2.4 mm thick)
  const zRamp = Math.max(1.2, yUndercutTop - yEntryTop); // 45° overhang ramp
  const zPocketTop = 5.8; // pocket depth leaving ~10.2 mm solid front rim

  const topSlotProfileYZ = [
    [innerHalf, 0],
    [yInnerWall, 0],
    [yInnerWall, zPocketTop],
    [yUndercutTop, zPocketTop],
    [yUndercutTop, zRamp],
    [yEntryTop, 0],
    [outerHalf, 0],
    [outerHalf, H - c],
    [outerHalf - c, H],
    [innerHalf + c, H],
    [innerHalf, H - c],
  ];
  parts.push(extrudeProfileAlongX(topSlotProfileYZ, -slotHalf, slotHalf));

  // 5. Integrated solid backplate (Z in [0, backThicknessMm], overlaps 0.2 mm into all 4 walls)
  const backPlate = new THREE.BoxGeometry(cavityMm + 0.4, cavityMm + 0.4, backThicknessMm);
  backPlate.translate(0, 0, backThicknessMm / 2);
  parts.push(prepareForMerge(backPlate));

  const merged = mergeGeometries(parts, false);
  if (!merged) {
    throw new Error('Spajanje geometrije 3D rama nije uspelo.');
  }

  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cy = (bb.min.y + bb.max.y) / 2;
  merged.translate(-cx, -cy, -bb.min.z);
  merged.computeBoundingBox();
  merged.computeVertexNormals();

  const fb = merged.boundingBox;
  const dimensionsMm = {
    x: Number((fb.max.x - fb.min.x).toFixed(2)),
    y: Number((fb.max.y - fb.min.y).toFixed(2)),
    z: Number((fb.max.z - fb.min.z).toFixed(2)),
  };
  const triangleCount = Math.floor(merged.attributes.position.count / 3);

  return {
    mesh: new THREE.Mesh(merged),
    dimensionsMm,
    innerCavityMm: Number(cavityMm.toFixed(2)),
    triangleCount,
  };
}

/**
 * Create an axis-aligned box spanning [x0, x1] x [y0, y1] x [z0, z1], prepared for merging.
 */
function makeBox(x0, x1, y0, y1, z0, z1) {
  const geom = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geom.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return prepareForMerge(geom);
}

/**
 * Build a 100% watertight, 1-piece hollow square ring from Z=z0 to Z=z1 with optional
 * 45° top chamfer on both outer and inner edges (seamless mitered corners, zero overlaps).
 */
function buildChamferedRingZ(outerHalf, innerHalf, z0, z1, chamfer = 0) {
  const o0 = outerHalf;
  const o1 = outerHalf - chamfer;
  const i0 = innerHalf;
  const i1 = innerHalf + chamfer;

  const OB = [
    [-o0, -o0, z0],
    [o0, -o0, z0],
    [o0, o0, z0],
    [-o0, o0, z0],
  ];
  const OT = [
    [-o1, -o1, z1],
    [o1, -o1, z1],
    [o1, o1, z1],
    [-o1, o1, z1],
  ];
  const IT = [
    [-i1, -i1, z1],
    [i1, -i1, z1],
    [i1, i1, z1],
    [-i1, i1, z1],
  ];
  const IB = [
    [-i0, -i0, z0],
    [i0, -i0, z0],
    [i0, i0, z0],
    [-i0, i0, z0],
  ];

  const pos = [];
  const pushTri = (a, b, c) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  for (let k = 0; k < 4; k++) {
    const n = (k + 1) % 4;
    // Outer face
    pushQuad(OB[k], OB[n], OT[n], OT[k]);
    // Top face
    pushQuad(OT[k], OT[n], IT[n], IT[k]);
    // Inner face
    pushQuad(IT[k], IT[n], IB[n], IB[k]);
    // Bottom face
    pushQuad(IB[k], IB[n], OB[n], OB[k]);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.computeVertexNormals();
  return prepareForMerge(geom);
}

/**
 * Build a fast, slim, zero-support, 100% watertight 3D-printable LED shadow-box gallery frame
 * for 180 x 180 mm MAKETA reliefs (Z-up, flat backplate at Z=0, centered at X=0, Y=0).
 *
 * Optimized for fast Bambu Lab A1 printing (with 0.24 mm layer height & 10% Lightning infill):
 * - Outer size:       199.2 x 199.2 x 20.0 mm (slim 9 mm border, 1.0 mm 45° front chamfer)
 * - Upper pocket:     181.2 x 181.2 x 12.1 mm (seats 0.6 mm white diffuser + blue paper + 180x180 relief on 4 mm ledge)
 * - Rear LED chamber: 173.2 x 173.2 x 6.5 mm below the diffuser (room for 5V COB LED strip + uniform diffusion)
 * - Bottom cable exit: 7.4 mm wide x 6.9 mm peaked 45° arch channel (zero supports!) exiting rear bottom wall
 * - Wall mount:       28 mm wide self-leveling 45° undercut slot on top rear wall (zero supports!)
 */
export function buildPrintableLedFrameMesh(options = {}) {
  const {
    innerSizeMm = 180,
    clearanceMm = 1.2,
    borderMm = 9.0,
    backThicknessMm = 1.4,
    ledPlenumDepthMm = 6.5,
    reliefPocketDepthMm = 12.1,
    ledgeWidthMm = 4.0,
    chamferMm = 1.0,
    hangSlotWidthMm = 28.0,
    cableWidthMm = 7.4,
    cableStraightHeightMm = 3.2,
  } = options;

  const cavityMm = innerSizeMm + clearanceMm; // 181.2
  const innerHalf = cavityMm / 2; // 90.6
  const ledInnerHalf = innerHalf - ledgeWidthMm; // 86.6 (4 mm supporting ledge per side)
  const outerHalf = innerHalf + borderMm; // 99.6
  const zShelf = backThicknessMm + ledPlenumDepthMm; // 7.9
  const H = zShelf + reliefPocketDepthMm; // 20.0
  const c = Math.min(chamferMm, borderMm * 0.3, reliefPocketDepthMm * 0.25);
  const slotHalf = Math.min(hangSlotWidthMm / 2, innerHalf - 20);
  const cableHalf = Math.min(cableWidthMm / 2, ledInnerHalf - 16);
  const cablePeakZ = Math.min(cableStraightHeightMm + cableHalf, zShelf - 0.8); // 45° roof, solid below zShelf

  const yInnerWall = innerHalf + 1.2; // 91.8 (solid wall behind relief pocket)
  const yEntryTop = yInnerWall + 4.2; // 96.0
  const yUndercutTop = outerHalf - 1.8; // 97.8
  const zRamp = Math.max(1.2, yUndercutTop - yEntryTop); // 1.8 mm 45° ramp
  const zPocketTop = 5.0;

  const parts = [];

  // Z-Layer 1 (Z = 0 .. backThicknessMm): Solid backplate sealing the LED chamber (zero overlap with walls)
  parts.push(makeBox(-ledInnerHalf, ledInnerHalf, -ledInnerHalf, ledInnerHalf, 0, backThicknessMm));

  // Z-Layer 2 (Z = 0 .. zShelf): Strictly non-overlapping perimeter ring (outerHalf outer, ledInnerHalf inner)
  parts.push(makeBox(-outerHalf, -ledInnerHalf, -ledInnerHalf, ledInnerHalf, 0, zShelf));
  parts.push(makeBox(ledInnerHalf, outerHalf, -ledInnerHalf, ledInnerHalf, 0, zShelf));

  // Top wall split around 28 mm rear hanger slot
  parts.push(makeBox(-outerHalf, -slotHalf, ledInnerHalf, outerHalf, 0, zShelf));
  parts.push(makeBox(slotHalf, outerHalf, ledInnerHalf, outerHalf, 0, zShelf));

  const topSlotYZ = [
    [ledInnerHalf, 0],
    [yInnerWall, 0],
    [yInnerWall, zPocketTop],
    [yUndercutTop, zPocketTop],
    [yUndercutTop, zRamp],
    [yEntryTop, 0],
    [outerHalf, 0],
    [outerHalf, zShelf],
    [ledInnerHalf, zShelf],
  ];
  parts.push(extrudeProfileAlongX(topSlotYZ, -slotHalf, slotHalf));

  // Bottom wall split around 45° support-free cable arch
  parts.push(makeBox(-outerHalf, -cableHalf, -outerHalf, -ledInnerHalf, 0, zShelf));
  parts.push(makeBox(cableHalf, outerHalf, -outerHalf, -ledInnerHalf, 0, zShelf));

  const cableArchZX = [
    [cableStraightHeightMm, -cableHalf],
    [zShelf, -cableHalf],
    [zShelf, cableHalf],
    [cableStraightHeightMm, cableHalf],
    [cablePeakZ, 0],
  ];
  parts.push(extrudeProfileAlongY(cableArchZX, -outerHalf, -ledInnerHalf));

  // Z-Layer 3 (Z = zShelf .. H - c): Seamless 1-piece upper pocket ring (zero corner joints/overlaps)
  parts.push(buildChamferedRingZ(outerHalf, innerHalf, zShelf, H - c, 0));

  // Z-Layer 4 (Z = H - c .. H): Seamless 1-piece 45° mitered top bevel ring
  if (c > 0) {
    parts.push(buildChamferedRingZ(outerHalf, innerHalf, H - c, H, c));
  }

  const merged = mergeGeometries(parts, false);
  if (!merged) {
    throw new Error('Spajanje geometrije LED 3D rama nije uspelo.');
  }

  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cy = (bb.min.y + bb.max.y) / 2;
  merged.translate(-cx, -cy, -bb.min.z);
  merged.computeBoundingBox();
  merged.computeVertexNormals();

  const fb = merged.boundingBox;
  const dimensionsMm = {
    x: Number((fb.max.x - fb.min.x).toFixed(2)),
    y: Number((fb.max.y - fb.min.y).toFixed(2)),
    z: Number((fb.max.z - fb.min.z).toFixed(2)),
  };
  const triangleCount = Math.floor(merged.attributes.position.count / 3);

  return {
    mesh: new THREE.Mesh(merged),
    dimensionsMm,
    innerCavityMm: Number(cavityMm.toFixed(2)),
    ledChamberMm: {
      width: Number((ledInnerHalf * 2).toFixed(2)),
      depth: Number(ledPlenumDepthMm.toFixed(2)),
    },
    triangleCount,
  };
}

/**
 * Build a flat, thin white PLA diffuser plate that rests on the LED frame's 4 mm inner ledge.
 * Supports the sky-blue river paper 100% evenly across its center and diffuses LED light without hotspots.
 */
export function buildDiffuserPlateMesh(options = {}) {
  const {
    innerSizeMm = 180,
    clearanceMm = 0.4,
    thicknessMm = 0.6,
  } = options;

  const plateSizeMm = innerSizeMm + clearanceMm; // 180.4 mm (fits cleanly inside 181.2 mm cavity)
  const raw = new THREE.BoxGeometry(plateSizeMm, plateSizeMm, thicknessMm);
  raw.translate(0, 0, thicknessMm / 2);
  const geom = prepareForMerge(raw);
  geom.computeBoundingBox();
  geom.computeVertexNormals();

  const fb = geom.boundingBox;
  return {
    mesh: new THREE.Mesh(geom),
    dimensionsMm: {
      x: Number((fb.max.x - fb.min.x).toFixed(2)),
      y: Number((fb.max.y - fb.min.y).toFixed(2)),
      z: Number((fb.max.z - fb.min.z).toFixed(2)),
    },
    triangleCount: Math.floor(geom.attributes.position.count / 3),
  };
}

/**
 * Ultra-fast 1-piece prototype LED frame WITH FULL SOLID BACKPLATE for 180 x 180 mm reliefs.
 * Designed for < 1 hour white PLA testing on Bambu Lab A1:
 * - Outer size:        189.2 x 189.2 x 13.06 mm (slim 4 mm border)
 * - Solid backplate:   0.56 mm (2 solid layers, flat at Z=0)
 * - Rear LED chamber:  175.2 x 175.2 x 5.0 mm (fits 5V COB LED strip inside walls/backplate)
 * - Upper pocket:      181.2 x 181.2 x 7.5 mm (relief + blue paper rest on 3 mm inner ledge)
 * - Wall mount:        24 mm wide self-leveling 45° undercut slot on top rear wall (zero supports!)
 * - Bottom cable exit: 7.0 mm wide x 5.0 mm peaked 45° arch (zero supports!)
 */
export function buildPrototypeLedFrameMesh(options = {}) {
  const {
    innerSizeMm = 180,
    clearanceMm = 1.2,
    borderMm = 4.0,
    backThicknessMm = 0.56,
    ledPlenumDepthMm = 5.0,
    reliefPocketDepthMm = 7.5,
    ledgeWidthMm = 3.0,
    chamferMm = 0.6,
    hangSlotWidthMm = 24.0,
    cableWidthMm = 7.0,
    cableStraightHeightMm = 1.6,
  } = options;

  const cavityMm = innerSizeMm + clearanceMm; // 181.2
  const innerHalf = cavityMm / 2; // 90.6
  const ledInnerHalf = innerHalf - ledgeWidthMm; // 87.6 (3 mm ledge per side)
  const outerHalf = innerHalf + borderMm; // 94.6
  const zShelf = backThicknessMm + ledPlenumDepthMm; // 5.56
  const H = zShelf + reliefPocketDepthMm; // 13.06
  const c = Math.min(chamferMm, borderMm * 0.25, reliefPocketDepthMm * 0.2);
  const slotHalf = Math.min(hangSlotWidthMm / 2, innerHalf - 20);
  const cableHalf = Math.min(cableWidthMm / 2, ledInnerHalf - 16);
  const cablePeakZ = Math.min(cableStraightHeightMm + cableHalf, zShelf - 0.56); // 5.0 mm (< 5.56 mm)

  const topWallThick = outerHalf - ledInnerHalf;
  const innerWallMargin = topWallThick >= 6.5 ? 1.2 : Math.max(0.9, Number((topWallThick * 0.2).toFixed(2)));
  const outerLipMargin = topWallThick >= 6.5 ? 1.4 : Math.max(1.0, Number((topWallThick * 0.2).toFixed(2)));
  const slotSpanY = topWallThick - innerWallMargin - outerLipMargin;
  const undercutY =
    topWallThick >= 6.5 ? 1.4 : Math.min(1.1, Math.max(0.8, Number((slotSpanY * 0.32).toFixed(2))));
  const yInnerWall = ledInnerHalf + innerWallMargin;
  const yUndercutTop = outerHalf - outerLipMargin;
  const yEntryTop = yUndercutTop - undercutY;
  const zRamp = Math.max(0.8, undercutY); // exact 45° ramp
  const zPocketTop = Math.min(4.2, zShelf - 0.84); // leaves solid roof below zShelf

  const parts = [];

  // Z-Layer 1 (Z = 0 .. backThicknessMm): Solid backplate sealing the LED chamber (zero overlap with walls)
  parts.push(makeBox(-ledInnerHalf, ledInnerHalf, -ledInnerHalf, ledInnerHalf, 0, backThicknessMm));

  // Z-Layer 2 (Z = 0 .. zShelf): Strictly non-overlapping perimeter ring (outerHalf outer, ledInnerHalf inner)
  parts.push(makeBox(-outerHalf, -ledInnerHalf, -ledInnerHalf, ledInnerHalf, 0, zShelf));
  parts.push(makeBox(ledInnerHalf, outerHalf, -ledInnerHalf, ledInnerHalf, 0, zShelf));

  // Top wall split around 24 mm rear wall-mount hanger slot
  parts.push(makeBox(-outerHalf, -slotHalf, ledInnerHalf, outerHalf, 0, zShelf));
  parts.push(makeBox(slotHalf, outerHalf, ledInnerHalf, outerHalf, 0, zShelf));

  const topSlotYZ = [
    [ledInnerHalf, 0],
    [yInnerWall, 0],
    [yInnerWall, zPocketTop],
    [yUndercutTop, zPocketTop],
    [yUndercutTop, zRamp],
    [yEntryTop, 0],
    [outerHalf, 0],
    [outerHalf, zShelf],
    [ledInnerHalf, zShelf],
  ];
  parts.push(extrudeProfileAlongX(topSlotYZ, -slotHalf, slotHalf));

  // Bottom wall split around 45° peaked cable arch
  parts.push(makeBox(-outerHalf, -cableHalf, -outerHalf, -ledInnerHalf, 0, zShelf));
  parts.push(makeBox(cableHalf, outerHalf, -outerHalf, -ledInnerHalf, 0, zShelf));

  const cableArchZX = [
    [cableStraightHeightMm, -cableHalf],
    [zShelf, -cableHalf],
    [zShelf, cableHalf],
    [cableStraightHeightMm, cableHalf],
    [cablePeakZ, 0],
  ];
  parts.push(extrudeProfileAlongY(cableArchZX, -outerHalf, -ledInnerHalf));

  // Z-Layer 3 (Z = zShelf .. H - c): Seamless 1-piece upper pocket ring (zero corner joints/overlaps)
  parts.push(buildChamferedRingZ(outerHalf, innerHalf, zShelf, H - c, 0));

  // Z-Layer 4 (Z = H - c .. H): Seamless 1-piece 45° mitered top bevel ring
  if (c > 0) {
    parts.push(buildChamferedRingZ(outerHalf, innerHalf, H - c, H, c));
  }

  const merged = mergeGeometries(parts, false);
  if (!merged) {
    throw new Error('Spajanje geometrije prototip LED rama nije uspelo.');
  }
  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  merged.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z);
  merged.computeBoundingBox();
  merged.computeVertexNormals();

  const fb = merged.boundingBox;
  return {
    mesh: new THREE.Mesh(merged),
    dimensionsMm: {
      x: Number((fb.max.x - fb.min.x).toFixed(2)),
      y: Number((fb.max.y - fb.min.y).toFixed(2)),
      z: Number((fb.max.z - fb.min.z).toFixed(2)),
    },
    innerCavityMm: Number(cavityMm.toFixed(2)),
    ledChamberMm: {
      width: Number((ledInnerHalf * 2).toFixed(2)),
      depth: Number(ledPlenumDepthMm.toFixed(2)),
    },
    triangleCount: Math.floor(merged.attributes.position.count / 3),
  };
}

/**
 * Express < 30 min 1-piece LED prototype frame WITH FULL SOLID BACKPLATE, 24 mm rear wall-mount
 * hanger slot, and bottom 45° cable exit arch for 180 x 180 mm reliefs on Bambu Lab A1.
 * - Outer size:        184.8 x 184.8 x 9.24 mm (ultra-slim 1.8 mm rim)
 * - Solid backplate:   0.28 mm (1 solid closed layer at Z=0)
 * - Rear LED chamber:  174.0 x 174.0 x 4.2 mm (fits 5V COB LED strip)
 * - Upper pocket:      181.2 x 181.2 x 4.76 mm (rests on 3.6 mm ledge)
 * - Wall mount:        24 mm wide self-leveling 45° undercut slot (zero supports!)
 * - Bottom cable exit: 6.4 mm wide peaked 45° arch (zero supports!)
 */
export function buildExpress30MinLedFrameMesh(options = {}) {
  return buildPrototypeLedFrameMesh({
    innerSizeMm: 180,
    clearanceMm: 1.2,
    borderMm: 1.8,
    backThicknessMm: 0.28,
    ledPlenumDepthMm: 4.2,
    reliefPocketDepthMm: 4.76,
    ledgeWidthMm: 3.6,
    chamferMm: 0.4,
    hangSlotWidthMm: 24.0,
    cableWidthMm: 6.4,
    cableStraightHeightMm: 0.84,
    ...options,
  });
}

/**
 * Reusable flat-printing L-corner alignment jig for assembling the wooden-frame stack
 * (181.6 / 241.6 mm HDF + Fabriano sky-blue river paper + multi-island relief) to ±0.2 mm.
 *
 * Accepts either a number (innerSizeMm = 180 | 240) or an options object.
 * - Z-up, flat at Z=0, 100% support-free, zero corner binding (3.0 mm relief notch at datum vertex).
 * - Inner datum edges match the exact wooden falc pocket (innerSizeMm + 1.6 = 181.6 / 241.6 mm).
 * - Raised visual registration ticks along the fence top mark the centerline and 0.8 mm relief offset.
 */
export function buildRiverAlignmentJigMesh(innerSizeMmOrOptions = 180) {
  const opts =
    typeof innerSizeMmOrOptions === 'object' && innerSizeMmOrOptions !== null
      ? innerSizeMmOrOptions
      : { innerSizeMm: innerSizeMmOrOptions };

  const {
    innerSizeMm = 180,
    falcClearanceMm = 1.6,
    fenceWallMm = 5.0,
    baseThicknessMm = 2.0,
    fenceHeightMm = 9.0,
    shelfWidthMm = 18.0,
    cornerReliefMm = 3.0,
    outerCornerChamferMm = 3.0,
  } = opts;

  const pocketMm = innerSizeMm + falcClearanceMm; // 181.6 or 241.6 mm
  const totalSpanMm = pocketMm + fenceWallMm; // 186.6 or 246.6 mm
  const totalHeightMm = baseThicknessMm + fenceHeightMm; // 11.0 mm
  const parts = [];

  // Origin (0,0) = exact outer corner of the jig.
  // Inner precision datum faces sit at X = fenceWallMm and Y = fenceWallMm, spanning length = pocketMm.
  const d = fenceWallMm;
  const r = Math.max(1.5, Math.min(cornerReliefMm, d * 0.75));
  const ch = Math.max(0, Math.min(outerCornerChamferMm, d * 0.9));
  const s = Math.max(10.0, Math.min(shelfWidthMm, pocketMm * 0.2));
  const gusset = Math.min(18.0, pocketMm * 0.14);

  // 1. Flat L-shaped base pad (Z = 0 .. baseThicknessMm) with inner corner gusset & outer corner chamfer
  const baseShape = new THREE.Shape();
  baseShape.moveTo(ch, 0);
  baseShape.lineTo(totalSpanMm, 0);
  baseShape.lineTo(totalSpanMm, d + s);
  baseShape.lineTo(d + s + gusset, d + s);
  baseShape.lineTo(d + s, d + s + gusset);
  baseShape.lineTo(d + s, totalSpanMm);
  baseShape.lineTo(0, totalSpanMm);
  baseShape.lineTo(0, ch);
  baseShape.closePath();

  const baseGeom = new THREE.ExtrudeGeometry(baseShape, {
    depth: baseThicknessMm,
    bevelEnabled: false,
    steps: 1,
  });
  parts.push(prepareForMerge(baseGeom));

  // 2. Vertical L-shaped precision reference fence (Z = baseThicknessMm .. totalHeightMm)
  // Includes a sharp vertical corner relief pocket at (d, d) so HDF/paper/relief corners never bind.
  const fenceShape = new THREE.Shape();
  fenceShape.moveTo(ch, 0);
  fenceShape.lineTo(totalSpanMm, 0);
  fenceShape.lineTo(totalSpanMm, d);
  fenceShape.lineTo(d + r, d);
  fenceShape.lineTo(d, d - r * 0.45);
  fenceShape.lineTo(d - r * 0.45, d);
  fenceShape.lineTo(d, d + r);
  fenceShape.lineTo(d, totalSpanMm);
  fenceShape.lineTo(0, totalSpanMm);
  fenceShape.lineTo(0, ch);
  fenceShape.closePath();

  const fenceGeom = new THREE.ExtrudeGeometry(fenceShape, {
    depth: fenceHeightMm,
    bevelEnabled: false,
    steps: 1,
  });
  fenceGeom.translate(0, 0, baseThicknessMm);
  parts.push(prepareForMerge(fenceGeom));

  // 3. Tactile registration ticks on fence top (Z = totalHeightMm .. totalHeightMm + 0.8 mm):
  // - Midpoint tick marks pocketMm / 2
  // - Near-far end tick marks the 0.8 mm nominal inset of the 180/240 relief inside the 181.6/241.6 stack
  const tickH = 0.8;
  const tickW = 1.2;
  const reliefInsetMm = falcClearanceMm / 2; // 0.8 mm
  const xMid = d + pocketMm / 2;
  const xInsetEnd = totalSpanMm - reliefInsetMm;
  const tickY0 = 0.6;
  const tickY1 = d - 0.4;

  // Bottom arm ticks
  parts.push(makeBox(xMid - tickW / 2, xMid + tickW / 2, tickY0, tickY1, totalHeightMm, totalHeightMm + tickH));
  parts.push(makeBox(xInsetEnd - 0.5, xInsetEnd + 0.5, tickY0, tickY1, totalHeightMm, totalHeightMm + tickH));

  // Left arm ticks
  parts.push(makeBox(tickY0, tickY1, xMid - tickW / 2, xMid + tickW / 2, totalHeightMm, totalHeightMm + tickH));
  parts.push(makeBox(tickY0, tickY1, xInsetEnd - 0.5, xInsetEnd + 0.5, totalHeightMm, totalHeightMm + tickH));

  const merged = mergeGeometries(parts, false);
  if (!merged) {
    throw new Error('Spajanje geometrije šablona za poravnanje nije uspelo.');
  }

  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  merged.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z);
  merged.computeBoundingBox();
  merged.computeVertexNormals();

  const fb = merged.boundingBox;
  return {
    mesh: new THREE.Mesh(merged),
    dimensionsMm: {
      x: Number((fb.max.x - fb.min.x).toFixed(2)),
      y: Number((fb.max.y - fb.min.y).toFixed(2)),
      z: Number((fb.max.z - fb.min.z).toFixed(2)),
    },
    targetPocketMm: Number(pocketMm.toFixed(2)),
    triangleCount: Math.floor(merged.attributes.position.count / 3),
  };
}

/**
 * Ultra-fast (~15-20 min) flat-printing 1-piece perimeter LED carrier/spacer ring
 * designed to drop straight inside the wooden frame's 181.6 / 241.6 mm LED falc.
 *
 * Accepts either a number (innerSizeMm = 180 | 240) or an options object.
 * - NO backplate (open center for heat dissipation & fast printing).
 * - Outer slip-fit: 181.2 / 241.2 mm (innerSizeMm + 1.2 mm, 0.2 mm clearance per side inside wooden falc).
 * - Total height:   8.0 mm exact (matches 18.0 mm LED falc - 10.0 mm standard falc).
 * - Internal 5V COB LED side-mount lip: 1.2 mm tall x 2.6 mm wide (hidden behind 5.0 mm wooden sight rabbet).
 * - Bottom USB cable pass-through notch: 6.0 mm wide x 4.0 mm tall (centered on bottom wall, aligns with wood groove).
 */
export function buildHybridWoodLedInsertMesh(innerSizeMmOrOptions = 180) {
  const opts =
    typeof innerSizeMmOrOptions === 'object' && innerSizeMmOrOptions !== null
      ? innerSizeMmOrOptions
      : { innerSizeMm: innerSizeMmOrOptions };

  const {
    innerSizeMm = 180,
    outerClearanceMm = 1.2, // 181.2 inside 181.6, 241.2 inside 241.6
    totalHeightMm = 8.0,
    wallThicknessMm = 2.0,
    ledLipWidthMm = 2.6,
    ledLipHeightMm = 1.2,
    usbNotchWidthMm = 6.0,
    usbNotchHeightMm = 4.0,
  } = opts;

  const outerSizeMm = innerSizeMm + outerClearanceMm;
  const outerHalf = outerSizeMm / 2;
  const innerWallHalf = outerHalf - wallThicknessMm; // 88.6 / 118.6 mm
  const lipInnerHalf = innerWallHalf - ledLipWidthMm; // 86.0 / 116.0 mm (0.2 mm behind 85.8 / 115.8 sight edge)
  const notchHalf = Math.min(usbNotchWidthMm / 2, lipInnerHalf - 10);
  const notchH = Math.min(usbNotchHeightMm, totalHeightMm - 1.6);
  const H = totalHeightMm;
  const lipH = Math.min(ledLipHeightMm, notchH - 0.6);

  const parts = [];

  // Strictly non-overlapping outer perimeter wall (Z = 0 .. H)
  // Left & Right full-height walls
  parts.push(makeBox(-outerHalf, -innerWallHalf, -innerWallHalf, innerWallHalf, 0, H));
  parts.push(makeBox(innerWallHalf, outerHalf, -innerWallHalf, innerWallHalf, 0, H));

  // Top full-height wall
  parts.push(makeBox(-outerHalf, outerHalf, innerWallHalf, outerHalf, 0, H));

  // Bottom wall split around centered 6.0 x 4.0 mm USB pass-through notch
  parts.push(makeBox(-outerHalf, -notchHalf, -outerHalf, -innerWallHalf, 0, H));
  parts.push(makeBox(notchHalf, outerHalf, -outerHalf, -innerWallHalf, 0, H));
  // Solid lintel bridging the 6.0 mm USB notch (Z = 4.0 .. 8.0 mm, zero supports needed!)
  parts.push(makeBox(-notchHalf, notchHalf, -outerHalf, -innerWallHalf, notchH, H));

  // Strictly non-overlapping inward 5V COB LED side-mount lip (Z = 0 .. lipH)
  // Left & Right lip rails
  parts.push(makeBox(-innerWallHalf, -lipInnerHalf, -lipInnerHalf, lipInnerHalf, 0, lipH));
  parts.push(makeBox(lipInnerHalf, innerWallHalf, -lipInnerHalf, lipInnerHalf, 0, lipH));
  // Top lip rail
  parts.push(makeBox(-innerWallHalf, innerWallHalf, lipInnerHalf, innerWallHalf, 0, lipH));
  // Bottom lip rails split cleanly around the 6.0 mm USB cable pass-through notch
  parts.push(makeBox(-innerWallHalf, -notchHalf, -innerWallHalf, -lipInnerHalf, 0, lipH));
  parts.push(makeBox(notchHalf, innerWallHalf, -innerWallHalf, -lipInnerHalf, 0, lipH));

  const merged = mergeGeometries(parts, false);
  if (!merged) {
    throw new Error('Spajanje geometrije LED uloška za drveni ram nije uspelo.');
  }

  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  merged.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z);
  merged.computeBoundingBox();
  merged.computeVertexNormals();

  const fb = merged.boundingBox;
  return {
    mesh: new THREE.Mesh(merged),
    dimensionsMm: {
      x: Number((fb.max.x - fb.min.x).toFixed(2)),
      y: Number((fb.max.y - fb.min.y).toFixed(2)),
      z: Number((fb.max.z - fb.min.z).toFixed(2)),
    },
    outerFitMm: Number(outerSizeMm.toFixed(2)),
    innerOpeningMm: Number((lipInnerHalf * 2).toFixed(2)),
    ledChannelHeightMm: Number((H - lipH).toFixed(2)),
    usbNotchMm: {
      width: Number((notchHalf * 2).toFixed(2)),
      height: Number(notchH.toFixed(2)),
    },
    triangleCount: Math.floor(merged.attributes.position.count / 3),
  };
}
