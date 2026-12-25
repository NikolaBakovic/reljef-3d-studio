import * as THREE from 'three';

let cachedLayerBumpTexture = null;

/**
 * Generates a subtle tileable horizontal FDM extrusion layer bump texture.
 * Combined with planar world-Y UVs (`applyFdmLayerUVs`), it reproduces authentic
 * stacked filament beads across walls, landmarks, and bridges.
 */
export function createFdmLayerBumpTexture() {
  if (typeof document === 'undefined') return null;
  if (cachedLayerBumpTexture) return cachedLayerBumpTexture;

  const width = 64;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  const layersPerTile = 16;
  for (let y = 0; y < height; y++) {
    const phase = ((y / height) * layersPerTile) % 1;
    // Rounded filament bead profile: bright ridge center, darker layer seam at 0/1
    const bead = Math.sin(phase * Math.PI);
    const val = Math.round(92 + Math.pow(bead, 0.72) * 163);
    for (let x = 0; x < width; x++) {
      // Micro filament feed variation along extrusion path
      const grain = Math.sin(x * 0.45 + y * 0.13) * 4;
      const g = Math.max(0, Math.min(255, Math.round(val + grain)));
      const idx = (y * width + x) * 4;
      data[idx] = g;
      data[idx + 1] = g;
      data[idx + 2] = g;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedLayerBumpTexture = tex;
  return tex;
}

/**
 * Applies horizontal planar extrusion-layer UVs directly in model millimeter space
 * (`Y` is print Z-height before final STL export rotation).
 */
export function applyFdmLayerUVs(geometry, layerHeightMm = 0.16) {
  if (!geometry || !geometry.attributes?.position) return geometry;
  const pos = geometry.attributes.position;
  const count = pos.count;
  const uvs = new Float32Array(count * 2);
  const tileHeightMm = Math.max(0.4, layerHeightMm * 16);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uvs[i * 2] = (x + z) * 0.035;
    uvs[i * 2 + 1] = y / tileHeightMm;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

/**
 * Simulates physical FDM nozzle extrusion constraints on high-detail STL landmarks:
 * 1) Rasterizes triangles onto a print-resolution 3D voxel grid scaled to `nozzleMm`.
 * 2) Applies 3D morphological closing (18-neighbor dilation + 6-neighbor erosion),
 *    permanently sealing sub-nozzle arches, narrow window slits, and pinholes (< ~1 mm)
 *    that a physical 0.4 mm nozzle cannot leave open cleanly.
 * 3) Extracts a watertight outward-CCW dual Surface Nets mesh with rounded PLA bead bevels.
 *
 * Expects `rawGeom` in millimeter coordinates with `Y` as vertical up.
 */
export function simulateNozzleLandmark(rawGeom, nozzleMm = 0.4) {
  if (!rawGeom || !rawGeom.attributes?.position || rawGeom.attributes.position.count < 3) {
    return rawGeom;
  }

  rawGeom.computeBoundingBox();
  const bb = rawGeom.boundingBox;
  const minX = bb.min.x;
  const minY = bb.min.y;
  const minZ = bb.min.z;
  const spanX = Math.max(0.5, bb.max.x - minX);
  const spanY = Math.max(0.5, bb.max.y - minY);
  const spanZ = Math.max(0.5, bb.max.z - minZ);
  const spanMax = Math.max(spanX, spanZ);

  const cellXZ = Math.max(nozzleMm * 1.15, spanMax / 92);
  const cellY = Math.max(0.24, nozzleMm * 0.6, spanY / 60);
  const minCell = Math.min(cellXZ, cellY);

  const pad = 2;
  const nx = Math.min(92, Math.max(4, Math.ceil(spanX / cellXZ)));
  const ny = Math.min(60, Math.max(4, Math.ceil(spanY / cellY)));
  const nz = Math.min(92, Math.max(4, Math.ceil(spanZ / cellXZ)));

  const gx = nx + pad * 2;
  const gy = ny + pad * 2;
  const gz = nz + pad * 2;
  const strideY = gx;
  const strideZ = gx * gy;
  const total = gx * gy * gz;

  const invCellXZ = 1 / cellXZ;
  const invCellY = 1 / cellY;

  const rawGrid = new Uint8Array(total);
  const pos = rawGeom.attributes.position;
  const index = rawGeom.index;
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);

  const markPoint = (px, py, pz) => {
    const ix = Math.max(pad, Math.min(nx + pad - 1, Math.floor((px - minX) * invCellXZ) + pad));
    const iy = Math.max(pad, Math.min(ny + pad - 1, Math.floor((py - minY) * invCellY) + pad));
    const iz = Math.max(pad, Math.min(nz + pad - 1, Math.floor((pz - minZ) * invCellXZ) + pad));
    rawGrid[ix + iy * strideY + iz * strideZ] = 1;
  };

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

    const x0 = pos.getX(i0), y0 = pos.getY(i0), z0 = pos.getZ(i0);
    const x1 = pos.getX(i1), y1 = pos.getY(i1), z1 = pos.getZ(i1);
    const x2 = pos.getX(i2), y2 = pos.getY(i2), z2 = pos.getZ(i2);

    const e01 = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const e12 = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    const e20 = Math.hypot(x0 - x2, y0 - y2, z0 - z2);
    const maxEdge = Math.max(e01, e12, e20);
    const steps = Math.max(1, Math.min(32, Math.ceil(maxEdge / (minCell * 0.42))));

    for (let u = 0; u <= steps; u++) {
      const fu = u / steps;
      const vMax = steps - u;
      for (let v = 0; v <= vMax; v++) {
        const fv = v / steps;
        const fw = 1 - fu - fv;
        markPoint(
          fw * x0 + fu * x1 + fv * x2,
          fw * y0 + fu * y1 + fv * y2,
          fw * z0 + fu * z1 + fv * z2
        );
      }
    }
  }

  // Step 1 of morphological closing: 18-connected dilation (closes horizontal & diagonal micro-arches)
  const dilated = new Uint8Array(total);
  for (let z = 1; z < gz - 1; z++) {
    const zBase = z * strideZ;
    for (let y = 1; y < gy - 1; y++) {
      const yBase = zBase + y * strideY;
      for (let x = 1; x < gx - 1; x++) {
        const idx = yBase + x;
        if (!rawGrid[idx]) continue;
        for (let dz = -1; dz <= 1; dz++) {
          const nzOff = (z + dz) * strideZ;
          for (let dy = -1; dy <= 1; dy++) {
            const manhattanYZ = (dz !== 0 ? 1 : 0) + (dy !== 0 ? 1 : 0);
            const nyOff = nzOff + (y + dy) * strideY;
            for (let dx = -1; dx <= 1; dx++) {
              if (manhattanYZ + (dx !== 0 ? 1 : 0) <= 2) {
                dilated[nyOff + x + dx] = 1;
              }
            }
          }
        }
      }
    }
  }

  // Step 2 of morphological closing: 6-neighbor erosion
  // Every cell in rawGrid retains all 6 dilated neighbors, while sealed micro-gaps stay solid.
  const closed = new Uint8Array(total);
  for (let z = 1; z < gz - 1; z++) {
    const zBase = z * strideZ;
    for (let y = 1; y < gy - 1; y++) {
      const yBase = zBase + y * strideY;
      for (let x = 1; x < gx - 1; x++) {
        const idx = yBase + x;
        if (
          dilated[idx] &&
          dilated[idx - 1] &&
          dilated[idx + 1] &&
          dilated[idx - strideY] &&
          dilated[idx + strideY] &&
          dilated[idx - strideZ] &&
          dilated[idx + strideZ]
        ) {
          closed[idx] = 1;
        }
      }
    }
  }

  // Soft 3x3x3 box-average scalar field -> rounds jagged voxel stairs to extruded PLA bead radius
  const field = new Float32Array(total);
  const inv27 = 1 / 27;
  for (let z = 1; z < gz - 1; z++) {
    const zBase = z * strideZ;
    for (let y = 1; y < gy - 1; y++) {
      const yBase = zBase + y * strideY;
      for (let x = 1; x < gx - 1; x++) {
        const idx = yBase + x;
        let sum = 0;
        for (let dz = -1; dz <= 1; dz++) {
          const oz = (z + dz) * strideZ;
          for (let dy = -1; dy <= 1; dy++) {
            const oy = oz + (y + dy) * strideY;
            sum += closed[oy + x - 1] + closed[oy + x] + closed[oy + x + 1];
          }
        }
        field[idx] = sum * inv27;
      }
    }
  }

  // Force outer boundary empty so Surface Nets is guaranteed watertight
  const iso = 0.44;
  const cellVertexIdx = new Int32Array(total);
  cellVertexIdx.fill(-1);
  const verts = [];

  const cornerOffsets = [
    [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
    [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
  ];
  const cubeEdges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  // Surface Nets Step 1: place one dual vertex inside each surface-crossing cell
  for (let z = 0; z < gz - 1; z++) {
    for (let y = 0; y < gy - 1; y++) {
      for (let x = 0; x < gx - 1; x++) {
        let mask = 0;
        const vals = new Float32Array(8);
        for (let c = 0; c < 8; c++) {
          const [dx, dy, dz] = cornerOffsets[c];
          const v = field[(x + dx) + (y + dy) * strideY + (z + dz) * strideZ];
          vals[c] = v;
          if (v >= iso) mask |= (1 << c);
        }
        if (mask === 0 || mask === 255) continue;

        let sx = 0, sy = 0, sz = 0, hits = 0;
        for (let e = 0; e < 12; e++) {
          const a = cubeEdges[e][0];
          const b = cubeEdges[e][1];
          const va = vals[a];
          const vb = vals[b];
          if ((va >= iso) !== (vb >= iso)) {
            const denom = vb - va;
            const t = Math.abs(denom) > 1e-6 ? Math.max(0.05, Math.min(0.95, (iso - va) / denom)) : 0.5;
            const ca = cornerOffsets[a];
            const cb = cornerOffsets[b];
            sx += ca[0] + t * (cb[0] - ca[0]);
            sy += ca[1] + t * (cb[1] - ca[1]);
            sz += ca[2] + t * (cb[2] - ca[2]);
            hits++;
          }
        }
        if (hits === 0) continue;

        const invHits = 1 / hits;
        // Blend 20% toward cell center so dual quads remain cleanly well-conditioned
        const lx = x + (sx * invHits) * 0.8 + 0.1;
        const ly = y + (sy * invHits) * 0.8 + 0.1;
        const lz = z + (sz * invHits) * 0.8 + 0.1;

        cellVertexIdx[x + y * strideY + z * strideZ] = verts.length / 3;
        verts.push(
          minX + (lx - pad) * cellXZ,
          minY + (ly - pad) * cellY,
          minZ + (lz - pad) * cellXZ
        );
      }
    }
  }

  // Surface Nets Step 2: emit outward-CCW triangles across every sign-flipping grid edge
  const outPositions = [];
  const pushQuad = (aIdx, bIdx, cIdx, dIdx) => {
    if (aIdx < 0 || bIdx < 0 || cIdx < 0 || dIdx < 0) return;
    const ax = verts[aIdx * 3], ay = verts[aIdx * 3 + 1], az = verts[aIdx * 3 + 2];
    const bx = verts[bIdx * 3], by = verts[bIdx * 3 + 1], bz = verts[bIdx * 3 + 2];
    const cx = verts[cIdx * 3], cy = verts[cIdx * 3 + 1], cz = verts[cIdx * 3 + 2];
    const dx = verts[dIdx * 3], dy = verts[dIdx * 3 + 1], dz = verts[dIdx * 3 + 2];
    outPositions.push(
      ax, ay, az, bx, by, bz, cx, cy, cz,
      ax, ay, az, cx, cy, cz, dx, dy, dz
    );
  };

  for (let z = 1; z < gz - 1; z++) {
    for (let y = 1; y < gy - 1; y++) {
      for (let x = 1; x < gx - 1; x++) {
        const idx = x + y * strideY + z * strideZ;
        const v0 = field[idx] >= iso;

        // +X edge: between (x,y,z) and (x+1,y,z)
        if (x < gx - 2) {
          const vx = field[idx + 1] >= iso;
          if (v0 !== vx) {
            const c00 = cellVertexIdx[idx];
            const c10 = cellVertexIdx[idx - strideY];
            const c11 = cellVertexIdx[idx - strideY - strideZ];
            const c01 = cellVertexIdx[idx - strideZ];
            if (v0) pushQuad(c00, c10, c11, c01);
            else pushQuad(c00, c01, c11, c10);
          }
        }

        // +Y edge: between (x,y,z) and (x,y+1,z)
        if (y < gy - 2) {
          const vy = field[idx + strideY] >= iso;
          if (v0 !== vy) {
            const c00 = cellVertexIdx[idx];
            const c01 = cellVertexIdx[idx - strideZ];
            const c11 = cellVertexIdx[idx - 1 - strideZ];
            const c10 = cellVertexIdx[idx - 1];
            if (v0) pushQuad(c00, c01, c11, c10);
            else pushQuad(c00, c10, c11, c01);
          }
        }

        // +Z edge: between (x,y,z) and (x,y,z+1)
        if (z < gz - 2) {
          const vz = field[idx + strideZ] >= iso;
          if (v0 !== vz) {
            const c00 = cellVertexIdx[idx];
            const c10 = cellVertexIdx[idx - 1];
            const c11 = cellVertexIdx[idx - 1 - strideY];
            const c01 = cellVertexIdx[idx - strideY];
            if (v0) pushQuad(c00, c10, c11, c01);
            else pushQuad(c00, c01, c11, c10);
          }
        }
      }
    }
  }

  if (outPositions.length < 9) return rawGeom;

  const outGeom = new THREE.BufferGeometry();
  outGeom.setAttribute('position', new THREE.Float32BufferAttribute(outPositions, 3));
  outGeom.computeVertexNormals();
  outGeom.computeBoundingBox();
  return outGeom;
}
