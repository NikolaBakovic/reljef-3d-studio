import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

const stlLoader = new STLLoader();
const geometryCache = new Map();
const inflight = new Map();

/**
 * Convert a Z-up TerraPrinter Binary STL BufferGeometry into a centered, flush-seated (y = 0)
 * Three.js Y-up BufferGeometry scaled uniformly to exact real-world meters.
 */
export function normalizeStlToMeters(rawGeom, lm) {
  const geom = rawGeom.index ? rawGeom.toNonIndexed() : rawGeom.clone();
  geom.rotateX(-Math.PI / 2);
  geom.computeBoundingBox();

  const box = geom.boundingBox;
  if (!box) return geom;

  geom.translate(-(box.min.x + box.max.x) * 0.5, -box.min.y, -(box.min.z + box.max.z) * 0.5);

  const dx = Math.max(box.max.x - box.min.x, 1e-4);
  const dy = Math.max(box.max.y - box.min.y, 1e-4);
  const dz = Math.max(box.max.z - box.min.z, 1e-4);

  const scale = lm.targetSpanMeters
    ? lm.targetSpanMeters / Math.max(dx, dz)
    : (lm.targetHeightMeters || 50) / dy;

  geom.scale(scale, scale, scale);
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  return geom;
}

export function getLoadedLandmarkGeometry(id) {
  return geometryCache.get(id) || null;
}

/**
 * Fetch and parse any uncached STL landmarks in `landmarks` concurrently.
 * Safe and non-fatal: logs a warning if an individual fetch fails so map rendering continues smoothly.
 */
export async function loadLandmarkGeometries(landmarks = [], options = {}) {
  const targets = (landmarks || []).filter((lm) => lm?.stlUrl && !geometryCache.has(lm.id));
  if (targets.length === 0) return 0;

  const { baseUrl = '', readLocalFile = null } = options || {};

  let loadedCount = 0;
  await Promise.all(
    targets.map(async (lm) => {
      if (inflight.has(lm.id)) {
        await inflight.get(lm.id);
        return;
      }

      const task = (async () => {
        try {
          let arrayBuf = null;
          if (typeof readLocalFile === 'function') {
            try {
              const localBuf = await readLocalFile(lm.stlUrl);
              if (localBuf && localBuf.byteLength > 0) {
                arrayBuf = localBuf.buffer.slice(
                  localBuf.byteOffset,
                  localBuf.byteOffset + localBuf.byteLength
                );
              }
            } catch {
              // Fall back to HTTP fetch below if local file is missing
            }
          }

          if (!arrayBuf) {
            const resolvedUrl =
              baseUrl && /^\/(?!\/)/.test(lm.stlUrl)
                ? `${baseUrl.replace(/\/$/, '')}${lm.stlUrl}`
                : lm.stlUrl;
            const res = await fetch(resolvedUrl);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            arrayBuf = await res.arrayBuffer();
          }

          const raw = stlLoader.parse(arrayBuf);
          const norm = normalizeStlToMeters(raw, lm);
          geometryCache.set(lm.id, norm);
          raw.dispose();
          loadedCount++;
        } catch (err) {
          console.warn(`Could not load STL landmark ${lm.id}:`, err.message);
        } finally {
          inflight.delete(lm.id);
        }
      })();

      inflight.set(lm.id, task);
      await task;
    })
  );

  return loadedCount;
}
