import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchMapData } from './mapService.js';
import { computeOptimalSettings } from '../src/engine/shopConfig.js';
import { buildCityModel, exportPrintReadySTL } from '../src/engine/modelBuilder.js';
import { exportBambuProject3MF } from '../src/engine/bambu3mfExporter.js';
import { findLandmarksInBounds } from '../src/engine/landmarks.js';
import { loadLandmarkGeometries } from '../src/engine/stlLandmarkLoader.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function slugifyTitle(title) {
  return (
    String(title || 'maketa')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'maketa'
  );
}

function disposeObject3D(obj) {
  if (!obj || typeof obj.traverse !== 'function') return;
  const seenGeoms = new Set();
  const seenMats = new Set();
  obj.traverse((child) => {
    if (child.geometry && !seenGeoms.has(child.geometry)) {
      seenGeoms.add(child.geometry);
      try {
        child.geometry.dispose();
      } catch {
        // ignore
      }
    }
    const mats = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
    for (const m of mats) {
      if (m && !seenMats.has(m)) {
        seenMats.add(m);
        try {
          m.dispose();
        } catch {
          // ignore
        }
      }
    }
  });
}

async function readLocalPublicAsset(stlUrl) {
  const cleanRel = String(stlUrl || '').replace(/^\/+/, '');
  if (!cleanRel || cleanRel.includes('..')) return null;
  const fullPath = path.join(ROOT_DIR, 'public', cleanRel);
  return fs.readFile(fullPath);
}

async function generateSingleOrderItemFiles(item, { baseUrl = '', index = 0 } = {}) {
  const lat = Number(item?.lat);
  const lon = Number(item?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -85 || lat > 85 || lon < -180 || lon > 180) {
    throw new Error('Neispravne koordinate stavke.');
  }

  const sizeMeters = Math.max(350, Math.min(2200, Number(item?.sizeMeters) || 800));
  const rawBearing = Number(item?.bearingDeg || 0);
  const bearingDeg = Number.isFinite(rawBearing) ? Math.max(-180, Math.min(180, rawBearing)) : 0;
  const printSizeMm = Number(item?.printSizeMm) === 180 ? 180 : 240;
  const title = String(item?.locationTitle || 'Maketa').trim();
  const slug = slugifyTitle(title);
  const prefix = index > 0 ? `${index + 1}-` : '';

  const mapData = await fetchMapData({ lat, lon, sizeMeters, bearingDeg, mode: 'city' });
  const lms = findLandmarksInBounds(mapData.center.lat, mapData.center.lon, sizeMeters, mapData.bearingDeg || 0);
  if (lms.some((l) => l.stlUrl)) {
    await loadLandmarkGeometries(lms, { baseUrl, readLocalFile: readLocalPublicAsset });
  }

  const tuned = computeOptimalSettings(mapData, { sizeMeters, printSizeMm });
  const built = buildCityModel(mapData, {
    printSizeMm,
    renderStyle: 'monochrome',
    filamentId: 'matteWhite',
    riverPaperId: 'skyBlue',
    frameId: 'black',
    heightScale: tuned.heightScale,
    terrainExaggeration: tuned.terrainExaggeration,
    includeMainRoads: tuned.includeMainRoads,
    includeFootways: tuned.includeFootways,
    includeBridges: tuned.includeBridges,
    includeRailways: tuned.includeRailways,
    includePiers: tuned.includePiers,
    includePlatforms: tuned.includePlatforms,
    includePools: tuned.includePools,
    includeSilos: tuned.includeSilos,
    includePitches: tuned.includePitches,
    includePitchLines: tuned.includePitchLines,
    cutoutRivers: true,
    baseThicknessMm: tuned.baseThicknessMm,
    riverDepthMm: tuned.riverDepthMm,
    includeParkTrees: true,
    includeBoulevardTrees: true,
    treeDensity: tuned.treeDensity,
    treeScale: tuned.treeScale,
    includeWindows: tuned.includeWindows,
    includeWindowsInStl: tuned.includeWindowsInStl,
    windowMinHeightM: tuned.windowMinHeightM,
    windowScale: tuned.windowScale,
    windowDepthMm: tuned.windowDepthMm,
    includeRoofDetails: tuned.includeRoofDetails,
    enhanceRoofs: true,
    enhanceLandmarks: true,
    nozzleMm: tuned.nozzleMm,
    bridgeGuardrails: tuned.bridgeGuardrails,
    minBuildingAreaMm2: tuned.minBuildingAreaMm2,
    simpleTreeDomes: tuned.simpleTreeDomes,
    includePlaque: false,
    highlightBuilding: null,
    ledEnabled: false,
    visualOnly: false,
  });

  try {
    if (!built?.printMesh) {
      throw new Error('Server nije uspeo da sklopi print mesh.');
    }

    const res3mf = exportBambuProject3MF(built.printMesh, {
      modelName: `${slug}-${printSizeMm}mm`,
      nozzleMm: tuned.nozzleMm,
      layerPresetId: '0.16',
      filamentHex: '#FFFFFF',
      enableSupport: false,
    });
    const threemfBuffer = Buffer.from(res3mf.bytes);

    const stlRes = exportPrintReadySTL(built.printMesh);
    const stlBuffer = Buffer.from(await stlRes.blob.arrayBuffer());

    return {
      slug,
      title,
      printSizeMm,
      threemfFilename: `${prefix}${slug}-${printSizeMm}mm-bambu-a1.3mf`,
      threemfBuffer,
      stlFilename: `${prefix}${slug}-${printSizeMm}mm-print-ready.stl`,
      stlBuffer,
      triangleCount: built.metrics?.triangleCount || 0,
      scaleText: built.metrics?.scaleText || '',
    };
  } finally {
    disposeObject3D(built?.visualGroup);
    disposeObject3D(built?.printMesh);
  }
}

function fmtMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Generates .3mf and .stl print files server-side for workshop order notification emails.
 * Never throws: returns partial attachments + diagnostic notes on timeout or errors.
 */
export async function buildOrderEmailAttachments(
  items = [],
  { baseUrl = '', maxRawBytes = 14 * 1024 * 1024, timeoutMs = 25000, maxItems = 2 } = {}
) {
  const attachments = [];
  const attachmentNotes = [];
  let usedBytes = 0;

  if (!Array.isArray(items) || items.length === 0) {
    return { attachments, attachmentNotes };
  }

  const targetItems = items.slice(0, maxItems);
  const work = (async () => {
    for (let i = 0; i < targetItems.length; i++) {
      const it = targetItems[i];
      const label = `${i + 1}. ${String(it?.locationTitle || 'Maketa').trim()}`;
      try {
        const files = await generateSingleOrderItemFiles(it, { baseUrl, index: i });
        const threemfSizeMb = fmtMb(files.threemfBuffer.length);
        const stlSizeMb = fmtMb(files.stlBuffer.length);

        let attached3mf = false;
        let attachedStl = false;

        if (usedBytes + files.threemfBuffer.length <= maxRawBytes) {
          attachments.push({
            filename: files.threemfFilename,
            content: files.threemfBuffer,
            contentType: 'model/3mf',
          });
          usedBytes += files.threemfBuffer.length;
          attached3mf = true;
        }

        if (usedBytes + files.stlBuffer.length <= maxRawBytes) {
          attachments.push({
            filename: files.stlFilename,
            content: files.stlBuffer,
            contentType: 'model/stl',
          });
          usedBytes += files.stlBuffer.length;
          attachedStl = true;
        }

        if (attached3mf && attachedStl) {
          attachmentNotes.push(
            `${label}: priloženi ${files.threemfFilename} (${threemfSizeMb}) i ${files.stlFilename} (${stlSizeMb}) · ${files.scaleText}.`
          );
        } else if (attached3mf && !attachedStl) {
          attachmentNotes.push(
            `${label}: priložen ${files.threemfFilename} (${threemfSizeMb}). STL (${stlSizeMb}) je preskočen zbog limita veličine mejla — otvori link u Pro Studiju za preuzimanje.`
          );
        } else {
          attachmentNotes.push(
            `${label}: fajlovi prelaze limit veličine mejla (.3mf ${threemfSizeMb}, .stl ${stlSizeMb}) — otvori link u Pro Studiju za direktno preuzimanje.`
          );
        }
      } catch (err) {
        console.warn(`Order attachment generation failed for ${label}:`, err.message);
        attachmentNotes.push(
          `${label}: automatsko generisanje fajla nije uspelo (${err.message}) — otvori link u Pro Studiju.`
        );
      }
    }

    if (items.length > maxItems) {
      attachmentNotes.push(
        `Preostale stavke (${items.length - maxItems}) otvori direktno preko linkova "Otvori u Pro Studiju".`
      );
    }
  })();

  let timer = null;
  let timedOut = false;
  await Promise.race([
    work,
    new Promise((resolve) => {
      timer = setTimeout(() => {
        timedOut = true;
        resolve();
      }, timeoutMs);
    }),
  ]);
  if (timer) clearTimeout(timer);

  if (timedOut) {
    attachmentNotes.push(
      'Automatska priprema je dostigla vremenski limit — preostale fajlove preuzmi preko linka "Otvori u Pro Studiju".'
    );
  }

  return { attachments, attachmentNotes };
}
