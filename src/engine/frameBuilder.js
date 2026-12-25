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
