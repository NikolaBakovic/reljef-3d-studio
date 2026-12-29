import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { COLOR_PALETTES, FILAMENT_COLORS, FRAME_STYLES, LED_PRESETS, RIVER_PAPER_COLORS } from './themes.js';
import {
  buildWaterMask,
  clipPolygonToSquare,
  clipSegmentToSquare,
  createArchitecturalBridgeGeometry,
  createDrapedRoadSegmentGeometry,
  createSmoothRecessedTerrainAndWater,
  mergeBufferGeometries,
  polygonSignedArea,
} from './geometryUtils.js';
import { buildDetailedBuildingGeometry, resolveEffectiveRoofAndEave } from './roofBuilder.js';
import { appendBuildingFacadeDetails, positionsToBufferGeometry } from './facadeBuilder.js';
import { findLandmarksInBounds } from './landmarks.js';
import { getLoadedLandmarkGeometry } from './stlLandmarkLoader.js';
import { applyFdmLayerUVs, createFdmLayerBumpTexture, simulateNozzleLandmark } from './printSimulator.js';

function createPaperTexture(hexColor) {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 8 - 4;
    d[i] = Math.min(255, Math.max(0, d[i] + n));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createLedHaloTexture(hexColor) {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const col = new THREE.Color(hexColor);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.16, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.95)`);
  grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.65)`);
  grad.addColorStop(0.74, `rgba(${r}, ${g}, ${b}, 0.22)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlaqueTexture({ title, subtitle, coordsText, bgColor, textColor }) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = textColor;
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 16, canvas.width - 36, canvas.height - 32);
  ctx.globalAlpha = 1;

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const safeTitle = (title || 'LOKACIJA').toUpperCase().slice(0, 32);
  ctx.font = '600 54px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(safeTitle, canvas.width / 2, 68);

  const subParts = [subtitle?.toUpperCase(), coordsText].filter(Boolean).join('   ·   ');
  ctx.globalAlpha = 0.68;
  ctx.font = '500 26px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(subParts.slice(0, 74), canvas.width / 2, 126);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Build a 45-degree mitered trapezoid bar for crisp gallery frame corners (like Lichtbild physical frames!).
 */
function createMiteredFrameBar(outerLen, innerLen, barWidth, height, orientation) {
  const halfOuter = outerLen / 2;
  const halfInner = innerLen / 2;
  // 2D trapezoid in shape space (x, y) extruded along height
  const shape = new THREE.Shape();
  shape.moveTo(-halfOuter, 0);
  shape.lineTo(halfOuter, 0);
  shape.lineTo(halfInner, barWidth);
  shape.lineTo(-halfInner, barWidth);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.18,
    bevelSegments: 1,
  });
  // Rotate so shape (x, y) lies flat in XZ plane and extrusion depth rises along +Y
  geom.rotateX(-Math.PI / 2);
  if (orientation === 'north') {
    geom.rotateY(Math.PI);
  } else if (orientation === 'west') {
    geom.rotateY(-Math.PI / 2);
  } else if (orientation === 'east') {
    geom.rotateY(Math.PI / 2);
  }
  return geom;
}

function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Paint a crisp 1536x1536 UV terrain texture for Color 3D-Print mode:
 * palette ground + subtle hillside topographic contours + botanical parks + calm sport courts + streets.
 */
function createColorTerrainTexture({
  parks,
  canopy = null,
  landcover = null,
  parkings = [],
  plazas = [],
  ponds = [],
  pools = [],
  platforms = [],
  pitches,
  roads,
  footways,
  elevation,
  sizeMeters,
  innerSizeMm,
  mmPerMeter,
  palette = COLOR_PALETTES.alpineClassic,
  riverColor = '#9ccbe4',
  includeParks = true,
  includeParkings = true,
  includePlazas = true,
  includePools = true,
  includePlatforms = true,
  includeMainRoads = true,
  includeFootways = true,
  includePitches = true,
  includePitchLines = false,
}) {
  if (typeof document === 'undefined') return null;
  const size = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const halfMm = innerSizeMm / 2;
  const toCx = (xMm) => ((xMm + halfMm) / innerSizeMm) * size;
  const toCy = (yNorthMm) => (1 - (yNorthMm + halfMm) / innerSizeMm) * size;

  ctx.fillStyle = palette.ground || '#d5b38c';
  ctx.fillRect(0, 0, size, size);

  // Paint ESA WorldCover 10m landscape base (meadows, fields, rock, shrubs, urban ground)
  if (includeParks && landcover?.values?.length && landcover.gridSize) {
    const lg = landcover.gridSize;
    const lCanvas = document.createElement('canvas');
    lCanvas.width = lg;
    lCanvas.height = lg;
    const lCtx = lCanvas.getContext('2d');
    if (lCtx) {
      const lImg = lCtx.createImageData(lg, lg);
      const ld = lImg.data;
      const parkCol = new THREE.Color(palette.park || '#3b8447');
      const groundCol = new THREE.Color(palette.ground || '#cbc8c0');
      const alphaMul = palette.id === 'nightGold' ? 0.35 : 1.0;

      for (let r = 0; r < lg; r++) {
        const cy = lg - 1 - r;
        for (let c = 0; c < lg; c++) {
          const cls = landcover.values[r * lg + c] || 0;
          const idx = (cy * lg + c) * 4;
          let rr = 0, gg = 0, bb = 0, aa = 0;
          if (cls === 10) {
            rr = Math.round(parkCol.r * 255);
            gg = Math.round(parkCol.g * 255);
            bb = Math.round(parkCol.b * 255);
            aa = 175;
          } else if (cls === 20 || cls === 30) {
            rr = 124; gg = 166; bb = 108; aa = 145; // Warm sage meadow/grassland
          } else if (cls === 40) {
            rr = 199; gg = 184; bb = 136; aa = 135; // Muted farmland ochre
          } else if (cls === 50) {
            rr = Math.round(groundCol.r * 255);
            gg = Math.round(groundCol.g * 255);
            bb = Math.round(groundCol.b * 255);
            aa = 90;
          } else if (cls === 60) {
            rr = 196; gg = 189; bb = 178; aa = 140; // Bare mineral stone
          } else if (cls === 70) {
            rr = 236; gg = 234; bb = 230; aa = 180; // Alpine snow
          } else if (cls === 90 || cls === 95) {
            rr = 109; gg = 140; bb = 104; aa = 145; // Wetland reed olive
          }
          ld[idx] = rr;
          ld[idx + 1] = gg;
          ld[idx + 2] = bb;
          ld[idx + 3] = Math.round(aa * alphaMul);
        }
      }
      lCtx.putImageData(lImg, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(lCanvas, 0, 0, size, size);
      ctx.restore();
    }
  }

  // Subtle hillside topographic contour rings (5-8m steps) when real DEM relief >= 12m
  if (elevation?.values?.length && (elevation.reliefMeters || 0) >= 12) {
    const gridSize = elevation.gridSize || Math.round(Math.sqrt(elevation.values.length));
    const vals = elevation.values;
    const minE = elevation.min ?? 0;
    const relief = Math.max(elevation.reliefMeters || (elevation.max - minE) || 1, 1);
    const cellM = (sizeMeters || 900) / Math.max(gridSize - 1, 1);
    const cRes = 512;
    const cCanvas = document.createElement('canvas');
    cCanvas.width = cRes;
    cCanvas.height = cRes;
    const cCtx = cCanvas.getContext('2d');
    if (cCtx) {
      const img = cCtx.createImageData(cRes, cRes);
      const data = img.data;
      const sampleBil = (gx, gy) => {
        const x0 = Math.min(Math.max(Math.floor(gx), 0), gridSize - 1);
        const y0 = Math.min(Math.max(Math.floor(gy), 0), gridSize - 1);
        const x1 = Math.min(x0 + 1, gridSize - 1);
        const y1 = Math.min(y0 + 1, gridSize - 1);
        const fx = gx - x0;
        const fy = gy - y0;
        return (
          (vals[y0 * gridSize + x0] * (1 - fx) + vals[y0 * gridSize + x1] * fx) * (1 - fy) +
          (vals[y1 * gridSize + x0] * (1 - fx) + vals[y1 * gridSize + x1] * fx) * fy
        );
      };
      const stepMeters = Math.max(4, Math.min(12, relief / 14));
      for (let py = 0; py < cRes; py++) {
        const v = 1 - py / (cRes - 1);
        const gy = v * (gridSize - 1);
        for (let px = 0; px < cRes; px++) {
          const u = px / (cRes - 1);
          const gx = u * (gridSize - 1);
          const e = sampleBil(gx, gy);
          const ex = sampleBil(Math.min(gx + 0.5, gridSize - 1), gy) - sampleBil(Math.max(gx - 0.5, 0), gy);
          const ey = sampleBil(gx, Math.min(gy + 0.5, gridSize - 1)) - sampleBil(gx, Math.max(gy - 0.5, 0));
          const slope = Math.hypot(ex, ey) / Math.max(cellM, 1);
          const phase = ((e - minE) / stepMeters) % 1;
          const isLine = phase < 0.085 || phase > 0.915;
          const idx = (py * cRes + px) * 4;
          if (isLine && slope > 0.075) {
            data[idx] = 88;
            data[idx + 1] = 66;
            data[idx + 2] = 44;
            data[idx + 3] = Math.round(Math.min(58, 22 + slope * 130));
          } else if (slope > 0.12) {
            data[idx] = 122;
            data[idx + 1] = 92;
            data[idx + 2] = 62;
            data[idx + 3] = Math.round(Math.min(26, slope * 48));
          } else {
            data[idx + 3] = 0;
          }
        }
      }
      cCtx.putImageData(img, 0, 0);
      ctx.drawImage(cCanvas, 0, 0, size, size);
    }
  }

  if (includeParks) {
    ctx.fillStyle = palette.park || '#3d8c4d';
    for (const park of parks || []) {
      if (!park.outer || park.outer.length < 3) continue;
      ctx.beginPath();
      park.outer.forEach(([x, y], idx) => {
        const px = toCx(x * mmPerMeter);
        const py = toCy(y * mmPerMeter);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      for (const hole of park.holes || []) {
        if (!hole || hole.length < 3) continue;
        hole.forEach(([x, y], idx) => {
          const px = toCx(x * mmPerMeter);
          const py = toCy(y * mmPerMeter);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }

    // Paint real Meta/WRI 1m canopy forest floor under dense tree cover so mapped forests match terrain underneath
    if (canopy?.values?.length && canopy.gridSize) {
      const cg = canopy.gridSize;
      const fCanvas = document.createElement('canvas');
      fCanvas.width = cg;
      fCanvas.height = cg;
      const fCtx = fCanvas.getContext('2d');
      if (fCtx) {
        const fImg = fCtx.createImageData(cg, cg);
        const fd = fImg.data;
        const parkCol = new THREE.Color(palette.park || '#3d8c4d');
        const pr = Math.round(parkCol.r * 255);
        const pg = Math.round(parkCol.g * 255);
        const pb = Math.round(parkCol.b * 255);
        for (let r = 0; r < cg; r++) {
          const cy = cg - 1 - r;
          for (let c = 0; c < cg; c++) {
            const h = canopy.values[r * cg + c] || 0;
            const idx = (cy * cg + c) * 4;
            if (h >= 3.5) {
              fd[idx] = pr;
              fd[idx + 1] = pg;
              fd[idx + 2] = pb;
              fd[idx + 3] = Math.round(Math.min(235, 175 + (h - 3.5) * 6));
            } else {
              fd[idx + 3] = 0;
            }
          }
        }
        fCtx.putImageData(fImg, 0, 0);
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(fCanvas, 0, 0, size, size);
        ctx.restore();
      }
    }
  }

  // Paint shallow interior park ponds softly into terrain UV (solid sculpted dimple, NO deep cutout)
  for (const pond of ponds || []) {
    if (!pond?.outer || pond.outer.length < 3) continue;
    ctx.save();
    ctx.beginPath();
    pond.outer.forEach(([x, y], idx) => {
      const px = toCx(x * mmPerMeter);
      const py = toCy(y * mmPerMeter);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    for (const hole of pond.holes || []) {
      if (!hole || hole.length < 3) continue;
      hole.forEach(([x, y], idx) => {
        const px = toCx(x * mmPerMeter);
        const py = toCy(y * mmPerMeter);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    }
    ctx.fillStyle = riverColor || palette.pool || '#8ec0dc';
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.32)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Paint public squares & pedestrian stone plazas cleanly underneath roads/buildings
  if (includePlazas) {
    for (const pl of plazas || []) {
      if (!pl?.outer || pl.outer.length < 3) continue;
      const pts = pl.outer.map(([x, y]) => [toCx(x * mmPerMeter), toCy(y * mmPerMeter)]);
      ctx.save();
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fillStyle = palette.plaza || '#dedbd2';
      ctx.fill();
      ctx.strokeStyle = palette.id === 'nightGold' ? 'rgba(255,255,255,0.08)' : 'rgba(60, 55, 48, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Paint open asphalt parking lots with subtle parking-bay lines for engineering contrast
  if (includeParkings) {
    for (const pk of parkings || []) {
      if (!pk?.outer || pk.outer.length < 3) continue;
      const pts = pk.outer.map(([x, y]) => [toCx(x * mmPerMeter), toCy(y * mmPerMeter)]);
      ctx.save();
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fillStyle = palette.parking || '#545962';
      ctx.fill();

      let longest = 0;
      let angle = 0;
      let cx = 0;
      let cy = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        cx += a[0];
        cy += a[1];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l > longest) {
          longest = l;
          angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
        }
      }
      if (longest >= 12) {
        cx /= pts.length;
        cy /= pts.length;
        ctx.clip();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.strokeStyle = 'rgba(255,255,255,0.20)';
        ctx.lineWidth = Math.max(0.75, longest * 0.012);
        const step = Math.max(5.5, 5.2 * mmPerMeter * (size / Math.max(innerSizeMm, 1)));
        const span = longest * 1.4;
        ctx.beginPath();
        for (let y = -span; y <= span; y += step) {
          ctx.moveTo(-span, y);
          ctx.lineTo(span, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Paint sports fields cleanly without intrusive neon greens; draw thin lines ONLY when user opts in & pitch is real football scale
  if (includePitches) {
    for (const pitch of pitches || []) {
      if (!pitch.outer || pitch.outer.length < 3) continue;
      const pts = pitch.outer.map(([x, y]) => [toCx(x * mmPerMeter), toCy(y * mmPerMeter)]);
      ctx.fillStyle = palette.pitch || '#c9bc9e';
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();

      if (!includePitchLines) continue;

      let longest = 0;
      let angle = 0;
      let cx = 0;
      let cy = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        cx += a[0];
        cy += a[1];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l > longest) {
          longest = l;
          angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
        }
      }
      cx /= pts.length;
      cy /= pts.length;
      const cos = Math.cos(-angle);
      const sin = Math.sin(-angle);
      let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
      for (const [px, py] of pts) {
        const u = (px - cx) * cos - (py - cy) * sin;
        const v = (px - cx) * sin + (py - cy) * cos;
        if (u < uMin) uMin = u;
        if (u > uMax) uMax = u;
        if (v < vMin) vMin = v;
        if (v > vMax) vMax = v;
      }
      const wPx = (uMax - uMin) * 0.84;
      const hPx = (vMax - vMin) * 0.84;
      const metersPerCanvasPx = innerSizeMm / Math.max(mmPerMeter, 1e-6) / size;
      const realLongM = Math.max(wPx, hPx) * metersPerCanvasPx;
      const realShortM = Math.min(wPx, hPx) * metersPerCanvasPx;
      if (realLongM >= 58 && realShortM >= 32 && realLongM / realShortM <= 2.3) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.50)';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(-wPx / 2, -hPx / 2, wPx, hPx);
        ctx.beginPath();
        ctx.moveTo(0, -hPx / 2);
        ctx.lineTo(0, hPx / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(wPx, hPx) * 0.16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  if (includeMainRoads) {
    ctx.strokeStyle = palette.road || '#e8e2d5';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const road of roads || []) {
      if (!road.points || road.points.length < 2 || road.isBridge) continue;
      const wPx = Math.max(2.6, ((road.width * mmPerMeter + 0.9) / innerSizeMm) * size);
      ctx.lineWidth = wPx;
      ctx.beginPath();
      road.points.forEach(([x, y], idx) => {
        const px = toCx(x * mmPerMeter);
        const py = toCy(y * mmPerMeter);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
  }

  if (includeFootways) {
    ctx.strokeStyle = palette.footway || '#e0d8c8';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const fw of footways || []) {
      if (!fw.points || fw.points.length < 2 || fw.isBridge) continue;
      if (fw.isSteps) {
        ctx.save();
        ctx.lineWidth = Math.max(2.6, (0.95 / innerSizeMm) * size);
        ctx.beginPath();
        fw.points.forEach(([x, y], idx) => {
          const px = toCx(x * mmPerMeter);
          const py = toCy(y * mmPerMeter);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.strokeStyle = 'rgba(70, 62, 52, 0.38)';
        ctx.lineWidth = Math.max(1.8, (0.72 / innerSizeMm) * size);
        ctx.setLineDash([2.0, 2.4]);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.lineWidth = Math.max(1.8, (0.68 / innerSizeMm) * size);
      ctx.beginPath();
      fw.points.forEach(([x, y], idx) => {
        const px = toCx(x * mmPerMeter);
        const py = toCy(y * mmPerMeter);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
  }

  // Paint railway station platforms & fountains / swimming pools on top of roads/plazas
  if (includePlatforms) {
    for (const pf of platforms || []) {
      if (!pf?.points || pf.points.length < 2) continue;
      ctx.save();
      if (pf.isArea && pf.points.length >= 3) {
        ctx.fillStyle = palette.footway || '#9b9d9e';
        ctx.beginPath();
        pf.points.forEach(([x, y], idx) => {
          const px = toCx(x * mmPerMeter);
          const py = toCy(y * mmPerMeter);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = palette.footway || '#9b9d9e';
        ctx.lineCap = 'butt';
        ctx.lineWidth = Math.max(2.0, ((pf.width * mmPerMeter) / innerSizeMm) * size);
        ctx.beginPath();
        pf.points.forEach(([x, y], idx) => {
          const px = toCx(x * mmPerMeter);
          const py = toCy(y * mmPerMeter);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (includePools) {
    for (const pool of pools || []) {
      if (!pool?.outer || pool.outer.length < 3) continue;
      ctx.save();
      ctx.beginPath();
      pool.outer.forEach(([x, y], idx) => {
        const px = toCx(x * mmPerMeter);
        const py = toCy(y * mmPerMeter);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = palette.pool || '#64b5d6';
      ctx.fill();
      ctx.strokeStyle = '#f4f1ea';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Paint a crisp 1024x1024 natural mountain relief texture directly from DEM elevation & slope,
 * with hypsometric nature bands, forest tinting, and optional topographic contour lines (izohipse).
 */
function createMountainReliefTexture({
  elevation,
  sizeMeters,
  parks,
  innerSizeMm,
  mmPerMeter,
  paletteId = 'alpine',
  showContours = true,
}) {
  if (typeof document === 'undefined' || !elevation?.values?.length) return null;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const gridSize = elevation.gridSize || Math.round(Math.sqrt(elevation.values.length));
  const vals = elevation.values;
  const minE = elevation.min ?? 0;
  const relief = Math.max(elevation.reliefMeters || (elevation.max - minE) || 1, 1);
  const cellM = sizeMeters / Math.max(gridSize - 1, 1);

  const stops =
    paletteId === 'topo'
      ? [
          [0.0, [82, 134, 88]],
          [0.24, [132, 168, 100]],
          [0.5, [202, 184, 120]],
          [0.74, [182, 132, 92]],
          [0.9, [214, 198, 182]],
          [1.0, [242, 238, 228]],
        ]
      : paletteId === 'canyon'
        ? [
            [0.0, [104, 122, 86]],
            [0.25, [176, 152, 110]],
            [0.52, [196, 132, 90]],
            [0.76, [152, 90, 68]],
            [1.0, [232, 220, 206]],
          ]
        : [
            // 'alpine': rich emerald valleys -> alpine meadow -> granite rock/scree -> snow-dusted ridges
            [0.0, [62, 108, 70]],
            [0.26, [98, 142, 86]],
            [0.52, [146, 142, 118]],
            [0.74, [136, 132, 128]],
            [0.89, [208, 212, 218]],
            [1.0, [244, 246, 249]],
          ];

  const sampleColor = (tNorm) => {
    const t = Math.min(Math.max(tNorm, 0), 1);
    for (let i = 0; i < stops.length - 1; i++) {
      const [t0, c0] = stops[i];
      const [t1, c1] = stops[i + 1];
      if (t <= t1) {
        const f = (t - t0) / Math.max(t1 - t0, 1e-6);
        return [
          c0[0] + (c1[0] - c0[0]) * f,
          c0[1] + (c1[1] - c0[1]) * f,
          c0[2] + (c1[2] - c0[2]) * f,
        ];
      }
    }
    return stops[stops.length - 1][1];
  };

  const sampleBilinear = (gx, gy) => {
    const x0 = Math.min(Math.max(Math.floor(gx), 0), gridSize - 1);
    const y0 = Math.min(Math.max(Math.floor(gy), 0), gridSize - 1);
    const x1 = Math.min(x0 + 1, gridSize - 1);
    const y1 = Math.min(y0 + 1, gridSize - 1);
    const fx = gx - x0;
    const fy = gy - y0;
    const v00 = vals[y0 * gridSize + x0];
    const v10 = vals[y0 * gridSize + x1];
    const v01 = vals[y1 * gridSize + x0];
    const v11 = vals[y1 * gridSize + x1];
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
  };

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const bandCount = 14;

  for (let py = 0; py < size; py++) {
    const v = 1 - py / (size - 1);
    const gy = v * (gridSize - 1);
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const gx = u * (gridSize - 1);

      const e = sampleBilinear(gx, gy);
      const ex = sampleBilinear(Math.min(gx + 0.5, gridSize - 1), gy) - sampleBilinear(Math.max(gx - 0.5, 0), gy);
      const ey = sampleBilinear(gx, Math.min(gy + 0.5, gridSize - 1)) - sampleBilinear(gx, Math.max(gy - 0.5, 0));
      const slope = Math.hypot(ex, ey) / Math.max(cellM, 1);

      const tElev = Math.min(Math.max((e - minE) / relief, 0), 1);
      let [r, g, b] = sampleColor(tElev);

      // Expose darker granite/rock on steep mountain cliffs so peaks pop realistically
      const rockMix = Math.min(Math.max((slope - 0.32) * 0.9, 0), 0.55);
      if (rockMix > 0) {
        const rockR = paletteId === 'canyon' ? 132 : 114;
        const rockG = paletteId === 'canyon' ? 84 : 112;
        const rockB = paletteId === 'canyon' ? 68 : 108;
        r = r * (1 - rockMix) + rockR * rockMix;
        g = g * (1 - rockMix) + rockG * rockMix;
        b = b * (1 - rockMix) + rockB * rockMix;
      }

      if (showContours) {
        const bandPos = tElev * bandCount;
        const frac = bandPos - Math.floor(bandPos);
        const distToLine = Math.min(frac, 1 - frac);
        const isMajor = Math.round(bandPos) % 5 === 0;
        const thresh = isMajor ? 0.045 : 0.025;
        if (distToLine < thresh) {
          const strength = isMajor ? 0.28 : 0.14;
          r *= 1 - strength;
          g *= 1 - strength;
          b *= 1 - strength;
        }
      }

      const idx = (py * size + px) * 4;
      data[idx] = Math.round(r);
      data[idx + 1] = Math.round(g);
      data[idx + 2] = Math.round(b);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle forest canopy tint in wooded valleys
  if (parks?.length) {
    const halfMm = innerSizeMm / 2;
    const toCx = (xMm) => ((xMm + halfMm) / innerSizeMm) * size;
    const toCy = (yNorthMm) => (1 - (yNorthMm + halfMm) / innerSizeMm) * size;
    ctx.save();
    ctx.fillStyle = paletteId === 'canyon' ? 'rgba(66, 94, 58, 0.16)' : 'rgba(38, 88, 48, 0.22)';
    for (const park of parks) {
      if (!park.outer || park.outer.length < 3 || !park.isWooded) continue;
      ctx.beginPath();
      park.outer.forEach(([x, y], idx) => {
        const px = toCx(x * mmPerMeter);
        const py = toCy(y * mmPerMeter);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Sculpted miniature botanical bush/tree dome nestled snugly into the lawn (rich 2–3 lobe organic clusters).
 */
function createMiniatureTreeGeometry(xMm, yNorthMm, groundY, radiusMm, heightMm, variant = 0, simpleDome = false) {
  const stemH = simpleDome ? Math.max(0.1, heightMm * 0.08) : Math.max(0.22, heightMm * 0.16);
  const canopyR = Math.max(simpleDome ? 0.88 : 0.72, radiusMm * (simpleDome ? 1.08 : 1.05));
  const canopyH = Math.max(0.95, heightMm * 0.68);

  const trunk = new THREE.CylinderGeometry(canopyR * 0.32, canopyR * 0.44, stemH + 0.65, 6);
  trunk.translate(xMm, groundY + (stemH - 0.65) / 2, -yNorthMm);

  const crown = new THREE.IcosahedronGeometry(1, 1);
  const sy = variant > 0.55 ? canopyH * 0.64 : canopyH * 0.54;
  crown.scale(canopyR, sy, canopyR * (0.94 + variant * 0.14));
  crown.translate(xMm, groundY + stemH + sy * 0.46, -yNorthMm);

  const parts = [trunk, crown];
  if (!simpleDome && variant > 0.32 && canopyR > 0.72) {
    const lobe = new THREE.IcosahedronGeometry(1, 1);
    const lr = canopyR * 0.74;
    const ly = sy * 0.72;
    const ang = variant * Math.PI * 6;
    lobe.scale(lr, ly, lr);
    lobe.translate(
      xMm + Math.cos(ang) * canopyR * 0.46,
      groundY + stemH + ly * 0.42,
      -(yNorthMm + Math.sin(ang) * canopyR * 0.46)
    );
    parts.push(lobe);
  }
  if (!simpleDome && variant > 0.66 && canopyR > 0.78) {
    const lobe2 = new THREE.IcosahedronGeometry(1, 1);
    const lr2 = canopyR * 0.64;
    const ly2 = sy * 0.64;
    const ang2 = variant * Math.PI * 6 + 2.3;
    lobe2.scale(lr2, ly2, lr2);
    lobe2.translate(
      xMm + Math.cos(ang2) * canopyR * 0.48,
      groundY + stemH + ly2 * 0.38,
      -(yNorthMm + Math.sin(ang2) * canopyR * 0.48)
    );
    parts.push(lobe2);
  }

  return parts;
}

function createDrapedRibbonWallGeometry(pointsMm, widthMm, heightAboveY, sampleY, baseEmbedMm = 1.1) {
  if (!pointsMm || pointsMm.length < 2) return null;
  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const halfW = widthMm * 0.5;

  for (let i = 0; i < pointsMm.length - 1; i++) {
    const p0 = pointsMm[i];
    const p1 = pointsMm[i + 1];
    const segLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (segLen < 0.08) continue;
    const steps = Math.max(1, Math.min(16, Math.ceil(segLen / 1.8)));
    const ux = (p1[0] - p0[0]) / segLen;
    const uy = (p1[1] - p0[1]) / segLen;
    const nx = -uy * halfW;
    const ny = ux * halfW;

    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const ax = p0[0] + (p1[0] - p0[0]) * t0;
      const ay = p0[1] + (p1[1] - p0[1]) * t0;
      const bx = p0[0] + (p1[0] - p0[0]) * t1;
      const by = p0[1] + (p1[1] - p0[1]) * t1;

      const yA = sampleY(ax, ay);
      const yB = sampleY(bx, by);
      const botA = Math.max(0.0, yA - baseEmbedMm);
      const botB = Math.max(0.0, yB - baseEmbedMm);
      const topA = yA + heightAboveY;
      const topB = yB + heightAboveY;

      const p0Lb = [ax + nx, botA, -(ay + ny)];
      const p0Rb = [ax - nx, botA, -(ay - ny)];
      const p0Lt = [ax + nx, topA, -(ay + ny)];
      const p0Rt = [ax - nx, topA, -(ay - ny)];

      const p1Lb = [bx + nx, botB, -(by + ny)];
      const p1Rb = [bx - nx, botB, -(by - ny)];
      const p1Lt = [bx + nx, topB, -(by + ny)];
      const p1Rt = [bx - nx, topB, -(by - ny)];

      // Outward CCW faces
      pushTri(p0Rt, p1Rt, p1Lt); pushTri(p0Rt, p1Lt, p0Lt); // Top (+Y)
      pushTri(p0Rb, p1Rb, p1Rt); pushTri(p0Rb, p1Rt, p0Rt); // Right
      pushTri(p1Lb, p0Lb, p0Lt); pushTri(p1Lb, p0Lt, p1Lt); // Left
      pushTri(p0Lb, p0Rb, p0Rt); pushTri(p0Lb, p0Rt, p0Lt); // Start cap
      pushTri(p1Rb, p1Lb, p1Lt); pushTri(p1Rb, p1Lt, p1Rt); // End cap
      pushTri(p0Rb, p0Lb, p1Lb); pushTri(p0Rb, p1Lb, p1Rb); // Bottom (-Y)
    }
  }

  if (positions.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

function createSteppedPathGeometry(p0Mm, p1Mm, widthMm, sampleLandY) {
  const dx = p1Mm[0] - p0Mm[0];
  const dy = p1Mm[1] - p0Mm[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.14) return null;

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy * (widthMm * 0.5);
  const ny = ux * (widthMm * 0.5);
  const nSteps = Math.max(2, Math.min(18, Math.round(len / 0.72)));
  const overlap = Math.min(0.12, (len / nSteps) * 0.16);

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  for (let k = 0; k < nSteps; k++) {
    const t0 = k / nSteps;
    const t1 = (k + 1) / nSteps;
    const ax = p0Mm[0] + dx * t0 - ux * overlap;
    const ay = p0Mm[1] + dy * t0 - uy * overlap;
    const bx = p0Mm[0] + dx * t1 + ux * overlap;
    const by = p0Mm[1] + dy * t1 + uy * overlap;
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5;

    const yA = sampleLandY(ax, ay);
    const yB = sampleLandY(bx, by);
    const yM = sampleLandY(mx, my);
    // Flat horizontal tread cap slightly raised (+0.44 mm) so steps read clearly on hillside paths
    const riserPulse = (k % 2 === 0 ? 0.08 : 0.0);
    const topY = Math.max(yA, yB, yM) + 0.42 + riserPulse;
    const botY = Math.max(0.0, Math.min(topY - 0.35, Math.min(yA, yB, yM) - 0.55));

    const p0Lb = [ax + nx, botY, -(ay + ny)];
    const p0Rb = [ax - nx, botY, -(ay - ny)];
    const p0Lt = [ax + nx, topY, -(ay + ny)];
    const p0Rt = [ax - nx, topY, -(ay - ny)];

    const p1Lb = [bx + nx, botY, -(by + ny)];
    const p1Rb = [bx - nx, botY, -(by - ny)];
    const p1Lt = [bx + nx, topY, -(by + ny)];
    const p1Rt = [bx - nx, topY, -(by - ny)];

    pushTri(p0Rt, p1Rt, p1Lt); pushTri(p0Rt, p1Lt, p0Lt); // Top (+Y)
    pushTri(p0Rb, p1Rb, p1Rt); pushTri(p0Rb, p1Rt, p0Rt); // Right
    pushTri(p1Lb, p0Lb, p0Lt); pushTri(p1Lb, p0Lt, p1Lt); // Left
    pushTri(p0Lb, p0Rb, p0Rt); pushTri(p0Lb, p0Rt, p0Lt); // Start riser
    pushTri(p1Rb, p1Lb, p1Lt); pushTri(p1Rb, p1Lt, p1Rt); // End riser
    pushTri(p0Rb, p0Lb, p1Lb); pushTri(p0Rb, p1Lb, p1Rb); // Bottom (-Y)
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

function createSupplementBridgePiersGeometry(
  pointsMm,
  widthMm,
  sampleSurfaceY,
  sampleLandY,
  isPointOnLand,
  layerLevel = 1,
  targetSpacingMm = 14.5
) {
  if (!pointsMm || pointsMm.length < 2) return null;
  const cumLen = [0];
  for (let i = 1; i < pointsMm.length; i++) {
    cumLen.push(cumLen[i - 1] + Math.hypot(pointsMm[i][0] - pointsMm[i - 1][0], pointsMm[i][1] - pointsMm[i - 1][1]));
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen < 22) return null;

  const sampleAtDist = (dist) => {
    const clamped = Math.max(0, Math.min(totalLen, dist));
    let segIdx = 0;
    while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < clamped) segIdx++;
    const segLen = Math.max(1e-5, cumLen[segIdx + 1] - cumLen[segIdx]);
    const localT = (clamped - cumLen[segIdx]) / segLen;
    const a = pointsMm[segIdx];
    const b = pointsMm[segIdx + 1];
    return {
      x: a[0] + (b[0] - a[0]) * localT,
      y: a[1] + (b[1] - a[1]) * localT,
      angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
    };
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
      if (isPointOnLand(px, py)) bestY = Math.max(bestY, sampleLandY(px, py));
    }
    const maxScan = Math.min(totalLen * 0.16, 4.5);
    for (const frac of [0.33, 0.66, 1.0]) {
      const s = sampleAtDist(fromStart ? maxScan * frac : totalLen - maxScan * frac);
      if (isPointOnLand(s.x, s.y)) bestY = Math.max(bestY, sampleLandY(s.x, s.y));
    }
    return bestY;
  };

  const bankStartY = sampleBankAnchorY(true);
  const bankEndY = sampleBankAnchorY(false);
  let extraClearance = 0;
  for (let k = 1; k <= 7; k++) {
    const t = k / 8;
    const s = sampleAtDist(t * totalLen);
    const lin = bankStartY * (1 - t) + bankEndY * t;
    const surf = sampleSurfaceY(s.x, s.y);
    if (surf + 0.75 > lin + 0.5) {
      extraClearance = Math.max(extraClearance, (surf + 0.75 - (lin + 0.5)) / Math.max(0.35, Math.sin(t * Math.PI)));
    }
  }
  const extraLayerLift = Math.max(0, Math.min(2, (Number(layerLevel) || 1) - 1)) * 1.15;
  const deckAtFraction = (t) => {
    const lin = bankStartY * (1 - t) + bankEndY * t;
    const camber =
      Math.sin(t * Math.PI) *
      (Math.min(0.35, totalLen * 0.014) + Math.min(1.6, extraLayerLift > 0 ? Math.max(0.4, extraClearance) : extraClearance));
    return lin + 0.34 + extraLayerLift + camber;
  };

  const deckThick = Math.max(0.55, Math.min(0.95, widthMm * 0.22));
  const bridgeW = Math.max(widthMm * 1.06, 2.2);
  const spanCount = Math.min(14, Math.max(6, Math.round(totalLen / targetSpacingMm)));

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushBox = (cx, cy, botY, topY, wAlong, wAcross, angleRad) => {
    if (topY - botY < 0.45) return;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const hx = wAlong * 0.5;
    const hz = wAcross * 0.5;
    const v = (lx, y, lz) => [cx + lx * cos - lz * sin, y, -(cy + lx * sin + lz * cos)];
    const b0 = v(-hx, botY, -hz), b1 = v(hx, botY, -hz), b2 = v(hx, botY, hz), b3 = v(-hx, botY, hz);
    const t0 = v(-hx, topY, -hz), t1 = v(hx, topY, -hz), t2 = v(hx, topY, hz), t3 = v(-hx, topY, hz);
    pushTri(b0, b1, t1); pushTri(b0, t1, t0);
    pushTri(b1, b2, t2); pushTri(b1, t2, t1);
    pushTri(b2, b3, t3); pushTri(b2, t3, t2);
    pushTri(b3, b0, t0); pushTri(b3, t0, t3);
    pushTri(t0, t1, t2); pushTri(t0, t2, t3);
    pushTri(b0, b2, b1); pushTri(b0, b3, b2);
  };

  for (let p = 1; p < spanCount; p++) {
    const t = p / spanCount;
    const s = sampleAtDist(t * totalLen);
    const deckY = deckAtFraction(t);
    const groundY = sampleSurfaceY(s.x, s.y);
    const clearance = deckY - groundY;
    if (clearance < 0.55) continue;

    const topY = deckY - deckThick * 0.62;
    const botY = Math.max(0.0, groundY - 0.8);
    const pierThickAlong = Math.max(0.85, Math.min(1.45, bridgeW * 0.24));
    const pierWidthAcross = bridgeW * 0.78;
    // Crisp architectural concrete pier + slight footing collar on long river spans (watertight & support-free)
    pushBox(s.x, s.y, botY, topY, pierThickAlong, pierWidthAcross, s.angle);
    if (groundY < 0.5 && clearance >= 1.8) {
      pushBox(s.x, s.y, botY, Math.min(topY - 0.6, botY + 1.35), pierThickAlong * 1.25, pierWidthAcross * 1.08, s.angle);
    }
  }

  if (positions.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Consolidate noisy OSM bridge ways into clean, predictable crossings:
 * 1) Discard tiny dry-land culvert/stub bridges (< 3.2mm without water or valley clearance)
 * 2) Stitch collinear end-to-end segments into unified spans
 * 3) Merge parallel dual carriageways, flanking sidewalks & tram tracks into ONE architectural bridge
 */
function consolidateBridgeChains(rawItems, sampleSurfaceY, sampleLandY, isPointOnLand) {
  const chainLen = (pts) => {
    let s = 0;
    for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return s;
  };
  const chainMid = (pts) => pts[Math.floor(pts.length / 2)];
  const chainDir = (pts) => {
    const a = pts[0];
    const b = pts[pts.length - 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l, Math.hypot(dx, dy)];
  };

  // 1) Keep only meaningful bridges (spanning water, highway flyovers/ramps >= 1.5mm, valley clearance >= 0.85mm, or span >= 3.2mm)
  let items = [];
  for (const item of rawItems) {
    if (!item.chain || item.chain.length < 2) continue;
    const len = chainLen(item.chain);
    if (len < 0.8) continue;
    const mid = chainMid(item.chain);
    const start = item.chain[0];
    const end = item.chain[item.chain.length - 1];
    const bankDrop = Math.max(sampleLandY(start[0], start[1]), sampleLandY(end[0], end[1])) - sampleSurfaceY(mid[0], mid[1]);
    const hasWaterUnder = !isPointOnLand(mid[0], mid[1]);
    const minSpan = item.isHighway || (item.layer || 0) >= 1 ? 1.5 : 3.2;
    if (len < minSpan && !hasWaterUnder && bankDrop < 0.85) continue;
    items.push({
      chain: item.chain,
      widthMm: item.widthMm,
      len,
      layer: Number(item.layer) || 0,
      isHighway: Boolean(item.isHighway),
    });
  }

  // 2) Iteratively stitch collinear end-to-end segments (within 1.6mm & heading diff < 32 deg)
  let stitched = true;
  while (stitched) {
    stitched = false;
    for (let i = 0; i < items.length && !stitched; i++) {
      for (let j = i + 1; j < items.length && !stitched; j++) {
        const A = items[i].chain;
        const B = items[j].chain;
        const a0 = A[0], a1 = A[A.length - 1];
        const b0 = B[0], b1 = B[B.length - 1];
        const tanAEnd = [a1[0] - A[A.length - 2][0], a1[1] - A[A.length - 2][1]];
        const tanAStart = [A[1][0] - a0[0], A[1][1] - a0[1]];
        const tanBStart = [B[1][0] - b0[0], B[1][1] - b0[1]];
        const tanBEnd = [b1[0] - B[B.length - 2][0], b1[1] - B[B.length - 2][1]];
        const align = (u, v) => {
          const lu = Math.hypot(u[0], u[1]);
          const lv = Math.hypot(v[0], v[1]);
          if (lu < 1e-4 || lv < 1e-4) return 0;
          return (u[0] * v[0] + u[1] * v[1]) / (lu * lv);
        };

        let mergedChain = null;
        if (Math.hypot(a1[0] - b0[0], a1[1] - b0[1]) < 1.6 && align(tanAEnd, tanBStart) > 0.85) {
          mergedChain = [...A, ...B.slice(1)];
        } else if (Math.hypot(b1[0] - a0[0], b1[1] - a0[1]) < 1.6 && align(tanBEnd, tanAStart) > 0.85) {
          mergedChain = [...B, ...A.slice(1)];
        } else if (Math.hypot(a1[0] - b1[0], a1[1] - b1[1]) < 1.6 && align(tanAEnd, [-tanBEnd[0], -tanBEnd[1]]) > 0.85) {
          mergedChain = [...A, ...[...B].reverse().slice(1)];
        } else if (Math.hypot(a0[0] - b0[0], a0[1] - b0[1]) < 1.6 && align([-tanAStart[0], -tanAStart[1]], tanBStart) > 0.85) {
          mergedChain = [...[...B].reverse(), ...A.slice(1)];
        }

        if (mergedChain) {
          const w = Math.max(items[i].widthMm, items[j].widthMm);
          items[i] = {
            chain: mergedChain,
            widthMm: w,
            len: chainLen(mergedChain),
            layer: Math.max(items[i].layer || 0, items[j].layer || 0),
            isHighway: items[i].isHighway || items[j].isHighway,
          };
          items.splice(j, 1);
          stitched = true;
        }
      }
    }
  }

  // 3) Merge parallel ways (dual lanes + sidewalks + trams) into ONE clean bridge crossing
  items.sort((a, b) => (b.len + b.widthMm * 5) - (a.len + a.widthMm * 5));
  const unified = [];
  for (const cand of items) {
    const [ux, uy, chordC] = chainDir(cand.chain);
    const cStart = cand.chain[0];
    const cMid = chainMid(cand.chain);
    const cEnd = cand.chain[cand.chain.length - 1];

    let absorbed = false;
    for (const u of unified) {
      if ((u.layer || 0) !== (cand.layer || 0)) continue;
      const cosAngle = Math.abs(ux * u.dx + uy * u.dy);
      if (cosAngle < 0.93) continue; // > ~21 deg difference -> distinct crossing

      const project = (pt) => {
        const vx = pt[0] - u.origin[0];
        const vy = pt[1] - u.origin[1];
        const along = vx * u.dx + vy * u.dy;
        const signedPerp = -vx * u.dy + vy * u.dx;
        const perp = Math.abs(signedPerp);
        return { along, signedPerp, perp };
      };

      const pMid = project(cMid);
      const pS = project(cStart);
      const pE = project(cEnd);
      if (pMid.perp > 5.5 && Math.min(pS.perp, pE.perp) > 5.5) continue;
      if (Math.max(pS.perp, pE.perp) > 7.5 && pMid.perp > 5.5) continue;

      const sMin = Math.min(pS.along, pE.along);
      const sMax = Math.max(pS.along, pE.along);
      const overlap = Math.min(u.chordLen, sMax) - Math.max(0, sMin);
      const minChord = Math.max(1e-4, Math.min(u.chordLen, chordC));
      const inBoundsMid = pMid.along >= -2.0 && pMid.along <= u.chordLen + 2.0;

      if (overlap / minChord >= 0.35 || inBoundsMid) {
        u.minPerp = Math.min(u.minPerp, pMid.signedPerp - cand.widthMm * 0.5);
        u.maxPerp = Math.max(u.maxPerp, pMid.signedPerp + cand.widthMm * 0.5);
        u.widthMm = Math.min(8.2, Math.max(u.widthMm, u.maxPerp - u.minPerp + 0.25));
        u.baseMaxW = Math.max(u.baseMaxW, cand.widthMm);
        absorbed = true;
        break;
      }
    }

    if (!absorbed) {
      const [dx, dy, chordLen] = chainDir(cand.chain);
      unified.push({
        chain: cand.chain,
        widthMm: cand.widthMm,
        baseMaxW: cand.widthMm,
        minPerp: -cand.widthMm * 0.5,
        maxPerp: cand.widthMm * 0.5,
        len: cand.len,
        layer: cand.layer || 0,
        origin: cand.chain[0],
        dx,
        dy,
        chordLen,
      });
    }
  }

  for (const u of unified) {
    const centerShift = (u.minPerp + u.maxPerp) * 0.5;
    if (Math.abs(centerShift) > 0.05) {
      u.chain = u.chain.map(([x, y]) => [x - u.dy * centerShift, y + u.dx * centerShift]);
    }
  }

  return unified;
}

/**
 * Build:
 * 1) High-detail architectural 3D model with procedural 3D window grids, roof parapets & rooftop HVAC units
 * 2) Open river cutouts all the way to Z = 0 (light-blue paper sits underneath — rivers are NOT printed!)
 * 3) Footpaths, sports courts (pitches), railways, bridges, and lush boulevard/park tree clusters
 * 4) Choice of authentic Monochrome 3D-Printer PLA OR Lichtbild Full-Color SLS preview + optional LED backlighting
 * 5) 100% watertight Z-up Binary STL ready for SLA / SLS / fine FDM printing!
 */
export function buildCityModel(mapData, options) {
  const {
    printSizeMm = 200,
    renderStyle = 'monochrome',
    colorPaletteId = 'alpineClassic',
    filamentId = 'matteWhite',
    riverPaperId = 'skyBlue',
    frameId = 'black',
    heightScale = 1.2,
    terrainExaggeration: rawTerrainExaggeration,
    // Independent granular layer toggles
    includeBuildings = true,
    includeParks = true,
    includeParkings = true,
    includePlazas = true,
    includeWalls = true,
    includePiers = false,
    includePools = false,
    includePlatforms = false,
    includeSilos = false,
    includeRoofColors = true,
    includeMainRoads = true,
    includeFootways = true,
    includeBridges = true,
    includeRailways = true,
    includePitches = true,
    includePitchLines = false,
    cutoutRivers = true,
    riverMode = 'cutout',
    riverDepthMm = 1.65,
    visualOnly = false,
    includeParkTrees = true,
    includeBoulevardTrees = true,
    treeDensity = 1.0,
    treeScale = 1.0,
    includeWindows = true,
    includeWindowsInStl = true,
    windowMinHeightM = 10.5,
    windowScale = 1.0,
    windowDepthMm = 0.16,
    includeRoofDetails = true,
    enhanceRoofs = true,
    enhanceLandmarks = true,
    nozzleMm = 0.2,
    bridgeGuardrails = true,
    minBuildingAreaMm2 = 0.2,
    simpleTreeDomes = false,
    includePlaque = false,
    includeFrameInStl = false,
    plaqueTitle = '',
    plaqueSubtitle = '',
    markerPos = null,
    highlightBuilding = null,
    includeConstruction = true,
    highlightConstruction = false,
    plannedBuildings = [],
    ledEnabled = false,
    ledPresetId = 'warm',
    ledIntensity = 1.2,
    // Mountain / Nature Relief Mode options
    mapMode = 'city',
    mountainPaletteId = 'alpine',
    mountainContours = true,
    mountainStepped = false,
    showMountainRoads = false,
  } = options;

  const reliefMeters = Number(mapData?.elevation?.reliefMeters) || 0;
  const terrainExaggeration =
    rawTerrainExaggeration === undefined || rawTerrainExaggeration === null
      ? reliefMeters > 35
        ? Number(Math.min(0.78, 0.6 + ((reliefMeters - 35) / 25) * 0.18).toFixed(3))
        : 0.6
      : Number(rawTerrainExaggeration);

  const isMountain = mapData.mode === 'mountain' || mapMode === 'mountain';
  const effectiveBuildings = isMountain ? false : includeBuildings;
  const effectiveParks = isMountain ? false : includeParks;
  const effectiveParkings = isMountain ? false : includeParkings;
  const effectivePlazas = isMountain ? false : includePlazas;
  const effectiveWalls = isMountain ? false : includeWalls;
  const effectivePiers = isMountain ? false : includePiers;
  const effectivePools = isMountain ? false : includePools;
  const effectivePlatforms = isMountain ? false : includePlatforms;
  const effectiveSilos = isMountain ? false : includeSilos;
  const effectiveRoofColors = isMountain ? false : includeRoofColors;
  const effectiveMainRoads = isMountain ? showMountainRoads : includeMainRoads;
  const effectiveFootways = isMountain ? false : includeFootways;
  const effectiveBridges = isMountain ? false : includeBridges;
  const effectiveRailways = isMountain ? false : includeRailways;
  const effectivePitches = isMountain ? false : includePitches;
  const effectiveParkTrees = isMountain ? false : includeParkTrees;
  const effectiveBoulevardTrees = isMountain ? false : includeBoulevardTrees;
  const effectiveLandmarks = isMountain ? false : enhanceLandmarks;

  const isColorMode = renderStyle === 'studioColor';
  const palette = COLOR_PALETTES[colorPaletteId] || COLOR_PALETTES.alpineClassic;
  const filament = FILAMENT_COLORS[filamentId] || FILAMENT_COLORS.matteWhite;
  const riverPaper = RIVER_PAPER_COLORS[riverPaperId] || RIVER_PAPER_COLORS.skyBlue;
  const frameStyle = FRAME_STYLES[frameId] || FRAME_STYLES.black;
  const ledPreset = LED_PRESETS[ledPresetId] || LED_PRESETS.warm;

  const sizeMeters = mapData.sizeMeters || 900;
  const frameBorderMm = frameStyle.hasFrame ? Math.min(22, Math.max(10, printSizeMm * 0.058)) : 0;
  const plaqueStripMm = includePlaque ? Math.max(14, printSizeMm * 0.095) : 0;

  // printSizeMm is the exact net 3D-printed model tile size (without frame); visual frame wraps outside it
  const innerSizeMm = printSizeMm;
  const innerHalfMm = innerSizeMm / 2;
  const outerWidthMm = innerSizeMm + frameBorderMm * 2;
  const mmPerMeter = innerSizeMm / sizeMeters;
  const rawBase =
    options.baseThicknessMm !== undefined && options.baseThicknessMm !== null
      ? Number(options.baseThicknessMm)
      : Number(riverDepthMm) >= 0.8
        ? Number(riverDepthMm)
        : 1.6;
  const baseThicknessMm = Math.min(5.0, Math.max(0.8, Number.isFinite(rawBase) ? rawBase : 1.6));

  const visualGroup = new THREE.Group();
  visualGroup.name = 'ReljefVisualModel';

  const layerHeightMm = nozzleMm >= 0.35 ? 0.16 : 0.08;
  const layerBumpTex = typeof document !== 'undefined' ? createFdmLayerBumpTexture() : null;
  const layerBumpScale = nozzleMm >= 0.35 ? 0.075 : 0.022;

  // Materials: Authentic Porcelain SLS / Multi-Color 3D Print Palettes vs Single-Color Matte PLA
  const plaMaterial = new THREE.MeshStandardMaterial({
    color: isColorMode ? palette.building : filament.filament,
    roughness: isColorMode ? 0.56 : 0.85,
    metalness: isColorMode ? 0.02 : 0.01,
    bumpMap: layerBumpTex,
    bumpScale: layerBumpScale,
  });

  const roofMaterial = isColorMode
    ? new THREE.MeshStandardMaterial({
        color: palette.roof,
        roughness: 0.62,
        metalness: 0.02,
        bumpMap: layerBumpTex,
        bumpScale: layerBumpScale,
      })
    : plaMaterial;

  const bridgeMaterial = isColorMode
    ? new THREE.MeshStandardMaterial({
        color: palette.bridge,
        roughness: 0.58,
        metalness: 0.02,
        bumpMap: layerBumpTex,
        bumpScale: layerBumpScale,
      })
    : plaMaterial;

  // 1. Water mask for open river cutouts & shallow sculpted park ponds
  const waterMask = cutoutRivers
    ? buildWaterMask({
        waterPolygons: mapData.waterPolygons,
        waterLines: mapData.waterLines,
        innerSizeMm,
        mmPerMeter,
        res: 256,
      })
    : null;

  const colorTerrainTex = isColorMode
    ? isMountain
      ? createMountainReliefTexture({
          elevation: mapData.elevation,
          sizeMeters,
          parks: mapData.parks,
          innerSizeMm,
          mmPerMeter,
          paletteId: mountainPaletteId,
          showContours: mountainContours,
        })
      : createColorTerrainTexture({
          parks: mapData.parks,
          canopy: mapData.canopy || null,
          landcover: mapData.landcover || null,
          parkings: mapData.parkings || [],
          plazas: mapData.plazas || [],
          ponds: waterMask?.pondPolygons || [],
          pools: mapData.pools || [],
          platforms: mapData.platforms || [],
          pitches: mapData.pitches,
          roads: mapData.roads,
          footways: mapData.footways,
          elevation: mapData.elevation,
          sizeMeters,
          innerSizeMm,
          mmPerMeter,
          palette,
          riverColor: riverPaper.color,
          includeParks: effectiveParks,
          includeParkings: effectiveParkings,
          includePlazas: effectivePlazas,
          includePools: effectivePools,
          includePlatforms: effectivePlatforms,
          includeMainRoads: effectiveMainRoads,
          includeFootways: effectiveFootways,
          includePitches: effectivePitches,
          includePitchLines,
        })
    : null;

  const terrainMaterial = isColorMode
    ? new THREE.MeshStandardMaterial({
        color: colorTerrainTex ? '#ffffff' : palette.ground,
        map: colorTerrainTex || null,
        roughness: 0.90,
        metalness: 0.0,
      })
    : plaMaterial;

  // Clean architectural slate cutaway cross-section for outer terrain edges (no streaked vertical UVs)
  const skirtMaterial = isColorMode
    ? new THREE.MeshStandardMaterial({
        color: '#4d5055',
        roughness: 0.82,
        metalness: 0.02,
      })
    : plaMaterial;

  const treeMaterialDark = isColorMode
    ? new THREE.MeshStandardMaterial({ color: palette.treeDark, roughness: 0.78, metalness: 0.0 })
    : plaMaterial;

  const treeMaterialLight = isColorMode
    ? new THREE.MeshStandardMaterial({ color: palette.treeLight, roughness: 0.76, metalness: 0.0 })
    : plaMaterial;

  const roadMaterial = isColorMode
    ? new THREE.MeshStandardMaterial({ color: palette.road, roughness: 0.72, metalness: 0.01 })
    : plaMaterial;

  // Subtle natural recessed PLA crevice shadow instead of fake dark painted dots
  const windowShadeColor = isColorMode
    ? '#d2cdc3'
    : filamentId === 'charcoal' || filamentId === 'matteBlack'
      ? '#16171a'
      : '#d5d0c6';
  const windowGlassMaterial = new THREE.MeshStandardMaterial({
    color: windowShadeColor,
    roughness: 0.90,
    metalness: 0.0,
  });

  const printGeometries = [];

  const activeLandmarks = effectiveLandmarks
    ? findLandmarksInBounds(mapData.center.lat, mapData.center.lon, sizeMeters, mapData.bearingDeg || 0)
    : [];

  const bridgeLandmarks = activeLandmarks.filter((lm) => lm.isBridge && lm.bridgeHalfLenM);
  const isInsideBridgeLandmark = (chainMm) => {
    if (bridgeLandmarks.length === 0 || !chainMm || chainMm.length < 2) return false;
    const midIdx = Math.floor(chainMm.length / 2);
    const samplePts = [chainMm[0], chainMm[midIdx], chainMm[chainMm.length - 1]];
    let hits = 0;
    for (const [pxMm, pyMm] of samplePts) {
      const px = pxMm / mmPerMeter;
      const py = pyMm / mmPerMeter;
      for (const lm of bridgeLandmarks) {
        const dx = px - lm.xMeters;
        const dy = py - lm.yMeters;
        const rad = ((lm.rotationDeg || 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const rawU = dx * cos + dy * sin;
        const rawV = -dx * sin + dy * cos;
        const u = lm.bridgeAxis === 'z' ? rawV : rawU;
        const v = lm.bridgeAxis === 'z' ? rawU : rawV;
        if (Math.abs(u) <= lm.bridgeHalfLenM && Math.abs(v) <= lm.bridgeHalfWidM) {
          hits++;
          break;
        }
      }
    }
    return hits >= 2;
  };

  // 2. Watertight Terrain Block with Z=0 open rivers & shallow interior ponds (high-res 152x152 mesh in Mountain mode!)
  const { terrainGeometry, waterGeometry, hasRecessedWater, waterPercent, sampleSurfaceY, sampleLandY, isPointOnLand } =
    createSmoothRecessedTerrainAndWater({
      innerSizeMm,
      baseThicknessMm,
      elevation: mapData.elevation,
      sizeMeters,
      mmPerMeter,
      terrainExaggeration,
      waterMask,
      recessDepthMm: Math.min(Math.max(Number(riverDepthMm) || 1.65, 0.5), 3.2),
      segments: isMountain ? 152 : 128,
      maxReliefRatio: isMountain ? 0.36 : 0.24,
      contourSteps: isMountain && mountainStepped ? 18 : 0,
    });

  const terrainMesh = new THREE.Mesh(terrainGeometry, [terrainMaterial, skirtMaterial]);
  terrainMesh.name = 'ReljefTerrainMesh';
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  terrainMesh.userData = { animStage: 'terrain', animStyle: 'growY', animSubDelay: 0 };
  visualGroup.add(terrainMesh);
  if (!visualOnly) {
    printGeometries.push(terrainGeometry.clone());
  }

  // Optional 0.6 mm full-footprint base plate for 1-pause Light Blue -> Matte White PLA swap on A1
  const isFilamentSwapRiver = cutoutRivers && riverMode === 'filamentSwap' && hasRecessedWater;
  if (isFilamentSwapRiver && !visualOnly) {
    const riverSlab = new THREE.BoxGeometry(innerSizeMm, 0.6, innerSizeMm);
    riverSlab.translate(0, 0.3, 0);
    printGeometries.push(riverSlab);
  }

  // 2b. Smooth Conformal Light-Blue Water Surface seated cleanly inside the beveled channel
  // (Visual studio preview ONLY — NOT in STL, so the printed STL has either Z=0 cutout or 0.6mm base!)
  if (waterGeometry) {
    const paperTex = createPaperTexture(riverPaper.color);
    const waterMat = new THREE.MeshStandardMaterial({
      color: paperTex ? '#ffffff' : riverPaper.color,
      map: paperTex || null,
      roughness: ledEnabled ? 0.25 : 0.30,
      metalness: 0.08,
      emissive: ledEnabled ? new THREE.Color(riverPaper.glowColor) : new THREE.Color('#000000'),
      emissiveIntensity: ledEnabled ? 0.55 * ledIntensity : 0,
    });
    const waterMesh = new THREE.Mesh(waterGeometry, waterMat);
    waterMesh.name = 'ReljefWaterMesh';
    if (isFilamentSwapRiver) {
      waterMesh.position.y = 0.62;
    }
    waterMesh.receiveShadow = true;
    waterMesh.userData = { animStage: 'water', animStyle: 'growY', animSubDelay: 0 };
    visualGroup.add(waterMesh);
  }

  if (ledEnabled && hasRecessedWater) {
    const riverGlowLight = new THREE.PointLight(riverPaper.glowColor, 16 * ledIntensity, innerSizeMm * 0.9, 1.8);
    riverGlowLight.position.set(0, baseThicknessMm + 6, 0);
    riverGlowLight.userData = { animStage: 'finishing', animStyle: 'ledFade', animSubDelay: 0 };
    visualGroup.add(riverGlowLight);
  }

  // Parks are now baked crisply into the 1536x1536 terrain UV texture in Lichtbild Color mode (zero Z-fighting!)

  // 3. Independent Infrastructure Layers: Main Roads, Consolidated Bridges, Footpaths & Railways
  const boulevardTreeSeeds = [];
  const roadGeoms = [];
  const rawBridgeItems = [];
  const bridgeGeoms = [];

  const clipPolyline = (ptsMeters) => {
    const chains = [];
    let current = [];
    for (let i = 0; i < ptsMeters.length - 1; i++) {
      const a = [ptsMeters[i][0] * mmPerMeter, ptsMeters[i][1] * mmPerMeter];
      const b = [ptsMeters[i + 1][0] * mmPerMeter, ptsMeters[i + 1][1] * mmPerMeter];
      const clipped = clipSegmentToSquare(a, b, innerHalfMm - 0.95);
      if (!clipped) {
        if (current.length >= 2) chains.push(current);
        current = [];
        continue;
      }
      if (current.length === 0) {
        current.push(clipped[0], clipped[1]);
      } else {
        const last = current[current.length - 1];
        if (Math.hypot(last[0] - clipped[0][0], last[1] - clipped[0][1]) < 0.08) {
          current.push(clipped[1]);
        } else {
          if (current.length >= 2) chains.push(current);
          current = [clipped[0], clipped[1]];
        }
      }
    }
    if (current.length >= 2) chains.push(current);
    return chains;
  };

  const minMainRoadWidth = nozzleMm >= 0.38 ? 0.95 : 0.75;
  // 3a. Main & Secondary Roads + Collect Bridge Ways for Consolidation
  for (const road of mapData.roads || []) {
    const widthMm = isMountain
      ? Math.max(0.55, Math.min(road.width * mmPerMeter * 2.2, 1.2))
      : Math.max(minMainRoadWidth, Math.min(road.width * mmPerMeter, 4.4));

    if (road.isBridge) {
      if (!effectiveBridges) continue;
      for (const chain of clipPolyline(road.points)) {
        if (isInsideBridgeLandmark(chain)) continue;
        rawBridgeItems.push({
          chain,
          widthMm,
          layer: road.layer || 1,
          isHighway: Boolean(road.isHighway),
        });
      }
      continue;
    }

    if (!effectiveMainRoads) continue;
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = [road.points[i][0] * mmPerMeter, road.points[i][1] * mmPerMeter];
      const b = [road.points[i + 1][0] * mmPerMeter, road.points[i + 1][1] * mmPerMeter];
      const clipped = clipSegmentToSquare(a, b, innerHalfMm - 0.95);
      if (!clipped) continue;

      const mx = (clipped[0][0] + clipped[1][0]) / 2;
      const my = (clipped[0][1] + clipped[1][1]) / 2;
      const p0Land = isPointOnLand(clipped[0][0], clipped[0][1]);
      const p1Land = isPointOnLand(clipped[1][0], clipped[1][1]);
      const midLand = isPointOnLand(mx, my);
      if (!midLand || (!p0Land && !p1Land)) continue;

      const g = createDrapedRoadSegmentGeometry(clipped[0], clipped[1], widthMm, sampleSurfaceY, sampleLandY, false);
      if (g) roadGeoms.push(g);

      if (effectiveBoulevardTrees && road.isBoulevard) {
        const dx = clipped[1][0] - clipped[0][0];
        const dy = clipped[1][1] - clipped[0][1];
        const segLen = Math.hypot(dx, dy);
        if (segLen > 3.5) {
          const nx = -dy / segLen;
          const ny = dx / segLen;
          const sideOff = widthMm * 0.5 + 1.25;
          const spacing = Math.max(2.6, (innerSizeMm * 0.02) / Math.max(0.35, treeDensity));
          const count = Math.floor(segLen / spacing);
          for (let k = 1; k <= count; k++) {
            const t = k / (count + 1);
            const bx = clipped[0][0] + dx * t;
            const by = clipped[0][1] + dy * t;
            boulevardTreeSeeds.push([bx + nx * sideOff, by + ny * sideOff]);
            boulevardTreeSeeds.push([bx - nx * sideOff, by - ny * sideOff]);
          }
        }
      }
    }
  }

  // 3b. Footpaths, Steps (highway=steps) & Footbridges
  for (const fw of mapData.footways || []) {
    const widthMm = fw.isSteps
      ? Math.max(0.68, Math.min((fw.width || 2.6) * mmPerMeter * 1.18, 1.35))
      : Math.max(0.45, Math.min(fw.width * mmPerMeter, 1.05));
    if (fw.isBridge) {
      if (!effectiveBridges) continue;
      for (const chain of clipPolyline(fw.points)) {
        if (isInsideBridgeLandmark(chain)) continue;
        rawBridgeItems.push({ chain, widthMm: Math.max(widthMm, 1.0), layer: fw.layer || 1 });
      }
      continue;
    }
    if (!effectiveFootways) continue;
    for (let i = 0; i < fw.points.length - 1; i++) {
      const a = [fw.points[i][0] * mmPerMeter, fw.points[i][1] * mmPerMeter];
      const b = [fw.points[i + 1][0] * mmPerMeter, fw.points[i + 1][1] * mmPerMeter];
      const clipped = clipSegmentToSquare(a, b, innerHalfMm - 0.95);
      if (!clipped) continue;
      const mx = (clipped[0][0] + clipped[1][0]) / 2;
      const my = (clipped[0][1] + clipped[1][1]) / 2;
      if (!isPointOnLand(mx, my)) continue;
      const g = fw.isSteps
        ? createSteppedPathGeometry(clipped[0], clipped[1], widthMm, sampleLandY)
        : createDrapedRoadSegmentGeometry(clipped[0], clipped[1], widthMm, sampleSurfaceY, sampleLandY, false);
      if (g) roadGeoms.push(g);
    }
  }

  // 3c. Railways & Rail Bridges
  for (const rw of mapData.railways || []) {
    const widthMm = Math.max(0.65, Math.min(rw.width * mmPerMeter, 1.8));
    if (rw.isBridge) {
      if (!effectiveBridges) continue;
      for (const chain of clipPolyline(rw.points)) {
        if (isInsideBridgeLandmark(chain)) continue;
        rawBridgeItems.push({ chain, widthMm, layer: rw.layer || 1 });
      }
      continue;
    }
    if (!effectiveRailways) continue;
    for (let i = 0; i < rw.points.length - 1; i++) {
      const a = [rw.points[i][0] * mmPerMeter, rw.points[i][1] * mmPerMeter];
      const b = [rw.points[i + 1][0] * mmPerMeter, rw.points[i + 1][1] * mmPerMeter];
      const clipped = clipSegmentToSquare(a, b, innerHalfMm - 0.95);
      if (!clipped) continue;
      const mx = (clipped[0][0] + clipped[1][0]) / 2;
      const my = (clipped[0][1] + clipped[1][1]) / 2;
      if (!isPointOnLand(mx, my)) continue;
      const g = createDrapedRoadSegmentGeometry(clipped[0], clipped[1], widthMm, sampleSurfaceY, sampleLandY, false);
      if (g) roadGeoms.push(g);
    }
  }

  // Build consolidated architectural bridges (turns 40-80 parallel OSM bridge lanes into 4-6 clean arched crossings!)
  const consolidatedBridges = effectiveBridges
    ? consolidateBridgeChains(rawBridgeItems, sampleSurfaceY, sampleLandY, isPointOnLand)
    : [];
  for (const br of consolidatedBridges) {
    const bg = createArchitecturalBridgeGeometry(
      br.chain,
      br.widthMm,
      sampleSurfaceY,
      sampleLandY,
      isPointOnLand,
      bridgeGuardrails,
      br.layer || 1
    );
    if (bg) bridgeGeoms.push(bg);
    const pg = createSupplementBridgePiersGeometry(
      br.chain,
      br.widthMm,
      sampleSurfaceY,
      sampleLandY,
      isPointOnLand,
      br.layer || 1
    );
    if (pg) bridgeGeoms.push(pg);
  }

  // 3d. Architectural Additions: Piers/Quays/Dams, Railway Platforms, Fortress Walls & Pool Coping Rims
  const platformGeoms = [];
  const pierGeoms = [];
  const fortressWallGeoms = [];
  const poolRimGeoms = [];
  if (!isMountain) {
    if (effectivePlatforms) {
      for (const pl of mapData.platforms || []) {
        const wMm = Math.max(nozzleMm >= 0.35 ? 0.85 : 0.65, Math.min((pl.width || 4.0) * mmPerMeter, 2.2));
        for (const chain of clipPolyline(pl.points || [])) {
          const g = createDrapedRibbonWallGeometry(chain, wMm, 0.45, sampleLandY, 0.9);
          if (g) platformGeoms.push(g);
        }
      }
    }

    if (effectivePiers) {
      for (const pr of mapData.piers || []) {
        const pts = pr.points || [];
        if (pts.length < 2) continue;
        if (pr.isArea && pts.length >= 3) {
          const polyMm = clipPolygonToSquare(
            pts.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]),
            innerHalfMm - 0.85
          );
          if (polyMm.length < 3 || Math.abs(polygonSignedArea(polyMm)) < 0.6) continue;
          const shape = new THREE.Shape();
          polyMm.forEach(([px, py], i) => {
            if (i === 0) shape.moveTo(px, py);
            else shape.lineTo(px, py);
          });
          shape.closePath();
          let avgLandY = 0;
          for (const [px, py] of polyMm) avgLandY += sampleLandY(px, py);
          avgLandY /= polyMm.length;
          const pierDeckH = Math.max(0.6, Math.min(avgLandY - 0.15, baseThicknessMm + 0.45));
          const extr = new THREE.ExtrudeGeometry(shape, { depth: pierDeckH, bevelEnabled: false });
          extr.rotateX(-Math.PI / 2);
          extr.translate(0, 0, 0);
          pierGeoms.push(extr);
        } else {
          const wMm = Math.max(nozzleMm >= 0.35 ? 0.95 : 0.72, Math.min((pr.width || 3.0) * mmPerMeter, 2.6));
          for (const chain of clipPolyline(pts)) {
            const g = createDrapedRibbonWallGeometry(
              chain,
              wMm,
              0.24,
              (x, y) => Math.max(0.55, Math.min(sampleLandY(x, y) - 0.2, baseThicknessMm + 0.35)),
              6.0
            );
            if (g) pierGeoms.push(g);
          }
        }
      }
    }

    if (effectiveWalls) {
      for (const wall of mapData.walls || []) {
        const wMm = Math.max(nozzleMm >= 0.35 ? 0.85 : 0.6, Math.min((wall.width || 2.0) * mmPerMeter, 2.2));
        const hMm = Math.max(0.85, Math.min((wall.height || 5.0) * mmPerMeter * heightScale, 7.5));
        for (const chain of clipPolyline(wall.points || [])) {
          const g = createDrapedRibbonWallGeometry(chain, wMm, hMm, sampleLandY, 1.2);
          if (g) fortressWallGeoms.push(g);
        }
      }
    }

    if (effectivePools) {
      for (const pool of mapData.pools || []) {
        const ringMm = clipPolygonToSquare(
          (pool.outer || []).map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]),
          innerHalfMm - 0.85
        );
        if (ringMm.length < 3 || Math.abs(polygonSignedArea(ringMm)) < 0.8) continue;
        let perim = 0;
        for (let i = 0; i < ringMm.length; i++) {
          const a = ringMm[i];
          const b = ringMm[(i + 1) % ringMm.length];
          perim += Math.hypot(b[0] - a[0], b[1] - a[1]);
        }
        if (perim < 4.5) continue;
        const closed = [...ringMm, ringMm[0]];
        const rimW = nozzleMm >= 0.35 ? 0.52 : 0.40;
        const g = createDrapedRibbonWallGeometry(closed, rimW, 0.34, sampleLandY, 0.9);
        if (g) poolRimGeoms.push(g);
      }
    }
  }

  const mergedRoads = mergeBufferGeometries(roadGeoms);
  if (mergedRoads) {
    const roadMesh = new THREE.Mesh(mergedRoads, roadMaterial);
    roadMesh.receiveShadow = true;
    roadMesh.castShadow = true;
    roadMesh.userData = { animStage: 'roads', animStyle: 'growY', animSubDelay: 0 };
    visualGroup.add(roadMesh);
    printGeometries.push(mergedRoads.clone());
  }

  const mergedPlatforms = mergeBufferGeometries(platformGeoms);
  if (mergedPlatforms) {
    const platformMesh = new THREE.Mesh(mergedPlatforms, roadMaterial);
    platformMesh.receiveShadow = true;
    platformMesh.castShadow = true;
    platformMesh.userData = { animStage: 'roads', animStyle: 'growY', animSubDelay: 0.28 };
    visualGroup.add(platformMesh);
    printGeometries.push(mergedPlatforms.clone());
  }

  const mergedBridges = mergeBufferGeometries(bridgeGeoms);
  if (mergedBridges) {
    applyFdmLayerUVs(mergedBridges, layerHeightMm);
    const bridgeMesh = new THREE.Mesh(mergedBridges, bridgeMaterial);
    bridgeMesh.receiveShadow = true;
    bridgeMesh.castShadow = true;
    bridgeMesh.userData = { animStage: 'bridges', animStyle: 'growY', animSubDelay: 0 };
    visualGroup.add(bridgeMesh);
    printGeometries.push(mergedBridges.clone());
  }

  const mergedPiers = mergeBufferGeometries(pierGeoms);
  if (mergedPiers) {
    applyFdmLayerUVs(mergedPiers, layerHeightMm);
    const pierMesh = new THREE.Mesh(mergedPiers, bridgeMaterial);
    pierMesh.receiveShadow = true;
    pierMesh.castShadow = true;
    pierMesh.userData = { animStage: 'bridges', animStyle: 'growY', animSubDelay: 0.25 };
    visualGroup.add(pierMesh);
    printGeometries.push(mergedPiers.clone());
  }

  const mergedFortressWalls = mergeBufferGeometries(fortressWallGeoms);
  if (mergedFortressWalls) {
    applyFdmLayerUVs(mergedFortressWalls, layerHeightMm);
    const fortressWallMesh = new THREE.Mesh(mergedFortressWalls, plaMaterial);
    fortressWallMesh.receiveShadow = true;
    fortressWallMesh.castShadow = true;
    fortressWallMesh.userData = { animStage: 'walls', animStyle: 'growY', animSubDelay: 0 };
    visualGroup.add(fortressWallMesh);
    printGeometries.push(mergedFortressWalls.clone());
  }

  const mergedPoolRims = mergeBufferGeometries(poolRimGeoms);
  if (mergedPoolRims) {
    applyFdmLayerUVs(mergedPoolRims, layerHeightMm);
    const poolRimMesh = new THREE.Mesh(mergedPoolRims, plaMaterial);
    poolRimMesh.receiveShadow = true;
    poolRimMesh.castShadow = true;
    poolRimMesh.userData = { animStage: 'walls', animStyle: 'growY', animSubDelay: 0.22 };
    visualGroup.add(poolRimMesh);
    printGeometries.push(mergedPoolRims.clone());
  }

  // 4. Buildings + Procedural 3D Recessed Window Grids + Roof Parapets + Rooftop HVAC Units!
  const BUILDING_RINGS = 5;
  const buildingRings = Array.from({ length: BUILDING_RINGS }, () => []);
  const roofRings = Array.from({ length: BUILDING_RINGS }, () => []);
  const facadeRings = Array.from({ length: BUILDING_RINGS }, () => []);
  const glassRings = Array.from({ length: BUILDING_RINGS }, () => []);
  const coloredRoofMap = new Map();
  const constructionGeoms = [];
  const constructionFacadePositions = [];
  let constructionBuildingsCount = 0;
  let plannedBuildingsCount = 0;
  const siloGeoms = [];
  const siloColoredRoofMap = new Map();
  const landmarkGeoms = [];
  const highlightGeoms = [];
  const highlightFacadePositions = [];
  let highlightRingIdx = 0;
  const pitchBoxesMm = [];
  if (effectivePitches) {
    for (const pitch of mapData.pitches || []) {
      if (!pitch.outer || pitch.outer.length < 3) continue;
      let pMinX = Infinity, pMaxX = -Infinity, pMinY = Infinity, pMaxY = -Infinity;
      for (const [x, y] of pitch.outer) {
        const px = x * mmPerMeter;
        const py = y * mmPerMeter;
        if (px < pMinX) pMinX = px;
        if (px > pMaxX) pMaxX = px;
        if (py < pMinY) pMinY = py;
        if (py > pMaxY) pMaxY = py;
      }
      pitchBoxesMm.push({ minX: pMinX - 0.6, maxX: pMaxX + 0.6, minY: pMinY - 0.6, maxY: pMaxY + 0.6 });
    }
  }
  const buildingFootprintsMm = []; // Used to keep boulevard trees strictly outside buildings!
  let renderedBuildings = 0;
  let maxTopY = baseThicknessMm;

  const buildingList = isMountain ? [] : mapData.buildings || [];
  let highlightIdx = -1;
  if (
    !isMountain &&
    highlightBuilding &&
    Number.isFinite(highlightBuilding.u) &&
    Number.isFinite(highlightBuilding.v)
  ) {
    const hxMm = highlightBuilding.u * innerSizeMm;
    const hyMm = highlightBuilding.v * innerSizeMm;
    let bestDist = 14;
    for (let idx = 0; idx < buildingList.length; idx++) {
      const outerMm = buildingList[idx].outer?.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]);
      if (!outerMm || outerMm.length < 3) continue;
      if (pointInRing(hxMm, hyMm, outerMm)) {
        highlightIdx = idx;
        break;
      }
      const cxM = outerMm.reduce((s, p) => s + p[0], 0) / outerMm.length;
      const cyM = outerMm.reduce((s, p) => s + p[1], 0) / outerMm.length;
      const dist = Math.hypot(cxM - hxMm, cyM - hyMm);
      if (dist < bestDist) {
        bestDist = dist;
        highlightIdx = idx;
      }
    }
  }

  const isInsideLandmarkClearZone = (cxMeters, cyMeters) => {
    for (const lm of activeLandmarks) {
      const dx = cxMeters - lm.xMeters;
      const dy = cyMeters - lm.yMeters;
      if (lm.clearHalfX && lm.clearHalfZ) {
        const rotDeg = lm.clearRotDeg !== undefined ? lm.clearRotDeg : lm.rotationDeg || 0;
        const rad = (rotDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const u = dx * cos + dy * sin;
        const v = -dx * sin + dy * cos;
        if (Math.abs(u) <= lm.clearHalfX && Math.abs(v) <= lm.clearHalfZ) return true;
      } else if (Math.hypot(dx, dy) <= lm.clearRadiusMeters) {
        return true;
      }
    }
    return false;
  };

  const SILO_KINDS = new Set(['silo', 'storage_tank', 'chimney', 'water_tower', 'lighthouse']);
  for (let bIdx = 0; bIdx < buildingList.length; bIdx++) {
    const b = buildingList[bIdx];
    if (b.isConstruction && !includeConstruction) continue;
    const isConstructionBld = Boolean(b.isConstruction);
    const bKindLower = String(b.kind || 'yes').toLowerCase();
    const isSiloStructure =
      SILO_KINDS.has(bKindLower) || SILO_KINDS.has(String(b.manMade || '').toLowerCase());
    if (isSiloStructure ? !effectiveSilos : !effectiveBuildings) continue;
    const outerMm = b.outer.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]);
    const clippedOuter = clipPolygonToSquare(outerMm, innerHalfMm - 0.65);
    if (clippedOuter.length < 3) continue;
    const areaMm2 = Math.abs(polygonSignedArea(clippedOuter));
    if (areaMm2 < minBuildingAreaMm2) continue;

    const cxMm = clippedOuter.reduce((s, p) => s + p[0], 0) / clippedOuter.length;
    const cyMm = clippedOuter.reduce((s, p) => s + p[1], 0) / clippedOuter.length;

    if (isInsideLandmarkClearZone(cxMm / mmPerMeter, cyMm / mmPerMeter)) continue;
    if (hasRecessedWater && !isPointOnLand(cxMm, cyMm)) continue;

    // Record fast bounding box + polygon for tree collision avoidance
    let bMinX = Infinity, bMaxX = -Infinity, bMinY = Infinity, bMaxY = -Infinity;
    for (const [x, y] of clippedOuter) {
      if (x < bMinX) bMinX = x;
      if (x > bMaxX) bMaxX = x;
      if (y < bMinY) bMinY = y;
      if (y > bMaxY) bMaxY = y;
    }
    buildingFootprintsMm.push({ minX: bMinX - 0.9, maxX: bMaxX + 0.9, minY: bMinY - 0.9, maxY: bMaxY + 0.9, ring: clippedOuter });

    const clippedHoles = [];
    for (const hole of b.holes || []) {
      const hMm = hole.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]);
      const ch = clipPolygonToSquare(hMm, innerHalfMm - 0.6);
      if (ch.length >= 3 && Math.abs(polygonSignedArea(ch)) > 0.25) {
        clippedHoles.push(ch);
      }
    }

    let minGround = Infinity;
    let maxGround = -Infinity;
    for (const pt of clippedOuter) {
      const gy = sampleLandY(pt[0], pt[1]);
      if (gy < minGround) minGround = gy;
      if (gy > maxGround) maxGround = gy;
    }

    const maxBuildingMm = innerSizeMm * 0.48;
    const totalHeightMm = Math.max(1.0, Math.min(b.height * mmPerMeter * heightScale, maxBuildingMm));
    const minHeightMm = b.minHeight > 0 ? Math.min(b.minHeight * mmPerMeter * heightScale, totalHeightMm - 0.35) : 0;

    const bottomY =
      minHeightMm > 0.25
        ? maxGround + Math.max(0, minHeightMm - 0.25)
        : Math.max(0.0, minGround - 1.2);
    const topY = maxGround + totalHeightMm;
    if (topY > maxTopY) maxTopY = topY;

    const roofShapeNorm = String(b.roofShape || '').trim().toLowerCase();
    const isDomePart = Boolean(b.isPart) && (roofShapeNorm === 'dome' || roofShapeNorm === 'onion');
    let roofHeightMm =
      b.roofHeight && b.roofHeight > 0
        ? Math.min(b.roofHeight * mmPerMeter * heightScale, (topY - bottomY) * 0.85)
        : 0;
    let effectiveTopY = topY;
    let eaveY = roofHeightMm > 0 ? Math.max(bottomY + 0.15, topY - roofHeightMm) : topY;

    // Preserve domed building:part crowns (e.g. Galerija Mall 47m dome) so they rise visibly above flat parent roofs
    if (isDomePart && (!b.roofHeight || b.roofHeight <= 0) && b.height <= 22) {
      const approxRadiusM = Math.min(bMaxX - bMinX, bMaxY - bMinY) * 0.5 / Math.max(mmPerMeter, 1e-6);
      if (approxRadiusM >= 5) {
        const crownRiseM = Math.max(3.5, Math.min(approxRadiusM * 0.42, 12.0));
        const crownRiseMm = crownRiseM * mmPerMeter * heightScale;
        eaveY = topY;
        effectiveTopY = Math.min(maxGround + maxBuildingMm, topY + crownRiseMm);
        roofHeightMm = Math.max(0.6, effectiveTopY - eaveY);
        maxTopY = Math.max(maxTopY, effectiveTopY);
      }
    }

    const roofPlan = resolveEffectiveRoofAndEave({
      outerMm: clippedOuter,
      holesMm: clippedHoles,
      bottomY,
      eaveY,
      topY: effectiveTopY,
      roofShape: b.roofShape,
      kind: b.kind || 'yes',
      denomination: b.denomination || '',
      isPart: Boolean(b.isPart),
      enhanceRoofs,
    });

    const { wallGeom, roofGeom } = buildDetailedBuildingGeometry({
      outerMm: clippedOuter,
      holesMm: clippedHoles,
      bottomY,
      eaveY,
      topY: effectiveTopY,
      roofShape: b.roofShape,
      roofDirection: b.roofDirection,
      kind: b.kind || 'yes',
      denomination: b.denomination || '',
      isPart: Boolean(b.isPart),
      enhanceRoofs,
      separateFlatRoofCap: isColorMode && (Boolean(palette.hasDistinctRoof) || (effectiveRoofColors && Boolean(b.roofColor))),
    });

    if (!wallGeom && !roofGeom) continue;
    renderedBuildings++;
    const ringIdx = Math.min(
      BUILDING_RINGS - 1,
      Math.max(0, Math.floor((Math.hypot(cxMm, cyMm) / (innerHalfMm * 1.42)) * BUILDING_RINGS))
    );
    const isHighlighted = bIdx === highlightIdx;
    const isGoldConstruction = isConstructionBld && highlightConstruction;
    if (isConstructionBld) constructionBuildingsCount++;
    if (isHighlighted) {
      highlightRingIdx = ringIdx;
      if (wallGeom) highlightGeoms.push(wallGeom);
      if (roofGeom) highlightGeoms.push(roofGeom);
    } else if (isGoldConstruction) {
      if (wallGeom) constructionGeoms.push(wallGeom);
      if (roofGeom) constructionGeoms.push(roofGeom);
    } else if (isSiloStructure) {
      if (wallGeom) siloGeoms.push(wallGeom);
      if (roofGeom) {
        if (isColorMode && effectiveRoofColors && b.roofColor) {
          let arr = siloColoredRoofMap.get(b.roofColor);
          if (!arr) {
            arr = [];
            siloColoredRoofMap.set(b.roofColor, arr);
          }
          arr.push(roofGeom);
        } else {
          siloGeoms.push(roofGeom);
        }
      }
    } else {
      if (wallGeom) buildingRings[ringIdx].push(wallGeom);
      if (roofGeom) {
        if (isColorMode && effectiveRoofColors && b.roofColor) {
          const key = `${ringIdx}|${b.roofColor}`;
          let entry = coloredRoofMap.get(key);
          if (!entry) {
            entry = { hex: b.roofColor, ringIdx, geoms: [] };
            coloredRoofMap.set(key, entry);
          }
          entry.geoms.push(roofGeom);
        } else {
          roofRings[ringIdx].push(roofGeom);
        }
      }
    }

    // Keep religious shrines, stadiums, arenas, towers & auxiliary structures clean; sync facade eaveY with resolved roof geometry so parapets never overshoot domes!
    const bKind = String(b.kind || 'yes').toLowerCase();
    const skipFacadeKinds =
      bKind === 'church' ||
      bKind === 'cathedral' ||
      bKind === 'chapel' ||
      bKind === 'mosque' ||
      bKind === 'synagogue' ||
      bKind === 'temple' ||
      bKind === 'monument' ||
      bKind === 'stadium' ||
      bKind === 'grandstand' ||
      bKind === 'arena' ||
      bKind === 'sports_centre' ||
      bKind === 'hangar' ||
      bKind === 'train_station' ||
      bKind === 'tower' ||
      bKind === 'bell_tower' ||
      bKind === 'roof' ||
      bKind === 'garage' ||
      bKind === 'shed' ||
      bKind === 'kiosk' ||
      bKind === 'bridge';

    const skipDottySkyscraper = b.height >= 85 && mmPerMeter < 0.22;
    const isDomedRoof = roofShapeNorm === 'dome' || roofShapeNorm === 'onion';
    const qualifiesForWindows = includeWindows && !skipDottySkyscraper && !isDomedRoof && b.height >= windowMinHeightM;
    const qualifiesForRoofDetails = includeRoofDetails && roofPlan.hasFlatRoof && b.height >= 10;
    if ((qualifiesForWindows || qualifiesForRoofDetails) && minHeightMm < 0.25 && !skipFacadeKinds) {
      appendBuildingFacadeDetails({
        facadePositions: isHighlighted
          ? highlightFacadePositions
          : isGoldConstruction
            ? constructionFacadePositions
            : facadeRings[ringIdx],
        windowGlassPositions: glassRings[ringIdx],
        outerMm: clippedOuter,
        groundY: maxGround,
        eaveY: roofPlan.actualEaveY,
        topY,
        hasFlatRoof: roofPlan.hasFlatRoof,
        mmPerMeter,
        heightScale,
        includeWindows: qualifiesForWindows,
        includeRoofDetails: qualifiesForRoofDetails,
        windowScale,
        windowDepthMm,
      });
    }
  }

  // 4a. Investor planned / proposed towers (exact lat/lon/widthM/depthM/heightM/rotDeg -> watertight print geometry)
  const plannedArray = !isMountain && Array.isArray(plannedBuildings) ? plannedBuildings : [];
  if (plannedArray.length > 0 && mapData?.center) {
    const cLat = Number(mapData.center.lat);
    const cLon = Number(mapData.center.lon);
    const mPerDegLat = 111320;
    const mPerDegLon = 111320 * Math.cos((cLat * Math.PI) / 180);
    const bearRad = ((Number(mapData.bearingDeg) || 0) * Math.PI) / 180;
    const cosB = Math.cos(bearRad);
    const sinB = Math.sin(bearRad);

    for (const pb of plannedArray) {
      const pLat = Number(pb?.lat);
      const pLon = Number(pb?.lon);
      const widthM = Number(pb?.widthM);
      const depthM = Number(pb?.depthM);
      const heightM = Number(pb?.heightM);
      const rotDeg = Number(pb?.rotDeg) || 0;
      if (
        !Number.isFinite(pLat) ||
        !Number.isFinite(pLon) ||
        !Number.isFinite(widthM) ||
        !Number.isFinite(depthM) ||
        !Number.isFinite(heightM) ||
        widthM < 1 ||
        depthM < 1 ||
        heightM < 1
      ) {
        continue;
      }

      const rawX = (pLon - cLon) * mPerDegLon;
      const rawY = (pLat - cLat) * mPerDegLat;
      const cxM = rawX * cosB - rawY * sinB;
      const cyM = rawX * sinB + rawY * cosB;

      const rRad = (rotDeg * Math.PI) / 180 + bearRad;
      const cosR = Math.cos(rRad);
      const sinR = Math.sin(rRad);
      const hw = widthM * 0.5;
      const hd = depthM * 0.5;
      const cornersLocal = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ];
      const outerMm = cornersLocal.map(([lx, ly]) => [
        (cxM + lx * cosR - ly * sinR) * mmPerMeter,
        (cyM + lx * sinR + ly * cosR) * mmPerMeter,
      ]);
      const clippedOuter = clipPolygonToSquare(outerMm, innerHalfMm - 0.65);
      if (clippedOuter.length < 3 || Math.abs(polygonSignedArea(clippedOuter)) < 0.2) continue;

      let minGround = Infinity;
      let maxGround = -Infinity;
      for (const pt of clippedOuter) {
        const gy = sampleLandY(pt[0], pt[1]);
        if (gy < minGround) minGround = gy;
        if (gy > maxGround) maxGround = gy;
      }
      const centerGy = sampleLandY(cxM * mmPerMeter, cyM * mmPerMeter);
      minGround = Math.min(minGround, centerGy);
      maxGround = Math.max(maxGround, centerGy);

      const maxBuildingMm = innerSizeMm * 0.48;
      const totalHeightMm = Math.max(1.2, Math.min(heightM * mmPerMeter * heightScale, maxBuildingMm));
      const bottomY = Math.max(0.0, minGround - 1.2);
      const topY = maxGround + totalHeightMm;
      if (topY > maxTopY) maxTopY = topY;

      const { wallGeom, roofGeom } = buildDetailedBuildingGeometry({
        outerMm: clippedOuter,
        holesMm: [],
        bottomY,
        eaveY: topY,
        topY,
        roofShape: 'flat',
        kind: 'apartments',
        isPart: false,
        enhanceRoofs: false,
        separateFlatRoofCap: false,
      });
      if (!wallGeom && !roofGeom) continue;

      // Subtle architectural parapet rim on planned towers when footprint is wide enough for 3D print
      let parapetGeom = null;
      const wMm = widthM * mmPerMeter;
      const dMm = depthM * mmPerMeter;
      if (wMm >= 2.8 && dMm >= 2.8 && clippedOuter.length === 4) {
        const parapetW = Math.min(0.45, Math.min(wMm, dMm) * 0.14);
        const parapetH = 0.42;
        const inset = parapetW * 0.5;
        const loopPts = [
          [-hw + inset / mmPerMeter, -hd + inset / mmPerMeter],
          [hw - inset / mmPerMeter, -hd + inset / mmPerMeter],
          [hw - inset / mmPerMeter, hd - inset / mmPerMeter],
          [-hw + inset / mmPerMeter, hd - inset / mmPerMeter],
        ].map(([lx, ly]) => [
          (cxM + lx * cosR - ly * sinR) * mmPerMeter,
          (cyM + lx * sinR + ly * cosR) * mmPerMeter,
        ]);
        const closedLoop = [...loopPts, loopPts[0]];
        parapetGeom = createDrapedRibbonWallGeometry(closedLoop, parapetW, parapetH, () => topY, 0.25);
        if (parapetGeom) maxTopY = Math.max(maxTopY, topY + parapetH);
      }

      const targetArr = highlightConstruction ? constructionGeoms : buildingRings[0];
      if (wallGeom) targetArr.push(wallGeom);
      if (roofGeom) targetArr.push(roofGeom);
      if (parapetGeom) targetArr.push(parapetGeom);

      let bMinX = Infinity, bMaxX = -Infinity, bMinY = Infinity, bMaxY = -Infinity;
      for (const [x, y] of clippedOuter) {
        if (x < bMinX) bMinX = x;
        if (x > bMaxX) bMaxX = x;
        if (y < bMinY) bMinY = y;
        if (y > bMaxY) bMaxY = y;
      }
      buildingFootprintsMm.push({ minX: bMinX - 0.9, maxX: bMaxX + 0.9, minY: bMinY - 0.9, maxY: bMaxY + 0.9, ring: clippedOuter });
      renderedBuildings++;
      plannedBuildingsCount++;
    }
  }

  // 4b. High-Detail Sculptural & Real TerraPrinter STL Landmarks
  const landmarkNames = [];
  for (const lm of activeLandmarks) {
    const loadedStl = lm.stlUrl ? getLoadedLandmarkGeometry(lm.id) : null;
    let rawGeom = loadedStl ? loadedStl.clone() : lm.buildMeters ? lm.buildMeters() : null;
    if (!rawGeom) continue;

    const sx = mmPerMeter;
    const sy = lm.preserveProportions
      ? mmPerMeter * (lm.heightBoost || 1.0)
      : mmPerMeter * Math.min(heightScale, 1.5);
    const sz = mmPerMeter;

    rawGeom.scale(sx, sy, sz);
    if (lm.rotationDeg) {
      rawGeom.rotateY((lm.rotationDeg * Math.PI) / 180);
    }

    const lmXmm = lm.xMeters * mmPerMeter;
    const lmYNorthMm = lm.yMeters * mmPerMeter;
    const gy = lm.isBridge
      ? isPointOnLand(lmXmm, lmYNorthMm)
        ? sampleSurfaceY(lmXmm, lmYNorthMm)
        : sampleLandY(lmXmm, lmYNorthMm) - 0.5
      : sampleLandY(lmXmm, lmYNorthMm);
    rawGeom.translate(lmXmm, Math.max(0.0, gy - (lm.isBridge ? 2.0 : 1.5)), -lmYNorthMm);
    if (nozzleMm >= 0.35 && loadedStl) {
      rawGeom = simulateNozzleLandmark(rawGeom, nozzleMm);
    }
    rawGeom.computeBoundingBox();
    if (rawGeom.boundingBox) {
      maxTopY = Math.max(maxTopY, rawGeom.boundingBox.max.y);
    }

    landmarkGeoms.push(rawGeom);
    renderedBuildings++;
    landmarkNames.push(lm.name);
  }

  for (let r = 0; r < BUILDING_RINGS; r++) {
    const subDelay = (r / BUILDING_RINGS) * 0.56;

    const mergedBld = mergeBufferGeometries(buildingRings[r]);
    if (mergedBld) {
      applyFdmLayerUVs(mergedBld, layerHeightMm);
      const mesh = new THREE.Mesh(mergedBld, plaMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { animStage: 'buildings', animStyle: 'growY', animSubDelay: subDelay };
      visualGroup.add(mesh);
      printGeometries.push(mergedBld.clone());
    }

    const mergedRf = mergeBufferGeometries(roofRings[r]);
    if (mergedRf) {
      applyFdmLayerUVs(mergedRf, layerHeightMm);
      const roofMesh = new THREE.Mesh(mergedRf, roofMaterial);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      roofMesh.userData = { animStage: 'buildings', animStyle: 'growY', animSubDelay: subDelay };
      visualGroup.add(roofMesh);
      printGeometries.push(mergedRf.clone());
    }

    const facadeGeom = positionsToBufferGeometry(facadeRings[r]);
    if (facadeGeom) {
      applyFdmLayerUVs(facadeGeom, layerHeightMm);
      const facadeMesh = new THREE.Mesh(facadeGeom, plaMaterial);
      facadeMesh.castShadow = true;
      facadeMesh.receiveShadow = true;
      facadeMesh.userData = { animStage: 'buildings', animStyle: 'growY', animSubDelay: subDelay };
      visualGroup.add(facadeMesh);
      if (includeWindowsInStl) {
        printGeometries.push(facadeGeom.clone());
      }
    }

    const winGlassGeom = positionsToBufferGeometry(glassRings[r]);
    if (winGlassGeom) {
      const winMesh = new THREE.Mesh(winGlassGeom, windowGlassMaterial);
      winMesh.receiveShadow = true;
      winMesh.userData = { animStage: 'buildings', animStyle: 'growY', animSubDelay: subDelay };
      visualGroup.add(winMesh);
    }
  }

  for (const { hex, ringIdx, geoms } of coloredRoofMap.values()) {
    const mergedColoredRoof = mergeBufferGeometries(geoms);
    if (!mergedColoredRoof) continue;
    applyFdmLayerUVs(mergedColoredRoof, layerHeightMm);
    const colRoofMat = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.60,
      metalness: 0.04,
      bumpMap: layerBumpTex,
      bumpScale: layerBumpScale,
    });
    const colRoofMesh = new THREE.Mesh(mergedColoredRoof, colRoofMat);
    colRoofMesh.castShadow = true;
    colRoofMesh.receiveShadow = true;
    colRoofMesh.userData = { animStage: 'buildings', animStyle: 'growY', animSubDelay: (ringIdx / BUILDING_RINGS) * 0.56 };
    visualGroup.add(colRoofMesh);
    printGeometries.push(mergedColoredRoof.clone());
  }

  const mergedConstruction = mergeBufferGeometries(constructionGeoms);
  if (mergedConstruction) {
    applyFdmLayerUVs(mergedConstruction, layerHeightMm);
    const constrMat = new THREE.MeshStandardMaterial({
      color: '#d4a24c',
      roughness: 0.36,
      metalness: 0.26,
      bumpMap: layerBumpTex,
      bumpScale: layerBumpScale,
    });
    const constrMesh = new THREE.Mesh(mergedConstruction, constrMat);
    constrMesh.name = 'ReljefConstructionMesh';
    constrMesh.castShadow = true;
    constrMesh.receiveShadow = true;
    constrMesh.userData = { animStage: 'buildings', animStyle: 'growY', animSubDelay: 0.42 };
    visualGroup.add(constrMesh);
    printGeometries.push(mergedConstruction.clone());

    const constrFacadeGeom = positionsToBufferGeometry(constructionFacadePositions);
    if (constrFacadeGeom) {
      applyFdmLayerUVs(constrFacadeGeom, layerHeightMm);
      const cfMesh = new THREE.Mesh(constrFacadeGeom, constrMat);
      cfMesh.castShadow = true;
      cfMesh.receiveShadow = true;
      cfMesh.userData = { animStage: 'buildings', animStyle: 'growY', animSubDelay: 0.42 };
      visualGroup.add(cfMesh);
      if (includeWindowsInStl) printGeometries.push(constrFacadeGeom.clone());
    }
  }

  const mergedHighlights = mergeBufferGeometries(highlightGeoms);
  if (mergedHighlights) {
    const hlSubDelay = (highlightRingIdx / BUILDING_RINGS) * 0.56;
    applyFdmLayerUVs(mergedHighlights, layerHeightMm);
    const hlMat = new THREE.MeshStandardMaterial({
      color: highlightBuilding?.color || '#d4a24c',
      roughness: 0.36,
      metalness: 0.22,
      bumpMap: layerBumpTex,
      bumpScale: layerBumpScale,
    });
    const hlMesh = new THREE.Mesh(mergedHighlights, hlMat);
    hlMesh.castShadow = true;
    hlMesh.receiveShadow = true;
    hlMesh.userData = { animStage: 'buildings', animStyle: 'growY', animSubDelay: hlSubDelay };
    visualGroup.add(hlMesh);
    printGeometries.push(mergedHighlights.clone());

    const hlFacadeGeom = positionsToBufferGeometry(highlightFacadePositions);
    if (hlFacadeGeom) {
      applyFdmLayerUVs(hlFacadeGeom, layerHeightMm);
      const hlFacadeMesh = new THREE.Mesh(hlFacadeGeom, hlMat);
      hlFacadeMesh.castShadow = true;
      hlFacadeMesh.receiveShadow = true;
      hlFacadeMesh.userData = { animStage: 'buildings', animStyle: 'growY', animSubDelay: hlSubDelay };
      visualGroup.add(hlFacadeMesh);
      if (includeWindowsInStl) printGeometries.push(hlFacadeGeom.clone());
    }
  }

  const mergedSilos = mergeBufferGeometries(siloGeoms);
  if (mergedSilos) {
    applyFdmLayerUVs(mergedSilos, layerHeightMm);
    const siloMesh = new THREE.Mesh(mergedSilos, plaMaterial);
    siloMesh.castShadow = true;
    siloMesh.receiveShadow = true;
    siloMesh.userData = { animStage: 'walls', animStyle: 'growY', animSubDelay: 0.35 };
    visualGroup.add(siloMesh);
    printGeometries.push(mergedSilos.clone());
  }

  for (const [roofHex, geoms] of siloColoredRoofMap.entries()) {
    const mergedSiloRoof = mergeBufferGeometries(geoms);
    if (!mergedSiloRoof) continue;
    applyFdmLayerUVs(mergedSiloRoof, layerHeightMm);
    const colRoofMat = new THREE.MeshStandardMaterial({
      color: roofHex,
      roughness: 0.60,
      metalness: 0.04,
      bumpMap: layerBumpTex,
      bumpScale: layerBumpScale,
    });
    const siloRoofMesh = new THREE.Mesh(mergedSiloRoof, colRoofMat);
    siloRoofMesh.castShadow = true;
    siloRoofMesh.receiveShadow = true;
    siloRoofMesh.userData = { animStage: 'walls', animStyle: 'growY', animSubDelay: 0.35 };
    visualGroup.add(siloRoofMesh);
    printGeometries.push(mergedSiloRoof.clone());
  }

  const mergedLandmarks = mergeBufferGeometries(landmarkGeoms);
  if (mergedLandmarks) {
    applyFdmLayerUVs(mergedLandmarks, layerHeightMm);
    const lmMesh = new THREE.Mesh(mergedLandmarks, plaMaterial);
    lmMesh.castShadow = true;
    lmMesh.receiveShadow = true;
    lmMesh.userData = { animStage: 'landmarks', animStyle: 'growY', animSubDelay: 0 };
    visualGroup.add(lmMesh);
    printGeometries.push(mergedLandmarks.clone());
  }

  // 5. Configurable Multi-Scale 3D Trees (Meta 1m Canopy Height primary + OSM fallback)
  let renderedTrees = 0;
  const effectiveDensity = Math.max(0, Math.min(2.2, Number(treeDensity) ?? 1.0));
  const effectiveTreeScale = Math.max(0.5, Math.min(1.8, Number(treeScale) || 1.0));
  if ((effectiveParkTrees || effectiveBoulevardTrees) && effectiveDensity > 0.05) {
    const TREE_RINGS = 3;
    const treeDarkRings = Array.from({ length: TREE_RINGS }, () => []);
    const treeLightRings = Array.from({ length: TREE_RINGS }, () => []);
    const treePositionsMm = [];
    const hasCanopy = Boolean(mapData.canopy?.values?.length && mapData.canopy?.gridSize);
    const minSpacingMm = Math.max(1.1, (innerSizeMm * 0.0086) / Math.sqrt(Math.max(0.25, effectiveDensity)));
    const maxTrees = Math.round((hasCanopy ? 4800 : 1150) * effectiveDensity);

    // Rasterize road, footpath & railway clearance mask (256x256) so trees never sit on paved streets or plazas
    const maskRes = 256;
    const roadBlockMask = new Uint8Array(maskRes * maskRes);
    const maskCellMm = innerSizeMm / maskRes;
    const markRoadSegment = (axMm, ayMm, bxMm, byMm, halfW) => {
      const clearR = halfW + 0.55;
      const rCells = Math.ceil(clearR / maskCellMm);
      const len = Math.hypot(bxMm - axMm, byMm - ayMm);
      const steps = Math.max(1, Math.ceil(len / (maskCellMm * 0.45)));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = axMm + (bxMm - axMm) * t;
        const py = ayMm + (byMm - ayMm) * t;
        const cx = Math.floor(((px + innerHalfMm) / innerSizeMm) * maskRes);
        const cy = Math.floor(((py + innerHalfMm) / innerSizeMm) * maskRes);
        for (let dy = -rCells; dy <= rCells; dy++) {
          const yy = cy + dy;
          if (yy < 0 || yy >= maskRes) continue;
          for (let dx = -rCells; dx <= rCells; dx++) {
            const xx = cx + dx;
            if (xx < 0 || xx >= maskRes) continue;
            if ((dx * maskCellMm) ** 2 + (dy * maskCellMm) ** 2 <= clearR * clearR) {
              roadBlockMask[yy * maskRes + xx] = 1;
            }
          }
        }
      }
    };
    const rasterizeLineCollection = (items = [], fallbackWidthM = 4, minHalfMm = 0.45, scaleW = 0.55) => {
      for (const item of items) {
        const pts = item?.points;
        if (!pts || pts.length < 2) continue;
        const hw = Math.max(minHalfMm, (item.width || fallbackWidthM) * mmPerMeter * scaleW);
        for (let i = 0; i < pts.length - 1; i++) {
          markRoadSegment(
            pts[i][0] * mmPerMeter,
            pts[i][1] * mmPerMeter,
            pts[i + 1][0] * mmPerMeter,
            pts[i + 1][1] * mmPerMeter,
            hw
          );
        }
      }
    };
    if (effectiveMainRoads) rasterizeLineCollection(mapData.roads, 6, 0.72, 0.55);
    if (effectiveFootways) rasterizeLineCollection(mapData.footways, 2.2, 0.45, 0.6);
    if (effectiveRailways) rasterizeLineCollection(mapData.railways, 3.8, 0.6, 0.58);

    const isBlockedByRoad = (txMm, tyNorthMm) => {
      const ix = Math.floor(((txMm + innerHalfMm) / innerSizeMm) * maskRes);
      const iy = Math.floor(((tyNorthMm + innerHalfMm) / innerSizeMm) * maskRes);
      if (ix < 0 || ix >= maskRes || iy < 0 || iy >= maskRes) return true;
      return roadBlockMask[iy * maskRes + ix] === 1;
    };

    const parkingBoxesMm = (effectiveParkings ? mapData.parkings || [] : [])
      .filter((pk) => pk?.outer && pk.outer.length >= 3)
      .map((pk) => {
        const ring = pk.outer.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]);
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const [x, y] of ring) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        return { minX, maxX, minY, maxY, ring };
      });

    const poolAndPierBoxesMm = [
      ...(effectivePools ? mapData.pools || [] : []),
      ...(effectivePiers ? (mapData.piers || []).filter((p) => p.isArea && p.points?.length >= 3) : []),
    ]
      .map((item) => {
        const src = item.outer || item.points;
        const ring = src.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]);
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const [x, y] of ring) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        return { minX: minX - 0.5, maxX: maxX + 0.5, minY: minY - 0.5, maxY: maxY + 0.5, ring };
      });

    const plazaBoxesMm = (effectivePlazas ? mapData.plazas || [] : [])
      .filter((pl) => pl?.outer && pl.outer.length >= 3)
      .map((pl) => {
        const ring = pl.outer.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]);
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const [x, y] of ring) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        return { minX, maxX, minY, maxY, ring };
      });

    const isInsidePlaza = (x, y) => {
      for (const pb of plazaBoxesMm) {
        if (x >= pb.minX && x <= pb.maxX && y >= pb.minY && y <= pb.maxY && pointInRing(x, y, pb.ring)) {
          return true;
        }
      }
      return false;
    };

    const hitsAnyBuildingOrPitch = (x, y) => {
      for (const bf of buildingFootprintsMm) {
        if (x >= bf.minX && x <= bf.maxX && y >= bf.minY && y <= bf.maxY) {
          return true;
        }
      }
      for (const pf of pitchBoxesMm) {
        if (x >= pf.minX && x <= pf.maxX && y >= pf.minY && y <= pf.maxY) {
          return true;
        }
      }
      for (const pkb of parkingBoxesMm) {
        if (x >= pkb.minX && x <= pkb.maxX && y >= pkb.minY && y <= pkb.maxY && pointInRing(x, y, pkb.ring)) {
          return true;
        }
      }
      for (const pp of poolAndPierBoxesMm) {
        if (x >= pp.minX && x <= pp.maxX && y >= pp.minY && y <= pp.maxY && pointInRing(x, y, pp.ring)) {
          return true;
        }
      }
      return false;
    };

    // Spatial hash bucket for O(1) tree spacing queries up to 3,200+ trees
    const bucketCellMm = Math.max(1.8, minSpacingMm * 1.4);
    const treeBuckets = new Map();
    const canPlaceTree = (txMm, tyNorthMm, customMinSpacing = minSpacingMm) => {
      if (Math.abs(txMm) > innerHalfMm - 2.3 || Math.abs(tyNorthMm) > innerHalfMm - 2.3) return false;
      if (!isPointOnLand(txMm, tyNorthMm)) return false;
      if (isBlockedByRoad(txMm, tyNorthMm)) return false;
      if (isInsideLandmarkClearZone(txMm / mmPerMeter, tyNorthMm / mmPerMeter)) return false;
      if (hitsAnyBuildingOrPitch(txMm, tyNorthMm)) return false;

      const sq = customMinSpacing * customMinSpacing;
      const bx = Math.floor(txMm / bucketCellMm);
      const by = Math.floor(tyNorthMm / bucketCellMm);
      const rSpan = Math.ceil(customMinSpacing / bucketCellMm);
      for (let dy = -rSpan; dy <= rSpan; dy++) {
        for (let dx = -rSpan; dx <= rSpan; dx++) {
          const list = treeBuckets.get(`${bx + dx},${by + dy}`);
          if (!list) continue;
          for (const p of list) {
            if ((p[0] - txMm) ** 2 + (p[1] - tyNorthMm) ** 2 < sq) return false;
          }
        }
      }
      return true;
    };

    const pushTree = (txMm, tyNorthMm, gy, rMm, hMm, variant) => {
      const parts = createMiniatureTreeGeometry(
        txMm,
        tyNorthMm,
        gy,
        rMm * effectiveTreeScale,
        hMm * effectiveTreeScale,
        variant,
        simpleTreeDomes
      );
      const tRing = Math.min(
        TREE_RINGS - 1,
        Math.max(0, Math.floor((Math.hypot(txMm, tyNorthMm) / (innerHalfMm * 1.42)) * TREE_RINGS))
      );
      if (variant > 0.45) treeDarkRings[tRing].push(...parts);
      else treeLightRings[tRing].push(...parts);
      const pt = [txMm, tyNorthMm];
      treePositionsMm.push(pt);
      const key = `${Math.floor(txMm / bucketCellMm)},${Math.floor(tyNorthMm / bucketCellMm)}`;
      let list = treeBuckets.get(key);
      if (!list) {
        list = [];
        treeBuckets.set(key, list);
      }
      list.push(pt);
    };

    const sampleCanopyMeters = (xMm, yNorthMm) => {
      const can = mapData.canopy;
      if (!can?.values?.length || !can.gridSize) return 0;
      const n = can.gridSize;
      const u = Math.min(Math.max((xMm + innerHalfMm) / innerSizeMm, 0), 1);
      const v = Math.min(Math.max((yNorthMm + innerHalfMm) / innerSizeMm, 0), 1);
      const gx = u * (n - 1);
      const gy = v * (n - 1);
      const c0 = Math.floor(gx);
      const r0 = Math.floor(gy);
      const c1 = Math.min(c0 + 1, n - 1);
      const r1 = Math.min(r0 + 1, n - 1);
      const fx = gx - c0;
      const fy = gy - r0;
      const v00 = can.values[r0 * n + c0] || 0;
      const v10 = can.values[r0 * n + c1] || 0;
      const v01 = can.values[r1 * n + c0] || 0;
      const v11 = can.values[r1 * n + c1] || 0;
      return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
    };

    if (effectiveParkTrees) {
      for (const t of mapData.trees || []) {
        if (treePositionsMm.length >= maxTrees) break;
        const txMm = t.x * mmPerMeter;
        const tyNorthMm = t.y * mmPerMeter;
        if (!canPlaceTree(txMm, tyNorthMm)) continue;
        const gy = sampleLandY(txMm, tyNorthMm);
        const variant = Math.abs(Math.sin(txMm * 7.1 + tyNorthMm * 11.3));
        const hMm = Math.max(1.25, Math.min(t.height * mmPerMeter * Math.min(heightScale, 1.3), 3.4));
        pushTree(txMm, tyNorthMm, gy, Math.max(0.72, hMm * 0.48), hMm, variant);
      }
    }

    // Chaotic deterministic integer-cell 2D hash (avoids periodic sine-wave stripes/rows)
    const hash2 = (ix, iy, salt = 0) => {
      const s = Math.sin(ix * 127.1 + iy * 311.7 + salt * 74.7) * 43758.5453123;
      return s - Math.floor(s);
    };
    const shuffleDeterministic = (arr, initialSeed = 133791) => {
      let seed = initialSeed >>> 0;
      const nextRand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    };

    if (hasCanopy && effectiveParkTrees) {
      // Shuffled blue-noise canopy placement (eliminates striped rows and empty pass trenches)
      let canopyCells = 0;
      for (const v of mapData.canopy.values) {
        if (v >= 3.2) canopyCells++;
      }
      const coverFrac = Math.max(0.06, canopyCells / mapData.canopy.values.length);
      const lim = innerHalfMm - 2.3;
      const forestAreaMm2 = 2 * lim * (2 * lim) * coverFrac;
      const remainingBudget = Math.max(400, maxTrees - treePositionsMm.length);

      const baseStep =
        (simpleTreeDomes ? Math.max(1.42, innerSizeMm * 0.0086) : Math.max(1.18, innerSizeMm * 0.0074)) /
        Math.sqrt(Math.max(0.3, effectiveDensity));
      const requiredStep = Math.sqrt(forestAreaMm2 / (remainingBudget * 0.84));
      const stepMm = Math.max(baseStep, requiredStep);
      const rBoost = stepMm > baseStep ? Math.min(1.42, Math.pow(stepMm / baseStep, 0.85)) : 1.0;

      const rowStepMm = stepMm * 0.88;
      const candidates = [];
      let iy = 0;
      for (let gyNorth = -lim; gyNorth <= lim; gyNorth += rowStepMm, iy++) {
        const stagger = (iy & 1) * (stepMm * 0.5);
        let ix = 0;
        for (let gx = -lim + stagger; gx <= lim; gx += stepMm, ix++) {
          const tx = gx + (hash2(ix, iy, 1) - 0.5) * 0.92 * stepMm;
          const ty = gyNorth + (hash2(ix, iy, 2) - 0.5) * 0.92 * rowStepMm;
          const hMeters = sampleCanopyMeters(tx, ty);
          if (hMeters < 3.2) continue;
          if (isInsidePlaza(tx, ty) && hMeters < 5.5) continue;

          // Subtle natural glade/clump breakup so dense hills never look like wallpaper
          const clump = Math.sin(tx * 0.21 + ty * 0.17) * Math.cos(tx * 0.13 - ty * 0.24);
          if (hMeters < 7 && hash2(ix, iy, 5) < 0.14 + clump * 0.08) continue;

          candidates.push({ tx, ty, hMeters, ix, iy });
        }
      }

      shuffleDeterministic(candidates, 133791);

      for (const cand of candidates) {
        if (treePositionsMm.length >= maxTrees) break;
        const { tx, ty, hMeters, ix, iy } = cand;
        const spacingMult = hMeters >= 8 ? 0.88 : 1.05;
        if (!canPlaceTree(tx, ty, stepMm * spacingMult)) continue;

        const normH = Math.min(1, Math.max(0, (hMeters - 3) / 18));
        const variant = hash2(ix, iy, 3);
        const sizeVar = 0.76 + hash2(ix, iy, 4) * 0.48;
        const hMm = (1.15 + normH * 1.95) * (0.82 + hash2(ix, iy, 6) * 0.36);
        const rMm = Math.max(simpleTreeDomes ? 0.82 : 0.65, 0.58 + normH * 0.68) * sizeVar * rBoost;
        pushTree(tx, ty, sampleLandY(tx, ty), rMm, hMm, variant);
      }
    } else {
      // OSM fallback when raster canopy is unavailable
      if (effectiveBoulevardTrees) {
        const maxBoul = Math.round(maxTrees * 0.42);
        for (const [bx, by] of boulevardTreeSeeds) {
          if (treePositionsMm.length >= maxBoul) break;
          if (!canPlaceTree(bx, by, minSpacingMm * 1.05)) continue;
          const gy = sampleLandY(bx, by);
          const variant = hash2(Math.round(bx * 10), Math.round(by * 10), 7);
          const hMm = 1.65 + variant * 1.0;
          pushTree(bx, by, gy, hMm * 0.48, hMm, variant);
        }
      }

      if (effectiveParkTrees && treePositionsMm.length < maxTrees && mapData.parks?.length) {
        const stepMm = Math.max(1.55, (innerSizeMm * 0.0115) / Math.sqrt(Math.max(0.25, effectiveDensity)));
        const parkCandidates = [];
        let pIdx = 0;
        for (const park of mapData.parks) {
          if (!park.isWooded) continue;
          const ringMm = clipPolygonToSquare(
            park.outer.map(([x, y]) => [x * mmPerMeter, y * mmPerMeter]),
            innerHalfMm - 2.2
          );
          if (ringMm.length < 3 || Math.abs(polygonSignedArea(ringMm)) < 5) continue;
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (const [x, y] of ringMm) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
          let ix = 0;
          for (let gx = minX + stepMm * 0.4; gx < maxX; gx += stepMm, ix++) {
            let iy = 0;
            for (let gyNorth = minY + stepMm * 0.4; gyNorth < maxY; gyNorth += stepMm, iy++) {
              const tx = gx + (hash2(ix + pIdx * 101, iy, 11) - 0.5) * 0.9 * stepMm;
              const ty = gyNorth + (hash2(ix + pIdx * 101, iy, 12) - 0.5) * 0.9 * stepMm;
              if (!pointInRing(tx, ty, ringMm)) continue;
              parkCandidates.push({ tx, ty, ix: ix + pIdx * 101, iy });
            }
          }
          pIdx++;
        }
        shuffleDeterministic(parkCandidates, 246813);
        for (const { tx, ty, ix, iy } of parkCandidates) {
          if (treePositionsMm.length >= maxTrees) break;
          if (!canPlaceTree(tx, ty)) continue;
          const groundY = sampleLandY(tx, ty);
          const variant = hash2(ix, iy, 13);
          const hMm = 1.4 + variant * 1.45;
          const sizeVar = 0.78 + hash2(ix, iy, 14) * 0.44;
          pushTree(tx, ty, groundY, hMm * 0.48 * sizeVar, hMm, variant);
        }
      }
    }

    renderedTrees = treePositionsMm.length;
    for (let r = 0; r < TREE_RINGS; r++) {
      const mergedDark = mergeBufferGeometries(treeDarkRings[r]);
      if (mergedDark) {
        const m = new THREE.Mesh(mergedDark, treeMaterialDark);
        m.name = 'ReljefTreeMesh';
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData = { animStage: 'trees', animStyle: 'popY', animSubDelay: (r / TREE_RINGS) * 0.45 };
        visualGroup.add(m);
        printGeometries.push(mergedDark.clone());
      }
      const mergedLight = mergeBufferGeometries(treeLightRings[r]);
      if (mergedLight) {
        const m = new THREE.Mesh(mergedLight, treeMaterialLight);
        m.name = 'ReljefTreeMesh';
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData = { animStage: 'trees', animStyle: 'popY', animSubDelay: (r / TREE_RINGS) * 0.45 + 0.08 };
        visualGroup.add(m);
        printGeometries.push(mergedLight.clone());
      }
    }
  }

  // 6. Optional Custom Marker Pin
  if (markerPos && Number.isFinite(markerPos.u) && Number.isFinite(markerPos.v)) {
    const mxMm = markerPos.u * innerSizeMm;
    const myNorthMm = markerPos.v * innerSizeMm;
    const gy = sampleLandY(mxMm, myNorthMm);
    const pinHeight = Math.max(9, printSizeMm * 0.07);
    const headRadius = Math.max(2.0, printSizeMm * 0.015);

    const stemGeom = new THREE.CylinderGeometry(headRadius * 0.28, headRadius * 0.45, pinHeight, 16);
    stemGeom.translate(mxMm, gy + pinHeight / 2 - 1, -myNorthMm);

    const headGeom = new THREE.SphereGeometry(headRadius, 20, 16);
    headGeom.translate(mxMm, gy + pinHeight - 0.5, -myNorthMm);

    const mergedPin = mergeBufferGeometries([stemGeom, headGeom]);
    if (mergedPin) {
      const pinMat = new THREE.MeshStandardMaterial({
        color: '#c94a38',
        roughness: 0.38,
        metalness: 0.12,
      });
      const pinMesh = new THREE.Mesh(mergedPin, pinMat);
      pinMesh.castShadow = true;
      pinMesh.userData = { animStage: 'finishing', animStyle: 'popY', animSubDelay: 0.15 };
      visualGroup.add(pinMesh);
      printGeometries.push(mergedPin.clone());
      maxTopY = Math.max(maxTopY, gy + pinHeight + headRadius);
    }
  }

  // 7. True 45°-Mitered Open-Backed Gallery Frame & Plaque Border
  const totalDepthZ = outerWidthMm + (includePlaque ? plaqueStripMm : 0);
  const plaqueOffsetZ = includePlaque ? plaqueStripMm / 2 : 0;

  if (includePlaque) {
    for (const child of visualGroup.children) {
      child.position.z -= plaqueOffsetZ;
    }
    for (const pg of printGeometries) {
      pg.translate(0, 0, -plaqueOffsetZ);
    }
  }

  // Sleek, shallow Lichtbild gallery frame (~9mm tall so taller towers peek gracefully above the frame!)
  const frameHeightMm = Math.max(baseThicknessMm + 3.2, Math.min(baseThicknessMm + 5.4, 10.5));
  const frameGeoms = [];

  if (includePlaque) {
    const plaqueBase = new THREE.BoxGeometry(innerSizeMm + 0.4, baseThicknessMm, plaqueStripMm + 0.4);
    plaqueBase.translate(0, baseThicknessMm / 2, innerHalfMm + plaqueStripMm / 2 - plaqueOffsetZ);
    const plaqueBaseMesh = new THREE.Mesh(
      plaqueBase,
      new THREE.MeshStandardMaterial({
        color: filament.plaqueBg,
        roughness: 0.78,
        metalness: 0.02,
      })
    );
    plaqueBaseMesh.receiveShadow = true;
    plaqueBaseMesh.castShadow = true;
    plaqueBaseMesh.userData = { animStage: 'finishing', animStyle: 'growY', animSubDelay: 0 };
    visualGroup.add(plaqueBaseMesh);
    if (includeFrameInStl) {
      printGeometries.push(plaqueBase.clone());
    }

    const latStr = `${Math.abs(mapData.center.lat).toFixed(4)}°${mapData.center.lat >= 0 ? 'N' : 'S'}`;
    const lonStr = `${Math.abs(mapData.center.lon).toFixed(4)}°${mapData.center.lon >= 0 ? 'E' : 'W'}`;
    const tex = createPlaqueTexture({
      title: plaqueTitle || mapData.placeInfo?.title || 'LOKACIJA',
      subtitle: plaqueSubtitle || mapData.placeInfo?.subtitle || '',
      coordsText: `${latStr}  ${lonStr}`,
      bgColor: filament.plaqueBg,
      textColor: filament.plaqueText,
    });

    if (tex) {
      const plaqueTop = new THREE.PlaneGeometry(innerSizeMm - 2, plaqueStripMm - 2);
      plaqueTop.rotateX(-Math.PI / 2);
      const plaqueTopMesh = new THREE.Mesh(
        plaqueTop,
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.68,
          metalness: 0.04,
        })
      );
      plaqueTopMesh.position.set(0, baseThicknessMm + 0.08, innerHalfMm + plaqueStripMm / 2 - plaqueOffsetZ);
      plaqueTopMesh.receiveShadow = true;
      plaqueTopMesh.userData = { animStage: 'finishing', animStyle: 'plaqueTop', animSubDelay: 0 };
      visualGroup.add(plaqueTopMesh);
    }
  }

  if (frameStyle.hasFrame) {
    const outerW = outerWidthMm;
    const outerD = totalDepthZ;
    const innerW = outerW - frameBorderMm * 2;
    const innerD = outerD - frameBorderMm * 2;

    // 4 crisp 45-degree mitered bars with subtle bevel seam at corners!
    const southBar = createMiteredFrameBar(outerW, innerW, frameBorderMm, frameHeightMm, 'south');
    southBar.translate(0, 0, outerD / 2);

    const northBar = createMiteredFrameBar(outerW, innerW, frameBorderMm, frameHeightMm, 'north');
    northBar.translate(0, 0, -outerD / 2);

    const westBar = createMiteredFrameBar(outerD, innerD, frameBorderMm, frameHeightMm, 'west');
    westBar.translate(-outerW / 2, 0, 0);

    const eastBar = createMiteredFrameBar(outerD, innerD, frameBorderMm, frameHeightMm, 'east');
    eastBar.translate(outerW / 2, 0, 0);

    frameGeoms.push(southBar, northBar, westBar, eastBar);

    const frameMat = new THREE.MeshStandardMaterial({
      color: frameStyle.color,
      roughness: frameStyle.roughness,
      metalness: frameStyle.metalness,
    });
    frameGeoms.forEach((fg, idx) => {
      const m = new THREE.Mesh(fg, frameMat);
      m.name = 'ReljefFrameMesh';
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData = { animStage: 'frame', animStyle: 'drop', animSubDelay: idx * 0.08 };
      visualGroup.add(m);
      if (includeFrameInStl) {
        printGeometries.push(fg.clone());
      }
    });
  }

  // 8. Sculptural Bottom-Edge Grazing LED Strip Rig (VISUAL ONLY — NOT IN STL!)
  if (ledEnabled) {
    const outerW = outerWidthMm;
    const outerD = totalDepthZ;

    const haloTex = createLedHaloTexture(ledPreset.color);
    if (haloTex) {
      const haloGeom = new THREE.PlaneGeometry(outerW * 1.68, outerD * 1.68);
      haloGeom.rotateX(-Math.PI / 2);
      const haloMat = new THREE.MeshBasicMaterial({
        map: haloTex,
        transparent: true,
        opacity: Math.min(0.95, 0.62 * ledIntensity),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(haloGeom, haloMat);
      haloMesh.position.y = -0.04;
      haloMesh.userData = { animStage: 'finishing', animStyle: 'ledFade', animSubDelay: 0.1 };
      visualGroup.add(haloMesh);
    }

    const ledStripMat = new THREE.MeshBasicMaterial({ color: ledPreset.color, transparent: true, opacity: 1 });
    // Recessed grazing LED bar inside southern bottom frame lip illuminating relief upward
    const innerLipBar = new THREE.Mesh(
      new THREE.BoxGeometry(innerSizeMm - 1.5, 1.5, 1.4),
      ledStripMat
    );
    innerLipBar.position.set(0, baseThicknessMm + 2.3, innerHalfMm - 0.55 - plaqueOffsetZ);
    innerLipBar.userData = { animStage: 'finishing', animStyle: 'ledFade', animSubDelay: 0.1 };
    visualGroup.add(innerLipBar);

    const stripThick = 2.0;
    const stripOffX = outerW / 2 - 2.4;
    const stripOffZ = outerD / 2 - 2.4;

    for (const [w, d, x, z] of [
      [outerW - 4, stripThick, 0, -stripOffZ],
      [outerW - 4, stripThick, 0, stripOffZ],
      [stripThick, outerD - 4, -stripOffX, 0],
      [stripThick, outerD - 4, stripOffX, 0],
    ]) {
      const sm = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), ledStripMat);
      sm.position.set(x, 0.65, z);
      sm.userData = { animStage: 'finishing', animStyle: 'ledFade', animSubDelay: 0.1 };
      visualGroup.add(sm);
    }

    const bottomFillPower = 44 * ledIntensity;
    for (const lx of [-innerSizeMm * 0.26, innerSizeMm * 0.26]) {
      const pt = new THREE.PointLight(ledPreset.color, bottomFillPower, outerW * 0.95, 1.65);
      pt.position.set(lx, baseThicknessMm + 5.2, innerHalfMm + 5 - plaqueOffsetZ);
      pt.userData = { animStage: 'finishing', animStyle: 'ledFade', animSubDelay: 0.1 };
      visualGroup.add(pt);
    }
  }

  // Merge all 3D-PRINTABLE geometries into a single clean Z-up watertight STL mesh (skipped when visualOnly=true)
  const mergedPrint = visualOnly ? null : mergeBufferGeometries(printGeometries);
  let printMesh = null;
  let triangleCount = 0;
  let dimensionsMm = { x: innerSizeMm, y: innerSizeMm, z: Math.round(maxTopY) };

  if (mergedPrint) {
    mergedPrint.rotateX(Math.PI / 2);
    mergedPrint.computeBoundingBox();
    const box = mergedPrint.boundingBox;
    const cx = (box.min.x + box.max.x) / 2;
    const cy = (box.min.y + box.max.y) / 2;
    mergedPrint.translate(-cx, -cy, -box.min.z);
    mergedPrint.computeBoundingBox();
    const finalBox = mergedPrint.boundingBox;

    dimensionsMm = {
      x: Number((finalBox.max.x - finalBox.min.x).toFixed(1)),
      y: Number((finalBox.max.y - finalBox.min.y).toFixed(1)),
      z: Number((finalBox.max.z - finalBox.min.z).toFixed(1)),
    };

    const posAttr = mergedPrint.getAttribute('position');
    triangleCount = Math.floor(posAttr.count / 3);
    printMesh = new THREE.Mesh(mergedPrint);
  }

  const realScaleDenominator = Math.round((sizeMeters * 1000) / innerSizeMm);
  const volumeEstimateCm3 = (dimensionsMm.x * dimensionsMm.y * (baseThicknessMm + 3.0)) / 1000;
  const estimatedFilamentGrams = Math.round(volumeEstimateCm3 * 0.42);
  const baseHours = estimatedFilamentGrams / 18 + 0.5;
  const estimatedPrintHours = Number((nozzleMm < 0.3 ? baseHours * 2.4 : baseHours).toFixed(1));

  return {
    visualGroup,
    printMesh,
    metrics: {
      renderedBuildings,
      renderedTrees,
      hasWaterCutout: hasRecessedWater,
      riverMode: isFilamentSwapRiver ? 'filamentSwap' : 'cutout',
      waterCutoutPercent: waterPercent,
      paperCutSizeMm: Math.round(innerSizeMm),
      landmarks: landmarkNames,
      highlightedBuildingFound: highlightGeoms.length > 0,
      constructionBuildingsCount,
      plannedBuildingsCount,
      triangleCount,
      dimensionsMm,
      scaleText: `1 : ${realScaleDenominator.toLocaleString('sr-RS')}`,
      estimatedFilamentGrams,
      estimatedPrintHours,
      nozzleMm,
      layerHeightMm,
      outerWidthMm,
      outerDepthMm: totalDepthZ,
    },
  };
}

export function exportPrintReadySTL(printMesh) {
  if (!printMesh) {
    throw new Error('Nema generisanog 3D modela za eksport.');
  }
  const exporter = new STLExporter();
  const dataView = exporter.parse(printMesh, { binary: true });
  const blob = new Blob([dataView.buffer], { type: 'application/octet-stream' });
  return {
    blob,
    sizeBytes: blob.size,
  };
}
