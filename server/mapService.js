import {
  fetchMapTilerElevationGrid,
  fetchMapTilerVectorData,
  hasMapTilerKey,
} from './maptilerService.js';
import { fetchCanopyGrid } from './canopyService.js';
import { fetchOvertureBuildings } from './overtureService.js';
import { fetchWorldCoverGrid } from './worldcoverService.js';
import { fetchFabdemElevationGrid } from './fabdemService.js';
import { fetchGhslHeightGrid } from './ghslService.js';
import { fetchUrbanAtlasHeightGrid } from './urbanAtlasService.js';
import { cyrillicToLatin } from '../src/engine/transliterate.js';

// Fast Hybrid Map Engine: MapTiler Vector Tiles v3 + Terrain-RGB + OSM Simple 3D Buildings (S3DB)
// Combines 100%-closed MapTiler rivers/roads/parks/elevation with individual OSM 3D building parts & roofs.

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter',
  'https://overpass.osm.jp/api/interpreter',
];

const USER_AGENT = 'Reljef3DStudio/1.1 (+https://reljef-3d-studio.vercel.app; architectural-3d-map)';

const mapCache = new Map();
const CACHE_MAX = 30;

function setCache(key, value) {
  if (mapCache.size >= CACHE_MAX) {
    const oldest = mapCache.keys().next().value;
    mapCache.delete(oldest);
  }
  mapCache.set(key, { value, timestamp: Date.now() });
}

function getCache(key) {
  const entry = mapCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > 20 * 60 * 1000) {
    mapCache.delete(key);
    return null;
  }
  return entry.value;
}

const NON_LATIN_NON_CYRILLIC_RE =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}\p{Script=Thai}\p{Script=Lao}\p{Script=Tibetan}\p{Script=Myanmar}\p{Script=Khmer}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

function normSearchText(s) {
  return cyrillicToLatin(String(s || ''))
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasDisallowedScript(texts, queryHasNonStandardScript) {
  if (queryHasNonStandardScript) return false;
  for (const t of texts) {
    if (t && NON_LATIN_NON_CYRILLIC_RE.test(String(t))) return true;
  }
  return false;
}

const MAJOR_PLACE_VALUES = new Set(['city', 'capital', 'town', 'municipality', 'borough']);
const MINOR_PLACE_VALUES = new Set(['village', 'suburb', 'hamlet', 'neighbourhood', 'island', 'locality', 'district', 'quarter']);
const REGION_PLACE_VALUES = new Set(['state', 'province', 'region', 'county', 'country']);
const TOP_LANDMARK_VALUES = new Set(['tower', 'attraction', 'monument', 'castle', 'palace', 'obelisk', 'arch', 'lighthouse', 'cathedral']);
const SECONDARY_LANDMARK_VALUES = new Set(['museum', 'gallery', 'viewpoint', 'artwork', 'memorial', 'ruins', 'archaeological_site', 'fort', 'city_gate', 'bridge', 'stadium', 'theatre', 'university', 'place_of_worship']);
const STREET_HIGHWAY_VALUES = new Set(['primary', 'secondary', 'tertiary', 'residential', 'pedestrian', 'living_street', 'unclassified', 'trunk']);
const BUSINESS_KEYS = new Set(['shop', 'office', 'craft']);
const NOTABLE_AMENITIES = new Set(['theatre', 'university', 'place_of_worship', 'townhall', 'courthouse', 'fountain', 'library', 'arts_centre']);

function scoreSearchCandidate(item, queryNorm, queryWords) {
  const key = String(item.osmKey || '').toLowerCase();
  const val = String(item.osmValue || item.type || '').toLowerCase();
  const nameNorm = normSearchText(item.name);
  let score = 0;

  // Category / OSM importance tier
  let isPrimaryEntity = false;
  if (key === 'place') {
    if (val === 'city' || val === 'capital') { score += 135; isPrimaryEntity = true; }
    else if (val === 'town' || val === 'municipality') { score += 115; isPrimaryEntity = true; }
    else if (MAJOR_PLACE_VALUES.has(val)) { score += 95; isPrimaryEntity = true; }
    else if (val === 'square') { score += 50; isPrimaryEntity = true; }
    else if (MINOR_PLACE_VALUES.has(val)) { score += 72; isPrimaryEntity = true; }
    else if (REGION_PLACE_VALUES.has(val)) { score += 60; isPrimaryEntity = true; }
    else score += 40;
  } else if (key === 'boundary' && val === 'administrative') {
    score += 82;
    isPrimaryEntity = true;
  } else if (key === 'man_made' && TOP_LANDMARK_VALUES.has(val)) {
    score += 105;
    isPrimaryEntity = true;
  } else if (key === 'tourism' && (val === 'attraction' || TOP_LANDMARK_VALUES.has(val))) {
    score += 100;
    isPrimaryEntity = true;
  } else if (key === 'historic' && TOP_LANDMARK_VALUES.has(val)) {
    score += 85;
    isPrimaryEntity = true;
  } else if ((key === 'tourism' || key === 'historic' || key === 'man_made' || key === 'leisure') && SECONDARY_LANDMARK_VALUES.has(val)) {
    score += 70;
    isPrimaryEntity = true;
  } else if (key === 'leisure' && (val === 'park' || val === 'garden')) {
    score += 36;
  } else if (key === 'highway' && STREET_HIGHWAY_VALUES.has(val)) {
    score += 24;
  } else if (key === 'highway' && (val === 'path' || val === 'footway' || val === 'cycleway' || val === 'track' || val === 'motorway_junction')) {
    score -= 55;
  } else if (key === 'railway' && val === 'station') {
    score += 10;
  } else if (key === 'railway' && (val === 'stop' || val === 'platform' || val === 'halt')) {
    score -= 30;
  } else if (BUSINESS_KEYS.has(key)) {
    score -= 70;
  } else if (key === 'amenity') {
    score += NOTABLE_AMENITIES.has(val) ? 35 : -55;
  } else if (key === 'tourism' && (val === 'hotel' || val === 'guest_house' || val === 'hostel' || val === 'motel' || val === 'apartment')) {
    score -= 40;
  } else if (key === 'building') {
    score += val === 'cathedral' || val === 'church' || val === 'castle' || val === 'stadium' ? 60 : -20;
  }

  // Name match precision (full bonus for places/landmarks; modest bonus for streets/hotels)
  if (nameNorm === queryNorm) {
    score += isPrimaryEntity ? 60 : 20;
  } else if (nameNorm.startsWith(queryNorm)) {
    score += isPrimaryEntity ? 26 : 12;
  } else if (queryWords.length > 0 && queryWords.every((w) => nameNorm.includes(w))) {
    score += isPrimaryEntity ? 14 : 6;
  }

  // Slight preference for named urban landmarks that include a city
  if (item.hasCity && (key === 'man_made' || key === 'tourism' || key === 'historic')) {
    score += 14;
  }

  // Penalize noisy non-Latin-ish "park replica" names when exact match exists elsewhere
  if (item.importance && Number.isFinite(item.importance)) {
    score += Math.min(25, item.importance * 30);
  }

  return score;
}

function rankAndDedupeSearchResults(candidates, query) {
  const queryNorm = normSearchText(query);
  const queryWords = queryNorm.split(' ').filter((w) => w.length >= 2);

  const scored = candidates
    .map((c) => ({ ...c, _score: scoreSearchCandidate(c, queryNorm, queryWords) }))
    .sort((a, b) => b._score - a._score);

  const kept = [];
  for (const item of scored) {
    const keyName = normSearchText(item.name);
    const keyCountry = normSearchText(item.country);
    const isPlaceLike = item.osmKey === 'place' || item.osmKey === 'boundary';

    let isDup = false;
    for (const prev of kept) {
      const prevName = normSearchText(prev.name);
      const prevCountry = normSearchText(prev.country);
      const sameNameCountry = keyName && keyName === prevName && keyCountry === prevCountry;
      const dLat = Math.abs(item.lat - prev.lat);
      const dLon = Math.abs(item.lon - prev.lon);
      const veryClose = dLat < 0.03 && dLon < 0.04;

      if (sameNameCountry) {
        const prevIsPlace = prev.osmKey === 'place' || prev.osmKey === 'boundary';
        // Keep distinct distant cities with the same name in different states (e.g. Paris TX vs Paris TN)
        const bothDistinctPlaces =
          isPlaceLike &&
          prevIsPlace &&
          item.state &&
          prev.state &&
          normSearchText(item.state) !== normSearchText(prev.state) &&
          (dLat > 0.25 || dLon > 0.25);
        if (!bothDistinctPlaces) {
          isDup = true;
          break;
        }
      } else if (veryClose && item.osmKey === 'railway' && prev.osmKey === 'place') {
        isDup = true;
        break;
      } else if (
        veryClose &&
        keyName &&
        prevName &&
        (keyName === prevName || (item.osmKey === prev.osmKey && keyName.includes(prevName))) &&
        item._score < prev._score - 15
      ) {
        isDup = true;
        break;
      }
    }
    if (isDup) continue;

    kept.push(item);
    if (kept.length >= 7) break;
  }

  return kept.map(({ id, name, displayName, lat, lon, type, country }) => ({
    id,
    name,
    displayName,
    lat,
    lon,
    type,
    country,
  }));
}

export async function searchLocations(query) {
  const cleanQuery = String(query || '').trim();
  const queryHasNonStandardScript = NON_LATIN_NON_CYRILLIC_RE.test(cleanQuery);

  try {
    const photonUrl = new URL('https://photon.komoot.io/api/');
    photonUrl.searchParams.set('q', cleanQuery);
    photonUrl.searchParams.set('limit', '20');
    photonUrl.searchParams.set('lang', 'en');

    const res = await fetch(photonUrl.toString(), {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7000),
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.features) && data.features.length > 0) {
        const candidates = [];
        for (let idx = 0; idx < data.features.length; idx++) {
          const f = data.features[idx];
          const p = f.properties || {};
          if (hasDisallowedScript([p.name, p.city, p.county, p.state, p.country], queryHasNonStandardScript)) {
            continue;
          }
          const [lon, lat] = f.geometry?.coordinates || [0, 0];
          const parts = [p.name, p.city || p.county, p.state, p.country]
            .filter(Boolean)
            .map((part) => cyrillicToLatin(part));
          const uniqueParts = [...new Set(parts)];
          candidates.push({
            id: p.osm_id ? `${p.osm_type || 'x'}-${p.osm_id}-${idx}` : `photon-${idx}`,
            name: cyrillicToLatin(p.name || p.city || uniqueParts[0] || cleanQuery),
            displayName: cyrillicToLatin(uniqueParts.join(', ')),
            lat: Number(lat),
            lon: Number(lon),
            type: p.osm_value || p.type || 'place',
            country: cyrillicToLatin(p.country || ''),
            state: cyrillicToLatin(p.state || ''),
            hasCity: Boolean(p.city),
            osmKey: p.osm_key || '',
            osmValue: p.osm_value || p.type || '',
          });
        }
        const ranked = rankAndDedupeSearchResults(candidates, cleanQuery);
        if (ranked.length > 0) return ranked;
      }
    }
  } catch (err) {
    console.warn('Photon geocoder failed, falling back to Nominatim:', err.message);
  }

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', cleanQuery);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '15');

  const res = await fetch(url.toString(), {
    headers: {
      'User-Agent': USER_AGENT,
      'Accept-Language': 'sr-Latn,en',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Nominatim HTTP ${res.status}`);
  }
  const items = await res.json();
  const candidates = [];
  for (const item of items) {
    const addr = item.address || {};
    if (
      hasDisallowedScript(
        [item.name, item.display_name, addr.city, addr.town, addr.state, addr.country],
        queryHasNonStandardScript
      )
    ) {
      continue;
    }
    candidates.push({
      id: item.place_id,
      name: cyrillicToLatin(item.name || item.display_name.split(',')[0]),
      displayName: cyrillicToLatin(item.display_name),
      lat: parseFloat(item.lat),
      lon: parseFloat(item.lon),
      type: item.type,
      country: cyrillicToLatin(addr.country || ''),
      state: cyrillicToLatin(addr.state || ''),
      hasCity: Boolean(addr.city || addr.town),
      osmKey: item.category || item.class || '',
      osmValue: item.type || '',
      importance: Number(item.importance) || 0,
    });
  }
  return rankAndDedupeSearchResults(candidates, cleanQuery);
}

export async function reverseGeocode(lat, lon) {
  try {
    const pUrl = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
    const res = await fetch(pUrl, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = await res.json();
      const p = data.features?.[0]?.properties;
      if (p) {
        const title = cyrillicToLatin(
          p.city || p.town || p.village || p.name || p.county || p.state || 'Izabrana lokacija'
        );
        const subtitle = cyrillicToLatin(p.country || p.state || '');
        return {
          title,
          subtitle,
          displayName: cyrillicToLatin([title, subtitle].filter(Boolean).join(', ')),
        };
      }
    }
  } catch {
    // Fallback to Nominatim
  }

  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lon));
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('zoom', '14');

  const res = await fetch(url.toString(), {
    headers: {
      'User-Agent': USER_AGENT,
      'Accept-Language': 'sr-Latn,en',
    },
    signal: AbortSignal.timeout(7000),
  });

  if (!res.ok) return null;
  const data = await res.json();
  const addr = data.address || {};
  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.suburb ||
    addr.county ||
    addr.state ||
    data.name ||
    'Izabrana lokacija';
  const country = addr.country || '';
  return {
    title: cyrillicToLatin(city),
    subtitle: cyrillicToLatin(country),
    displayName: cyrillicToLatin(data.display_name || city),
  };
}

export function computeSquareBounds(lat, lon, sizeMeters) {
  const half = sizeMeters / 2;
  const metersPerDegLat = 111320;
  const metersPerDegLon = 111320 * Math.cos((lat * Math.PI) / 180);
  const dLat = half / metersPerDegLat;
  const dLon = half / Math.max(metersPerDegLon, 1000);
  return {
    south: lat - dLat,
    north: lat + dLat,
    west: lon - dLon,
    east: lon + dLon,
    metersPerDegLat,
    metersPerDegLon,
  };
}

function projectToLocal(lat, lon, centerLat, centerLon, bounds) {
  return [
    (lon - centerLon) * bounds.metersPerDegLon,
    (lat - centerLat) * bounds.metersPerDegLat,
  ];
}

function parseMetersTag(raw) {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).replace(',', '.').trim();
  const match = s.match(/(-?[\d.]+)/);
  if (!match) return null;
  let val = parseFloat(match[1]);
  if (!Number.isFinite(val)) return null;
  if (/ft|feet|'/i.test(s)) val *= 0.3048;
  return val;
}

function isConstructionTag(tags = {}) {
  if (!tags) return false;
  const b = String(tags.building || '').toLowerCase();
  if (b === 'construction' || b === 'proposed') return true;
  if (tags.construction || tags.proposed) return true;
  if (tags.landuse === 'construction') return true;
  return false;
}

const CONSTRUCTION_BUILDING_KINDS = new Set([
  'yes',
  'residential',
  'apartments',
  'commercial',
  'office',
  'retail',
  'hotel',
  'mixed_use',
  'civic',
  'public',
  'tower',
  'university',
  'hospital',
  'school',
  'industrial',
  'warehouse',
  'construction',
  'proposed',
]);

function estimateBuildingHeight(tags = {}, isConstruction = false) {
  const h = parseMetersTag(tags.height);
  if (h !== null && h >= 1.5 && h <= 900) return h;

  const levels = parseMetersTag(tags['building:levels']);
  if (levels !== null && levels > 0 && levels <= 200) {
    const roofLevels = parseMetersTag(tags['roof:levels']) || 0;
    return Math.max(3.5, levels * 3.35 + roofLevels * 2.4 + 1.0);
  }

  if (isConstruction) {
    const cType = String(tags.construction || tags.proposed || tags.building || '').toLowerCase();
    if (cType === 'tower') return 32;
    if (cType === 'office' || cType === 'commercial' || cType === 'hotel') return 28;
    if (cType === 'apartments' || cType === 'residential' || cType === 'mixed_use') return 24;
    if (cType === 'industrial' || cType === 'warehouse') return 18;
    return 22;
  }

  const type = (tags.building || tags['building:part'] || '').toLowerCase();
  if (type === 'cathedral') return 32;
  if (type === 'church' || type === 'chapel') return 18;
  if (type === 'tower') return 38;
  if (type === 'stadium') return 22;
  if (type === 'apartments' || type === 'residential' || type === 'hotel') return 15;
  if (type === 'commercial' || type === 'office' || type === 'retail' || type === 'public') return 14;
  if (type === 'university' || type === 'hospital' || type === 'school') return 13;
  if (type === 'industrial' || type === 'warehouse') return 9;
  if (type === 'house' || type === 'detached' || type === 'semidetached_house' || type === 'terrace') return 7.5;
  if (type === 'garage' || type === 'shed' || type === 'kiosk' || type === 'roof') return 3.4;
  return 10.5;
}

function parseMinHeight(tags = {}) {
  const mh = parseMetersTag(tags.min_height);
  if (mh !== null && mh >= 0) return mh;
  const lv = parseMetersTag(tags['building:min_level']);
  if (lv !== null && lv > 0) return lv * 3.35;
  return 0;
}

function parseRoofDirection(raw) {
  if (!raw) return null;
  const s = String(raw).trim().toUpperCase();
  const compass = {
    N: 0,
    NNE: 22.5,
    NE: 45,
    ENE: 67.5,
    E: 90,
    ESE: 112.5,
    SE: 135,
    SSE: 157.5,
    S: 180,
    SSW: 202.5,
    SW: 225,
    WSW: 247.5,
    W: 270,
    WNW: 292.5,
    NW: 315,
    NNW: 337.5,
  };
  if (compass[s] !== undefined) return compass[s];
  const num = parseFloat(s.replace(',', '.'));
  return Number.isFinite(num) ? ((num % 360) + 360) % 360 : null;
}

function isNonSurfaceBuilding(tags = {}, includeConstruction = false) {
  if (!tags) return false;
  if (
    tags.location === 'underground' ||
    tags.tunnel === 'yes' ||
    tags.parking === 'underground' ||
    tags.covered === 'underground'
  ) {
    return true;
  }

  const buildingTag = String(tags.building || '').toLowerCase();
  if (
    buildingTag === 'underground' ||
    buildingTag === 'demolished' ||
    buildingTag === 'razed'
  ) {
    return true;
  }
  if (!includeConstruction) {
    if (buildingTag === 'proposed' || buildingTag === 'construction') {
      return true;
    }
    if ((tags.proposed || tags.construction) && !tags.building) {
      return true;
    }
  } else {
    // Reject non-building proposed/construction items like proposed roads (e.g. proposed=secondary)
    const cp = String(tags.proposed || tags.construction || '').toLowerCase();
    if (!tags.building && cp && !CONSTRUCTION_BUILDING_KINDS.has(cp)) {
      return true;
    }
  }

  const explicitHeight = parseMetersTag(tags.height) || 0;
  const explicitLevels = parseMetersTag(tags['building:levels']) || 0;
  const hasAboveGroundVolume = explicitHeight > 2 || explicitLevels > 0;

  if (tags.layer !== undefined) {
    const layer = parseFloat(tags.layer);
    if (Number.isFinite(layer) && layer < 0 && !hasAboveGroundVolume) {
      return true;
    }
  }

  if (tags.level !== undefined && !String(tags.level).includes(';')) {
    const level = parseFloat(tags.level);
    if (Number.isFinite(level) && level < 0 && !hasAboveGroundVolume) {
      return true;
    }
  }

  return false;
}

function normalizeOsmRoofColor(raw) {
  if (!raw) return null;
  const s = String(raw).trim().toLowerCase();
  if (!s || s === 'white' || s === 'ivory' || s === 'cream' || s === '#ffffff') return null;
  const named = {
    red: '#c45b43',
    terracotta: '#c76b48',
    brick: '#b85d43',
    orange: '#c97848',
    brown: '#8b6248',
    darkbrown: '#6e4c38',
    copper: '#4f8472',
    green: '#4b7d65',
    darkgreen: '#37614c',
    turquoise: '#4d877a',
    teal: '#467c78',
    blue: '#587490',
    darkblue: '#44596e',
    slate: '#5e6b78',
    grey: '#7c8187',
    gray: '#7c8187',
    darkgrey: '#585c61',
    darkgray: '#585c61',
    black: '#3e4247',
    gold: '#c9a24b',
    yellow: '#d1b062',
    ochre: '#c49b56',
  };
  if (named[s]) return named[s];
  if (/^#[0-9a-f]{6}$/i.test(s)) return s;
  return null;
}

function makeCircleRing(cx, cy, radiusM, segs = 12) {
  const ring = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    ring.push([cx + Math.cos(a) * radiusM, cy + Math.sin(a) * radiusM]);
  }
  return ring;
}

function extractBuildingMetadata(id, outer, holes, tags = {}) {
  const isConstruction = isConstructionTag(tags);
  const height = estimateBuildingHeight(tags, isConstruction);
  const minHeight = Math.min(parseMinHeight(tags), Math.max(0, height - 0.5));
  const rawRoofShape = (tags['roof:shape'] || tags['building:shape'] || '').toLowerCase().trim();
  const roofHeightTag = parseMetersTag(tags['roof:height']);
  const roofLevels = parseMetersTag(tags['roof:levels']);
  const roofHeight =
    roofHeightTag !== null && roofHeightTag > 0
      ? roofHeightTag
      : roofLevels !== null && roofLevels > 0
        ? roofLevels * 2.6
        : null;

  const isPart = Boolean(tags['building:part'] && tags['building:part'] !== 'no');
  const partIsNo = tags['building:part'] === 'no';
  const hasExplicitHeight = Boolean(tags.height || tags['building:levels']);
  const isLanduseConstruction = tags.landuse === 'construction' && !tags.building;

  return {
    id,
    outer,
    holes,
    height,
    minHeight,
    roofShape: rawRoofShape || null,
    roofColor: normalizeOsmRoofColor(tags['roof:colour']),
    roofHeight,
    roofDirection: parseRoofDirection(tags['roof:direction']),
    roofOrientation: (tags['roof:orientation'] || '').toLowerCase() || null,
    isPart,
    partIsNo,
    isConstruction,
    isLanduseConstruction,
    hasExplicitHeight,
    indoor: tags.indoor === 'yes',
    name: tags.name || tags['name:en'] || tags['int_name'] || '',
    wikidata: tags.wikidata || '',
    dmrId: tags['3dmr'] || '',
    kind: (tags.building || tags['building:part'] || tags.construction || tags.proposed || 'yes').toLowerCase(),
    denomination: (tags.denomination || '').toLowerCase(),
    manMade: (tags.man_made || '').toLowerCase(),
  };
}

function roadWidthMeters(highway) {
  switch (highway) {
    case 'motorway':
    case 'trunk':
      return 14;
    case 'motorway_link':
    case 'trunk_link':
      return 7.2;
    case 'primary':
      return 11;
    case 'primary_link':
    case 'secondary_link':
      return 6.2;
    case 'secondary':
      return 9;
    case 'tertiary':
      return 7.5;
    case 'residential':
    case 'living_street':
    case 'unclassified':
      return 5.5;
    case 'pedestrian':
    case 'footway':
    case 'service':
      return 3.8;
    default:
      return 3.5;
  }
}

async function fetchOsmData(bounds, { includeConstruction = false } = {}) {
  const osmBbox = `${bounds.west.toFixed(6)},${bounds.south.toFixed(6)},${bounds.east.toFixed(6)},${bounds.north.toFixed(6)}`;
  try {
    const osmUrl = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${osmBbox}`;
    const res = await fetch(osmUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      const json = await res.json();
      if (json && Array.isArray(json.elements)) {
        return json;
      }
    } else {
      console.warn(`OSM v0.6 API HTTP ${res.status}, falling back to Overpass...`);
    }
  } catch (err) {
    console.warn('OSM v0.6 API failed, falling back to Overpass:', err.message);
  }

  const bbox = `${bounds.south.toFixed(6)},${bounds.west.toFixed(6)},${bounds.north.toFixed(6)},${bounds.east.toFixed(6)}`;
  const constructionQueryLines = includeConstruction
    ? `  way["landuse"="construction"](${bbox});
  relation["landuse"="construction"](${bbox});
  way["construction"](${bbox});
  way["proposed"](${bbox});`
    : '';
  const query = `
[out:json][timeout:25];
(
  way["building"](${bbox});
  way["building:part"](${bbox});
  relation["building"](${bbox});
  relation["building:part"](${bbox});
${constructionQueryLines}
  way["man_made"~"^(tower|bridge|pier|quay|embankment|silo|storage_tank|chimney|water_tower|lighthouse)$"](${bbox});
  relation["man_made"="bridge"](${bbox});
  way["natural"="water"](${bbox});
  way["waterway"~"^(riverbank|river|canal|dock|dam|weir)$"](${bbox});
  way["leisure"~"^(park|garden|pitch|swimming_pool|stadium)$"](${bbox});
  relation["leisure"~"^(park|garden|stadium)$"](${bbox});
  way["amenity"~"^(parking|fountain)$"](${bbox});
  way["place"="square"](${bbox});
  way["landuse"~"^(plaza|grass|forest|meadow|recreation_ground|village_green)$"](${bbox});
  relation["landuse"~"^(grass|forest|meadow|recreation_ground|village_green)$"](${bbox});
  way["barrier"~"^(city_wall|retaining_wall)$"](${bbox});
  way["historic"~"^(castle_wall|citywalls)$"](${bbox});
  way["railway"~"^(rail|tram|light_rail|platform)$"](${bbox});
  way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|residential|pedestrian|unclassified|living_street|steps)$"](${bbox});
  node["natural"="tree"](${bbox});
  node["amenity"="fountain"](${bbox});
  node["man_made"~"^(chimney|lighthouse|water_tower)$"](${bbox});
);
out tags geom(${bbox});
`.trim();

  let lastError = null;
  for (const endpoint of OVERPASS_MIRRORS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(22000),
      });
      if (!res.ok) {
        lastError = new Error(`${endpoint} HTTP ${res.status}`);
        continue;
      }
      const text = await res.text();
      if (!text.trim().startsWith('{')) {
        lastError = new Error(`${endpoint} returned non-JSON response`);
        continue;
      }
      const json = JSON.parse(text);
      if (json && Array.isArray(json.elements)) {
        return json;
      }
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('OpenStreetMap serveri su trenutno zauzeti. Pokušajte manji obuhvat ili ponovo za par sekundi.');
}

/**
 * Fetch higher-resolution NxN elevation grid via Open-Meteo Elevation API (free, chunked <=100 coords per request).
 */
async function fetchElevationGrid(bounds, gridSize = 14) {
  const coords = [];
  for (let r = 0; r < gridSize; r++) {
    const v = r / (gridSize - 1);
    const lat = bounds.south + v * (bounds.north - bounds.south);
    for (let c = 0; c < gridSize; c++) {
      const u = c / (gridSize - 1);
      const lon = bounds.west + u * (bounds.east - bounds.west);
      coords.push([lat.toFixed(5), lon.toFixed(5)]);
    }
  }

  try {
    // Open-Meteo allows up to 100 coordinates per request; batch in parallel chunks of 98
    const chunks = [];
    for (let i = 0; i < coords.length; i += 98) {
      chunks.push(coords.slice(i, i + 98));
    }

    const chunkResults = await Promise.all(
      chunks.map(async (chunk) => {
        const lats = chunk.map((c) => c[0]).join(',');
        const lons = chunk.map((c) => c[1]).join(',');
        const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`;
        const res = await fetch(url, {
          headers: { 'User-Agent': USER_AGENT },
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) throw new Error(`Elevation HTTP ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data.elevation) || data.elevation.length !== chunk.length) {
          throw new Error('Unexpected elevation chunk size');
        }
        return data.elevation;
      })
    );

    const values = chunkResults.flat().map((e) => (Number.isFinite(e) ? e : 0));
    const min = Math.min(...values);
    const max = Math.max(...values);
    return {
      gridSize,
      values,
      min,
      max,
      reliefMeters: Math.max(0, max - min),
    };
  } catch (err) {
    console.warn('Elevation fetch failed, falling back to flat terrain:', err.message);
    return {
      gridSize,
      values: new Array(gridSize * gridSize).fill(0),
      min: 0,
      max: 0,
      reliefMeters: 0,
    };
  }
}

function stitchCoordRings(chains) {
  const samePt = (a, b) => Math.abs(a[0] - b[0]) < 0.05 && Math.abs(a[1] - b[1]) < 0.05;
  const pool = chains.filter((c) => c && c.length >= 2).map((c) => [...c]);
  const rings = [];

  while (pool.length > 0) {
    let current = pool.shift();
    let changed = true;
    while (changed && !samePt(current[0], current[current.length - 1])) {
      changed = false;
      const head = current[0];
      const tail = current[current.length - 1];
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        const cHead = c[0];
        const cTail = c[c.length - 1];
        if (samePt(tail, cHead)) {
          current = current.concat(c.slice(1));
          pool.splice(i, 1);
          changed = true;
          break;
        } else if (samePt(tail, cTail)) {
          current = current.concat(c.slice(0, -1).reverse());
          pool.splice(i, 1);
          changed = true;
          break;
        } else if (samePt(head, cTail)) {
          current = c.slice(0, -1).concat(current);
          pool.splice(i, 1);
          changed = true;
          break;
        } else if (samePt(head, cHead)) {
          current = c.slice(1).reverse().concat(current);
          pool.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    if (current.length >= 3) {
      rings.push(current);
    }
  }
  return rings;
}

function ringCentroid(pts) {
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p[0];
    sy += p[1];
  }
  return [sx / pts.length, sy / pts.length];
}

function pointInPolygon(pt, ring) {
  let inside = false;
  const [x, y] = pt;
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

function ringAreaAbs(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  }
  return Math.abs(a) * 0.5;
}

function parseOsmElements(data, lat, lon, bounds, { includeConstruction = false } = {}) {
  const nodeMap = new Map();
  const wayMap = new Map();
  const rawBuildings = [];
  const waterPolygons = [];
  const waterLines = [];
  const parks = [];
  const parkings = [];
  const plazas = [];
  const walls = [];
  const piers = [];
  const pools = [];
  const platforms = [];
  const roads = [];
  const footways = [];
  const pitches = [];
  const railways = [];
  const trees = [];
  const bridges = [];

  for (const el of data.elements) {
    if (el.type === 'node' && Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
      const pt = projectToLocal(el.lat, el.lon, lat, lon, bounds);
      nodeMap.set(el.id, pt);
      if (el.tags?.natural === 'tree') {
        const h = parseMetersTag(el.tags.height) || 8.5;
        trees.push({ x: pt[0], y: pt[1], height: Math.min(Math.max(h, 4), 22) });
      } else if (el.tags?.amenity === 'fountain') {
        pools.push({ outer: makeCircleRing(pt[0], pt[1], 4.2, 12), kind: 'fountain' });
      } else if (
        el.tags?.man_made === 'chimney' ||
        el.tags?.man_made === 'lighthouse' ||
        el.tags?.man_made === 'water_tower'
      ) {
        const mmKind = el.tags.man_made;
        const rM = mmKind === 'chimney' ? 2.4 : 4.2;
        const hM = parseMetersTag(el.tags.height) || (mmKind === 'chimney' ? 36 : mmKind === 'lighthouse' ? 26 : 22);
        rawBuildings.push(
          extractBuildingMetadata(`node-${el.id}`, makeCircleRing(pt[0], pt[1], rM, 12), [], {
            ...el.tags,
            height: String(hM),
            building: mmKind,
            'roof:shape': mmKind === 'water_tower' ? 'dome' : 'flat',
          })
        );
      }
    } else if (el.type === 'way') {
      wayMap.set(el.id, el);
    }
  }

  const wayToPoints = (way) => {
    if (!way) return [];
    if (Array.isArray(way.geometry)) {
      const pts = [];
      for (const pt of way.geometry) {
        if (pt && Number.isFinite(pt.lat) && Number.isFinite(pt.lon)) {
          pts.push(projectToLocal(pt.lat, pt.lon, lat, lon, bounds));
        }
      }
      return pts;
    }
    if (Array.isArray(way.nodes)) {
      const pts = [];
      for (const nid of way.nodes) {
        const p = nodeMap.get(nid);
        if (p) pts.push(p);
      }
      return pts;
    }
    return [];
  };

  const seenRelationWays = new Set();

  // Process multipolygon relations
  const parkLanduseSet = new Set(['grass', 'forest', 'meadow', 'recreation_ground', 'village_green']);
  for (const el of data.elements) {
    if (el.type !== 'relation' || !el.tags || !Array.isArray(el.members)) continue;
    const tags = el.tags;
    const isLanduseConstruction = includeConstruction && tags.landuse === 'construction';
    const isBuilding = Boolean(
      tags.building ||
      (tags['building:part'] && tags['building:part'] !== 'no') ||
      isLanduseConstruction
    );
    const isBridge = !isBuilding && tags.man_made === 'bridge';
    const isStadium = !isBuilding && tags.leisure === 'stadium';
    const isWater = tags.natural === 'water' || tags.waterway === 'riverbank';
    const isPark =
      tags.leisure === 'park' ||
      tags.leisure === 'garden' ||
      parkLanduseSet.has(tags.landuse);
    if (!isBuilding && !isBridge && !isStadium && !isWater && !isPark) continue;
    if (isBuilding && isNonSurfaceBuilding(tags, includeConstruction)) continue;

    const outerChains = [];
    const innerChains = [];
    for (const m of el.members) {
      if (m.type !== 'way') continue;
      const pts = Array.isArray(m.geometry) ? wayToPoints({ geometry: m.geometry }) : wayToPoints(wayMap.get(m.ref));
      if (pts.length < 2) continue;
      if (m.role === 'inner') {
        innerChains.push(pts);
      } else {
        outerChains.push(pts);
      }
      if (m.ref) seenRelationWays.add(m.ref);
    }

    const outerRings = stitchCoordRings(outerChains);
    const innerRings = stitchCoordRings(innerChains);

    for (const outer of outerRings) {
      if (outer.length >= 3) {
        if (isBuilding) {
          rawBuildings.push(extractBuildingMetadata(`rel-${el.id}`, outer, innerRings, tags));
        } else if (isBridge) {
          bridges.push({ outer, holes: innerRings });
        } else if (isStadium) {
          pitches.push({ outer, holes: innerRings, sport: tags.sport || 'stadium' });
        } else if (isWater) {
          waterPolygons.push({ outer, holes: innerRings });
        } else if (isPark) {
          parks.push({ outer, holes: innerRings });
        }
      }
    }
  }

  // Process ways
  for (const el of data.elements) {
    if (el.type !== 'way' || !el.tags) continue;
    const tags = el.tags;
    const pts = wayToPoints(el);
    if (pts.length < 2) continue;

    const isBuildingPart = Boolean(tags['building:part'] && tags['building:part'] !== 'no');
    const isBuilding = Boolean(tags.building && tags.building !== 'no');
    const isConstructionWay =
      includeConstruction &&
      !isBuilding &&
      !isBuildingPart &&
      (tags.landuse === 'construction' ||
        ((tags.construction || tags.proposed) &&
          CONSTRUCTION_BUILDING_KINDS.has(String(tags.construction || tags.proposed || '').toLowerCase())));
    const manMadeType = String(tags.man_made || '').toLowerCase();
    const isVerticalManMade =
      pts.length >= 3 &&
      (manMadeType === 'tower' ||
        manMadeType === 'silo' ||
        manMadeType === 'storage_tank' ||
        manMadeType === 'chimney' ||
        manMadeType === 'water_tower' ||
        manMadeType === 'lighthouse');

    if ((isBuilding || isBuildingPart || isConstructionWay || isVerticalManMade) && !seenRelationWays.has(el.id)) {
      if (isNonSurfaceBuilding(tags, includeConstruction)) continue;
      if (pts.length >= 3) {
        const extraTags =
          isVerticalManMade && !isBuilding
            ? {
                ...tags,
                height:
                  tags.height ||
                  String(
                    manMadeType === 'chimney'
                      ? 34
                      : manMadeType === 'lighthouse' || manMadeType === 'water_tower'
                        ? 22
                        : 16
                  ),
                building: manMadeType,
                'roof:shape':
                  tags['roof:shape'] || (manMadeType === 'silo' || manMadeType === 'storage_tank' ? 'dome' : 'flat'),
              }
            : tags;
        rawBuildings.push(extractBuildingMetadata(`way-${el.id}`, pts, [], extraTags));
      }
      continue;
    }

    if (
      tags.barrier === 'city_wall' ||
      tags.barrier === 'retaining_wall' ||
      tags.historic === 'castle_wall' ||
      tags.historic === 'citywalls' ||
      tags.man_made === 'embankment'
    ) {
      const isFort =
        tags.barrier === 'city_wall' ||
        tags.historic === 'castle_wall' ||
        tags.historic === 'citywalls';
      const isEmbankment = tags.man_made === 'embankment';
      walls.push({
        points: pts,
        height: parseMetersTag(tags.height) || (isFort ? 8.0 : isEmbankment ? 3.2 : 3.6),
        width: parseMetersTag(tags.width) || (isFort ? 2.8 : isEmbankment ? 2.0 : 1.4),
        kind: isFort ? 'castle_wall' : isEmbankment ? 'embankment' : 'retaining_wall',
      });
      continue;
    }

    if (tags.man_made === 'pier' || tags.man_made === 'quay' || tags.waterway === 'dam' || tags.waterway === 'weir') {
      const pFirst = pts[0];
      const pLast = pts[pts.length - 1];
      const isClosed =
        pts.length >= 3 && (tags.area === 'yes' || Math.hypot(pFirst[0] - pLast[0], pFirst[1] - pLast[1]) < 2.5);
      piers.push({
        points: pts,
        isArea: isClosed,
        width: parseMetersTag(tags.width) || (tags.waterway === 'dam' ? 5.5 : 3.0),
        kind: tags.waterway || tags.man_made,
      });
      continue;
    }

    if ((tags.leisure === 'swimming_pool' || tags.amenity === 'fountain') && pts.length >= 3) {
      pools.push({ outer: pts, kind: tags.amenity === 'fountain' ? 'fountain' : 'pool' });
      continue;
    }

    if (tags.railway === 'platform') {
      const pFirst = pts[0];
      const pLast = pts[pts.length - 1];
      const isClosed =
        pts.length >= 3 && (tags.area === 'yes' || Math.hypot(pFirst[0] - pLast[0], pFirst[1] - pLast[1]) < 2.5);
      platforms.push({ points: pts, isArea: isClosed, width: 4.0 });
      continue;
    }

    if (tags.place === 'square' || tags.landuse === 'plaza') {
      if (pts.length >= 3) plazas.push({ outer: pts });
      continue;
    }

    if (tags.highway === 'pedestrian') {
      const pFirst = pts[0];
      const pLast = pts[pts.length - 1];
      const isClosed =
        pts.length >= 3 && (tags.area === 'yes' || Math.hypot(pFirst[0] - pLast[0], pFirst[1] - pLast[1]) < 2.5);
      if (isClosed && ringAreaAbs(pts) >= 120) {
        plazas.push({ outer: pts });
        continue;
      }
    }

    if (tags.man_made === 'bridge' && pts.length >= 3) {
      bridges.push({ outer: pts });
      continue;
    }

    if ((tags.natural === 'water' || tags.waterway === 'riverbank' || tags.waterway === 'dock') && !seenRelationWays.has(el.id)) {
      if (pts.length >= 3) {
        waterPolygons.push({ outer: pts, holes: [] });
      }
      continue;
    }

    if (tags.waterway === 'river' || tags.waterway === 'canal') {
      waterLines.push({
        points: pts,
        width: tags.waterway === 'river' ? 30 : 14,
      });
      continue;
    }

    if (tags.highway) {
      if (tags.tunnel === 'yes') continue;
      if (!includeConstruction && (tags.highway === 'proposed' || tags.highway === 'construction')) continue;
      const layerNum = parseInt(tags.layer, 10) || 0;
      const isHighway =
        tags.highway === 'motorway' ||
        tags.highway === 'motorway_link' ||
        tags.highway === 'trunk' ||
        tags.highway === 'trunk_link';
      const isElevated = tags.bridge === 'yes' || tags.bridge === 'viaduct' || layerNum >= 1;
      if (tags.highway === 'footway' || tags.highway === 'path' || tags.highway === 'cycleway' || tags.highway === 'steps') {
        const isSteps = tags.highway === 'steps';
        footways.push({
          points: pts,
          width: isSteps ? 2.6 : 2.2,
          isBridge: isElevated,
          isSteps,
          layer: layerNum,
        });
      } else {
        roads.push({
          points: pts,
          width: roadWidthMeters(tags.highway),
          kind: tags.highway,
          isBridge: isElevated,
          layer: layerNum,
          isHighway,
          isBoulevard:
            tags.highway === 'primary' ||
            tags.highway === 'secondary' ||
            tags.highway === 'tertiary',
        });
      }
      continue;
    }

    if (
      tags.amenity === 'parking' &&
      pts.length >= 3 &&
      tags.parking !== 'underground' &&
      tags.parking !== 'multi-storey' &&
      (parseInt(tags.layer, 10) || 0) >= 0
    ) {
      parkings.push({ outer: pts });
      continue;
    }

    if (tags.railway === 'rail' || tags.railway === 'tram' || tags.railway === 'light_rail') {
      if (tags.tunnel !== 'yes') {
        railways.push({
          points: pts,
          width: tags.railway === 'rail' ? 4.2 : 2.8,
          isBridge: tags.bridge === 'yes' || tags.bridge === 'viaduct',
        });
      }
      continue;
    }

    if ((tags.leisure === 'pitch' || tags.leisure === 'stadium') && pts.length >= 3 && !seenRelationWays.has(el.id)) {
      pitches.push({ outer: pts, sport: tags.sport || (tags.leisure === 'stadium' ? 'stadium' : 'generic') });
      continue;
    }

    if (tags.natural === 'tree_row') {
      for (const p of pts) {
        trees.push({ x: p[0], y: p[1], height: 9 });
      }
      continue;
    }

    if (
      tags.leisure === 'park' ||
      tags.leisure === 'garden' ||
      tags.leisure === 'playground' ||
      tags.leisure === 'common' ||
      tags.landuse === 'grass' ||
      tags.landuse === 'forest' ||
      tags.landuse === 'meadow' ||
      tags.landuse === 'recreation_ground' ||
      tags.landuse === 'village_green' ||
      tags.landuse === 'greenfield' ||
      tags.natural === 'wood' ||
      tags.natural === 'grassland' ||
      tags.natural === 'scrub'
    ) {
      if (pts.length >= 3) {
        parks.push({
          outer: pts,
          isWooded:
            tags.landuse === 'forest' ||
            tags.natural === 'wood' ||
            tags.natural === 'scrub',
        });
      }
    }
  }

  // OSM Simple 3D Buildings (S3DB) hierarchy resolution:
  // If a building outline has `building:part=no` OR has >= 2 ground-touching building:part children covering its footprint,
  // suppress the outer shell so detailed 3D building parts shine through without stranding upper tiers in mid-air!
  const parts = rawBuildings.filter((b) => b.isPart);
  const groundPartMeta = parts
    .filter((p) => p.minHeight <= 1.5)
    .map((p) => ({
      part: p,
      centroid: ringCentroid(p.outer),
      area: ringAreaAbs(p.outer),
    }));

  const buildings = [];
  const completedCentroids = rawBuildings
    .filter((b) => !b.isConstruction && !b.isPart && b.outer && b.outer.length >= 3)
    .map((b) => ringCentroid(b.outer));
  for (const b of rawBuildings) {
    if (b.isPart) {
      // Skip purely indoor unmarked small partitions that have no explicit height
      if (b.indoor && !b.hasExplicitHeight) continue;
      buildings.push(b);
      continue;
    }

    if (b.partIsNo) {
      // Explicit OSM Simple 3D Buildings rule: building:part=no means outline is replaced by parts
      continue;
    }

    // Avoid extruding huge construction zone site polygons (e.g. landuse=construction)
    // on top of existing finished buildings inside them.
    if (b.isLanduseConstruction && !b.hasExplicitHeight) {
      const cArea = ringAreaAbs(b.outer);
      if (cArea > 12000) continue;
      const containsCompleted = completedCentroids.some((pt) => pointInPolygon(pt, b.outer));
      if (containsCompleted) continue;
    }

    // Only suppress outer outline if >= 2 ground-touching parts cover > 65% of its footprint
    const bArea = ringAreaAbs(b.outer);
    if (bArea > 80 && groundPartMeta.length >= 2) {
      let coveredArea = 0;
      let childCount = 0;
      for (const pm of groundPartMeta) {
        if (pointInPolygon(pm.centroid, b.outer)) {
          childCount++;
          coveredArea += pm.area;
        }
      }
      if (childCount >= 2 && coveredArea >= bArea * 0.65) {
        continue;
      }
    }

    buildings.push(b);
  }

  // No-floating-parts guard: if a building:part has minHeight > 0.5m, ensure a ground-level building sits underneath it;
  // otherwise anchor it to the ground so no upper floor ever hovers disconnected in 3D print!
  const groundSupport = buildings
    .filter((g) => g.minHeight <= 1.5 && g.outer && g.outer.length >= 3)
    .map((g) => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of g.outer) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      return {
        b: g,
        minX: minX - 2,
        maxX: maxX + 2,
        minY: minY - 2,
        maxY: maxY + 2,
        centroid: ringCentroid(g.outer),
      };
    });

  for (const b of buildings) {
    if (b.minHeight <= 0.5) continue;
    const [cx, cy] = ringCentroid(b.outer);
    let hasSupport = false;
    for (const sup of groundSupport) {
      if (sup.b === b) continue;
      if (cx >= sup.minX && cx <= sup.maxX && cy >= sup.minY && cy <= sup.maxY) {
        if (
          pointInPolygon([cx, cy], sup.b.outer) ||
          pointInPolygon(sup.centroid, b.outer) ||
          b.outer.some((pt) => pointInPolygon(pt, sup.b.outer))
        ) {
          hasSupport = true;
          break;
        }
      }
    }
    if (!hasSupport) {
      b.minHeight = 0;
    }
  }

  return { buildings, waterPolygons, waterLines, parks, parkings, plazas, walls, piers, pools, platforms, roads, footways, pitches, railways, trees, bridges };
}

function makeBboxList(polys = [], pad = 0) {
  return polys
    .filter((p) => p?.outer && p.outer.length >= 3)
    .map((p) => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of p.outer) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      return {
        minX: minX - pad,
        maxX: maxX + pad,
        minY: minY - pad,
        maxY: maxY + pad,
        cx: (minX + maxX) * 0.5,
        cy: (minY + maxY) * 0.5,
        ring: p.outer,
      };
    });
}

function mergeBuildingsHybrid(
  osmBuildings = [],
  overtureBuildings = [],
  mvtBuildings = [],
  halfMeters = 500,
  osmParks = [],
  osmWater = []
) {
  const merged = osmBuildings.map((b) => ({ ...b }));
  const osmBoxes = makeBboxList(merged, 8.0);
  const osmParkBoxes = makeBboxList(osmParks, 0);
  const osmWaterBoxes = makeBboxList(osmWater, 1.5);
  const ovBoxes = makeBboxList(overtureBuildings || [], 4.0);

  // Step A: Enrich OSM buildings lacking explicit height tags using Overture / AI heights
  // (checks both building footprints AND explicit-height Overture building_part children!)
  let heightsEnriched = 0;
  for (let i = 0; i < merged.length; i++) {
    const ob = merged[i];
    if (ob.hasExplicitHeight || !osmBoxes[i]) continue;
    const { cx, cy, minX, maxX, minY, maxY, ring } = osmBoxes[i];
    let bestH = null;
    let bestOv = null;
    for (let j = 0; j < (overtureBuildings?.length || 0); j++) {
      const ov = overtureBuildings[j];
      const ovb = ovBoxes[j];
      if (!ov?.hasExplicitHeight || ov.height <= 3.5 || !ovb) continue;
      const matchesCentroid =
        cx >= ovb.minX && cx <= ovb.maxX && cy >= ovb.minY && cy <= ovb.maxY &&
        (pointInPolygon([cx, cy], ovb.ring) || Math.hypot(cx - ovb.cx, cy - ovb.cy) < 5);
      const isPartInsideOb =
        ov.isPart &&
        ovb.cx >= minX && ovb.cx <= maxX && ovb.cy >= minY && ovb.cy <= maxY &&
        pointInPolygon([ovb.cx, ovb.cy], ring);
      if (matchesCentroid || isPartInsideOb) {
        if (bestH === null || ov.height > bestH) {
          bestH = ov.height;
          bestOv = ov;
        }
      }
    }
    if (bestOv && bestH !== null) {
      ob.height = bestH;
      ob.hasExplicitHeight = true;
      if (!ob.roofShape && bestOv.roofShape) ob.roofShape = bestOv.roofShape;
      if (!ob.roofHeight && bestOv.roofHeight) ob.roofHeight = bestOv.roofHeight;
      if (ob.roofDirection == null && bestOv.roofDirection != null) ob.roofDirection = bestOv.roofDirection;
      if (!ob.minHeight && bestOv.minHeight) ob.minHeight = bestOv.minHeight;
      heightsEnriched++;
    }
  }

  const addedCentroids = [];
  const limit = halfMeters + 35;
  const urbanRadiusSq = 155 * 155;

  const isInsideWaterOrPark = (cx, cy) => {
    for (const wb of osmWaterBoxes) {
      if (cx >= wb.minX && cx <= wb.maxX && cy >= wb.minY && cy <= wb.maxY && pointInPolygon([cx, cy], wb.ring)) {
        return true;
      }
    }
    for (const pb of osmParkBoxes) {
      if (cx >= pb.minX && cx <= pb.maxX && cy >= pb.minY && cy <= pb.maxY && pointInPolygon([cx, cy], pb.ring)) {
        return true;
      }
    }
    return false;
  };

  // Step B: Append missing footprints — fresh Overture 2026 footprints first, then MapTiler MVT fallback
  const appendCandidates = (candidates, useDenseNeighborhoodCutoff) => {
    let added = 0;
    for (const cand of candidates || []) {
      if (!cand.outer || cand.outer.length < 3) continue;
      const [cx, cy] = ringCentroid(cand.outer);
      if (Math.abs(cx) > limit || Math.abs(cy) > limit) continue;
      if (isInsideWaterOrPark(cx, cy)) continue;

      let coveredByOsm = false;
      let nearbyOsmCount = 0;
      const overlapDist = useDenseNeighborhoodCutoff ? 8 : 5;
      for (const ob of osmBoxes) {
        const dx = cx - ob.cx;
        const dy = cy - ob.cy;
        if (useDenseNeighborhoodCutoff && dx * dx + dy * dy <= urbanRadiusSq) {
          nearbyOsmCount++;
          if (nearbyOsmCount >= 4) {
            coveredByOsm = true;
            break;
          }
        }
        if (cx >= ob.minX && cx <= ob.maxX && cy >= ob.minY && cy <= ob.maxY) {
          if (pointInPolygon([cx, cy], ob.ring) || Math.hypot(dx, dy) < overlapDist) {
            // Preserve tall explicit-height Overture towers rising above low flat OSM podiums (e.g. <= 6.5m)
            const parentObj = merged[osmBoxes.indexOf(ob)];
            const risesAboveLowPodium =
              !useDenseNeighborhoodCutoff &&
              cand.hasExplicitHeight &&
              cand.height >= 12 &&
              parentObj &&
              !parentObj.isPart &&
              parentObj.height <= 6.5 &&
              cand.height >= parentObj.height + 6.0;
            if (!risesAboveLowPodium) {
              coveredByOsm = true;
              break;
            }
          }
        }
      }
      if (coveredByOsm) continue;

      let dup = false;
      for (const [ax, ay] of addedCentroids) {
        if ((ax - cx) ** 2 + (ay - cy) ** 2 < 9) {
          dup = true;
          break;
        }
      }
      if (dup) continue;

      addedCentroids.push([cx, cy]);
      merged.push(cand);
      added++;
    }
    return added;
  };

  const overtureAddedCount = appendCandidates(overtureBuildings, false);
  appendCandidates(mvtBuildings, true);

  // Step C: Preserve Overture building_part features with explicit heights inside flat OSM OR
  // Overture parent outlines when OSM lacks building:part children for that outline.
  const osmPartMeta = osmBuildings
    .filter((b) => b.isPart && b.outer && b.outer.length >= 3)
    .map((p) => ({ centroid: ringCentroid(p.outer) }));

  const ovParts = (overtureBuildings || []).filter(
    (ov) => ov?.isPart && ov.hasExplicitHeight && ov.height >= 3.5 && ov.outer && ov.outer.length >= 3
  );

  let overturePartsAdded = 0;
  if (ovParts.length > 0 && merged.length > 0) {
    const parentCount = merged.length;
    const parentBoxes = makeBboxList(merged, 4.0);
    const ovPartMeta = ovParts.map((p) => {
      const [cx, cy] = ringCentroid(p.outer);
      return { part: p, cx, cy, area: ringAreaAbs(p.outer) };
    });

    const addedPartKeys = [];
    const outlinesToReplace = new Set();

    for (let i = 0; i < parentCount; i++) {
      const ob = merged[i];
      if (!ob || ob.isPart || !ob.outer || ob.outer.length < 3) continue;
      const obArea = ringAreaAbs(ob.outer);
      if (obArea < 60) continue;
      const obBox = parentBoxes[i];
      if (!obBox) continue;

      // Skip outlines that already have OSM building:part children
      let hasOsmPart = false;
      for (const pm of osmPartMeta) {
        const [px, py] = pm.centroid;
        if (px >= obBox.minX && px <= obBox.maxX && py >= obBox.minY && py <= obBox.maxY && pointInPolygon(pm.centroid, ob.outer)) {
          hasOsmPart = true;
          break;
        }
      }
      if (hasOsmPart) continue;

      // Gather explicit-height Overture building_part features whose centroids sit inside this outline
      const matched = [];
      let minH = Infinity;
      let maxH = 0;
      let groundArea = 0;
      let groundCount = 0;
      for (const pm of ovPartMeta) {
        if (Math.abs(pm.cx) > limit || Math.abs(pm.cy) > limit) continue;
        if (pm.cx < obBox.minX || pm.cx > obBox.maxX || pm.cy < obBox.minY || pm.cy > obBox.maxY) continue;
        if (!pointInPolygon([pm.cx, pm.cy], ob.outer)) continue;
        matched.push(pm);
        if (pm.part.height < minH) minH = pm.part.height;
        if (pm.part.height > maxH) maxH = pm.part.height;
        if ((pm.part.minHeight || 0) <= 1.5) {
          groundCount++;
          groundArea += pm.area;
        }
      }
      if (matched.length === 0) continue;

      const addsRealVolumeDetail =
        maxH > ob.height + 1.5 ||
        (matched.length >= 2 && maxH - minH >= 2.0 && groundArea >= obArea * 0.25) ||
        (!ob.hasExplicitHeight && matched.length >= 2);
      if (!addsRealVolumeDetail) continue;

      for (const pm of matched) {
        const dup = addedPartKeys.some(
          (k) =>
            (k.cx - pm.cx) ** 2 + (k.cy - pm.cy) ** 2 < 6.25 &&
            Math.abs(k.h - pm.part.height) < 0.8 &&
            Math.abs(k.minH - (pm.part.minHeight || 0)) < 0.8
        );
        if (dup) continue;
        addedPartKeys.push({
          cx: pm.cx,
          cy: pm.cy,
          h: pm.part.height,
          minH: pm.part.minHeight || 0,
        });
        merged.push(pm.part);
        overturePartsAdded++;
      }

      // Only suppress the flat shell if >= 2 ground-touching Overture parts cover >= 70% of it
      if (groundCount >= 2 && groundArea >= obArea * 0.7) {
        outlinesToReplace.add(ob.id);
      }
    }

    if (outlinesToReplace.size > 0) {
      for (let i = merged.length - 1; i >= 0; i--) {
        if (!merged[i].isPart && outlinesToReplace.has(merged[i].id)) {
          merged.splice(i, 1);
        }
      }
    }
  }

  return { buildings: merged, overtureAddedCount, overturePartsAdded, heightsEnriched };
}

const SPECIALIZED_BUILDING_KINDS = new Set([
  'cathedral',
  'church',
  'chapel',
  'tower',
  'stadium',
  'chimney',
  'silo',
  'storage_tank',
  'water_tower',
  'lighthouse',
]);

const SMALL_OUTBUILDING_KINDS = new Set(['garage', 'shed', 'kiosk', 'roof', 'outbuilding']);
const HOUSE_BUILDING_KINDS = new Set(['house', 'detached', 'semidetached_house', 'terrace']);

function clampNum(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function refineUntaggedBuildingHeights(buildings, urbanAtlasGrid, ghslGrid, centerLat, centerLon, bounds) {
  let urbanAtlasHeightsApplied = 0;
  let ghslHeightsApplied = 0;
  for (const b of buildings) {
    if (b.hasExplicitHeight || b.isPart || b.isConstruction || !b.outer || b.outer.length < 3) continue;
    const kind = String(b.kind || b.buildingType || '').toLowerCase();
    if (SPECIALIZED_BUILDING_KINDS.has(kind)) continue;

    const areaM2 = ringAreaAbs(b.outer);
    const [cx, cy] = ringCentroid(b.outer);
    const hash = Math.abs(Math.sin(cx * 0.137 + cy * 0.293) * 43758.5453) % 1;
    const variance = 0.85 + 0.30 * hash;

    let h;
    if (areaM2 < 40 || SMALL_OUTBUILDING_KINDS.has(kind)) {
      h = clampNum(3.2 * variance, 2.8, 4.6);
    } else {
      const uaH = urbanAtlasGrid
        ? urbanAtlasGrid.sampleBuildingMeters(b.outer, centerLat, centerLon, bounds)
        : null;

      if (uaH !== null && uaH >= 2.0 && uaH <= 350) {
        if (areaM2 < 100) {
          h = Math.min(uaH, 14.0) * (0.96 + 0.08 * hash);
        } else if (areaM2 < 120) {
          h = uaH * (0.96 + 0.08 * hash);
        } else {
          h = uaH;
        }
        urbanAtlasHeightsApplied++;
      } else {
        const bLat = centerLat + cy / bounds.metersPerDegLat;
        const bLon = centerLon + cx / bounds.metersPerDegLon;
        const gh = ghslGrid ? ghslGrid.sampleAtLatLon(bLat, bLon) : null;

        if (gh !== null && gh >= 1.5 && gh <= 80) {
          if (HOUSE_BUILDING_KINDS.has(kind) || areaM2 < 140) {
            h = clampNum(gh * 1.45, 5.0, 10.5) * variance;
          } else if (areaM2 < 450) {
            h = clampNum(gh * 1.65, 7.2, 18.5) * variance;
          } else {
            h = clampNum(gh * 1.85, 10.0, 26.0) * variance;
          }
          ghslHeightsApplied++;
        } else {
          if (areaM2 < 120) {
            h = clampNum(7.0 * variance, 5.5, 9.0);
          } else if (areaM2 < 320) {
            h = clampNum(10.8 * variance, 8.5, 14.0);
          } else {
            h = clampNum(15.2 * variance, 12.0, 20.5);
          }
        }
      }
    }

    b.height = Number(h.toFixed(2));
  }
  return { urbanAtlasHeightsApplied, ghslHeightsApplied };
}

export function normalizeBearingDeg(raw) {
  let deg = Number(raw);
  if (!Number.isFinite(deg)) return 0;
  deg = ((deg + 180) % 360 + 360) % 360 - 180;
  if (Math.abs(deg) < 0.05) return 0;
  if (deg === -180) return 180;
  return Number(deg.toFixed(1));
}

function makeRotator(bearingDeg) {
  const rad = (bearingDeg * Math.PI) / 180;
  const cosT = Math.cos(rad);
  const sinT = Math.sin(rad);
  return {
    cosT,
    sinT,
    rotPt(pt) {
      return [pt[0] * cosT - pt[1] * sinT, pt[0] * sinT + pt[1] * cosT];
    },
    rotRing(ring) {
      if (!Array.isArray(ring)) return ring;
      return ring.map((pt) => [pt[0] * cosT - pt[1] * sinT, pt[0] * sinT + pt[1] * cosT]);
    },
  };
}

function rotatePolygons(list = [], rotator) {
  return list.map((p) => ({
    ...p,
    outer: rotator.rotRing(p.outer),
    ...(p.holes ? { holes: p.holes.map((h) => rotator.rotRing(h)) } : {}),
  }));
}

function rotateLines(list = [], rotator) {
  return list.map((l) => ({
    ...l,
    ...(l.points ? { points: rotator.rotRing(l.points) } : {}),
    ...(l.outer ? { outer: rotator.rotRing(l.outer) } : {}),
    ...(l.holes ? { holes: l.holes.map((h) => rotator.rotRing(h)) } : {}),
  }));
}

function rotateBuildings(list = [], rotator, bearingDeg) {
  return list.map((b) => ({
    ...b,
    outer: rotator.rotRing(b.outer),
    ...(b.holes ? { holes: b.holes.map((h) => rotator.rotRing(h)) } : {}),
    ...(Number.isFinite(b.roofDirection)
      ? { roofDirection: ((b.roofDirection - bearingDeg) % 360 + 360) % 360 }
      : {}),
  }));
}

function rotateTrees(list = [], rotator) {
  return list.map((t) => {
    const [nx, ny] = rotator.rotPt([t.x, t.y]);
    return { ...t, x: nx, y: ny };
  });
}

export function resampleRotatedGrid(
  gridObj,
  fetchSize,
  outSize,
  bearingDeg,
  { categorical = false, recomputeStats = null } = {}
) {
  if (!gridObj?.values?.length || !gridObj.gridSize || !bearingDeg) return gridObj;
  const n = gridObj.gridSize;
  const src = gridObj.values;
  const dst = new Array(n * n);
  const fetchHalf = fetchSize / 2;
  const outHalf = outSize / 2;
  const rad = (bearingDeg * Math.PI) / 180;
  const cosT = Math.cos(rad);
  const sinT = Math.sin(rad);

  for (let r = 0; r < n; r++) {
    const yp = -outHalf + (r / (n - 1)) * outSize;
    for (let c = 0; c < n; c++) {
      const xp = -outHalf + (c / (n - 1)) * outSize;
      // Frame (xp, yp) -> World (wx, wy)
      const wx = xp * cosT + yp * sinT;
      const wy = -xp * sinT + yp * cosT;
      const u = Math.min(Math.max((wx + fetchHalf) / fetchSize, 0), 1);
      const v = Math.min(Math.max((wy + fetchHalf) / fetchSize, 0), 1);
      const gx = u * (n - 1);
      const gy = v * (n - 1);

      if (categorical) {
        const ic = Math.min(n - 1, Math.max(0, Math.round(gx)));
        const ir = Math.min(n - 1, Math.max(0, Math.round(gy)));
        dst[r * n + c] = src[ir * n + ic];
      } else {
        const c0 = Math.floor(gx);
        const r0 = Math.floor(gy);
        const c1 = Math.min(c0 + 1, n - 1);
        const r1 = Math.min(r0 + 1, n - 1);
        const fx = gx - c0;
        const fy = gy - r0;
        const v00 = src[r0 * n + c0] ?? 0;
        const v10 = src[r0 * n + c1] ?? 0;
        const v01 = src[r1 * n + c0] ?? 0;
        const v11 = src[r1 * n + c1] ?? 0;
        const top = v00 * (1 - fx) + v10 * fx;
        const bot = v01 * (1 - fx) + v11 * fx;
        dst[r * n + c] = top * (1 - fy) + bot * fy;
      }
    }
  }

  const out = { ...gridObj, values: dst };
  if (recomputeStats === 'elevation') {
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < dst.length; i++) {
      const val = dst[i];
      if (Number.isFinite(val)) {
        if (val < min) min = val;
        if (val > max) max = val;
      }
    }
    if (!Number.isFinite(min)) {
      min = 0;
      max = 0;
    }
    out.min = min;
    out.max = max;
    out.reliefMeters = Math.max(0, max - min);
  } else if (recomputeStats === 'canopy') {
    let treeCells = 0;
    for (let i = 0; i < dst.length; i++) {
      if ((dst[i] || 0) >= 3.2) treeCells++;
    }
    out.treeCoverPercent = Math.round((treeCells / dst.length) * 100);
  }
  return out;
}

export async function fetchMapData({
  lat,
  lon,
  sizeMeters = 900,
  mode = 'city',
  bearingDeg = 0,
  includeConstruction = false,
}) {
  const isMountain = mode === 'mountain';
  const withConstruction = !isMountain && Boolean(includeConstruction);
  const clampedSize = isMountain
    ? Math.min(Math.max(Number(sizeMeters) || 10000, 2000), 40000)
    : Math.min(Math.max(Number(sizeMeters) || 900, 250), 3000);
  const bearing = normalizeBearingDeg(bearingDeg);
  const useMapTiler = hasMapTilerKey();
  const cacheKey = `v11:${isMountain ? 'mountain' : 'city'}:${useMapTiler ? 'mt' : 'osm'}:${lat.toFixed(4)}:${lon.toFixed(4)}:${Math.round(clampedSize)}:r${bearing}:c${withConstruction ? 1 : 0}`;
  const cached = getCache(cacheKey);
  if (cached) {
    return { ...cached, fromCache: true };
  }

  const rotator = bearing !== 0 ? makeRotator(bearing) : null;
  const inflate = rotator ? Math.abs(rotator.cosT) + Math.abs(rotator.sinT) : 1;
  const fetchSize = rotator ? Math.ceil(clampedSize * inflate) : clampedSize;
  const bounds = computeSquareBounds(lat, lon, fetchSize);

  if (isMountain) {
    const [mtVector, fabdemElev, mtElevation, landcoverRaw, placeInfo] = await Promise.all([
      useMapTiler
        ? fetchMapTilerVectorData(lat, lon, bounds, fetchSize, 'mountain').catch((e) => {
            console.warn('Mountain vector failed:', e.message);
            return null;
          })
        : Promise.resolve(null),
      fetchFabdemElevationGrid(bounds, 128).catch((e) => {
        console.warn('FABDEM mountain failed:', e.message);
        return null;
      }),
      useMapTiler
        ? fetchMapTilerElevationGrid(bounds, 144, fetchSize).catch((e) => {
            console.warn('Mountain elevation failed:', e.message);
            return null;
          })
        : Promise.resolve(null),
      fetchWorldCoverGrid(bounds, 96).catch((e) => {
        console.warn('WorldCover mountain failed:', e.message);
        return null;
      }),
      reverseGeocode(lat, lon).catch(() => null),
    ]);

    const elevationRaw = fabdemElev || mtElevation || (await fetchElevationGrid(bounds, 24));
    const waterPolygonsRaw = mtVector?.waterPolygons || [];
    const waterLinesRaw = mtVector?.waterLines || [];
    const parksRaw = mtVector?.parks || [];
    const roadsRaw = mtVector?.roads || [];

    const elevation = rotator
      ? resampleRotatedGrid(elevationRaw, fetchSize, clampedSize, bearing, { recomputeStats: 'elevation' })
      : elevationRaw;
    const landcover = rotator
      ? resampleRotatedGrid(landcoverRaw, fetchSize, clampedSize, bearing, { categorical: true })
      : landcoverRaw;
    const waterPolygons = rotator ? rotatePolygons(waterPolygonsRaw, rotator) : waterPolygonsRaw;
    const waterLines = rotator ? rotateLines(waterLinesRaw, rotator) : waterLinesRaw;
    const parks = rotator ? rotatePolygons(parksRaw, rotator) : parksRaw;
    const roads = rotator ? rotateLines(roadsRaw, rotator) : roadsRaw;
    const outBounds = computeSquareBounds(lat, lon, clampedSize);

    const result = {
      mode: 'mountain',
      source: fabdemElev ? 'fabdem-v1.2-30m' : mtElevation ? 'maptiler-mountain-dem' : 'open-meteo-dem',
      center: { lat, lon },
      sizeMeters: clampedSize,
      bearingDeg: bearing,
      bounds: {
        south: outBounds.south,
        north: outBounds.north,
        west: outBounds.west,
        east: outBounds.east,
      },
      placeInfo,
      elevation,
      landcover,
      stats: {
        source: fabdemElev
          ? 'FABDEM v1.2 Bare-Earth 30m + ESA WorldCover'
          : mtElevation
            ? 'MapTiler Terrain-RGB 144×144 + Priroda'
            : 'Open-Meteo DEM 24×24',
        elevationSource: fabdemElev?.source || (mtElevation ? 'maptiler-terrain-rgb' : 'open-meteo'),
        landcoverSource: landcover?.source || 'osm-only',
        buildings: 0,
        buildingParts: 0,
        roads: roads.length,
        footways: 0,
        pitches: 0,
        waterFeatures: waterPolygons.length + waterLines.length,
        parks: parks.length,
        trees: 0,
        elevationRangeMeters: Math.round(elevation.reliefMeters),
        elevationGrid: `${elevation.gridSize}×${elevation.gridSize}`,
      },
      buildings: [],
      waterPolygons,
      waterLines,
      parks,
      roads,
      footways: [],
      pitches: [],
      railways: [],
      trees: [],
      bridges: [],
    };

    setCache(cacheKey, result);
    return { ...result, fromCache: false };
  }

  const [mtVector, fabdemElev, osmRaw, overtureBuildings, urbanAtlasGrid, ghslGrid, canopyRaw, landcoverRaw, placeInfo] = await Promise.all([
    useMapTiler ? fetchMapTilerVectorData(lat, lon, bounds, fetchSize, 'city').catch((e) => { console.warn('MapTiler vector failed:', e.message); return null; }) : Promise.resolve(null),
    fetchFabdemElevationGrid(bounds, 64).catch((e) => { console.warn('FABDEM failed:', e.message); return null; }),
    fetchOsmData(bounds, { includeConstruction: withConstruction }).catch((e) => { console.warn('OSM fetch failed (using Overture/MapTiler fallback):', e.message); return null; }),
    fetchOvertureBuildings(lat, lon, bounds, fetchSize).catch((e) => { console.warn('Overture failed:', e.message); return []; }),
    fetchUrbanAtlasHeightGrid(bounds).catch((e) => { console.warn('Urban Atlas BBH failed:', e.message); return null; }),
    fetchGhslHeightGrid(bounds).catch((e) => { console.warn('GHSL failed:', e.message); return null; }),
    fetchCanopyGrid(bounds, 80).catch((e) => { console.warn('Canopy fetch failed:', e.message); return null; }),
    fetchWorldCoverGrid(bounds, 80).catch((e) => { console.warn('WorldCover failed:', e.message); return null; }),
    reverseGeocode(lat, lon).catch(() => null),
  ]);

  let elevationRaw = fabdemElev;
  if (!elevationRaw && useMapTiler) {
    elevationRaw = await fetchMapTilerElevationGrid(bounds, 64, fetchSize).catch((e) => {
      console.warn('MapTiler elevation failed:', e.message);
      return null;
    });
  }
  if (!elevationRaw) {
    elevationRaw = await fetchElevationGrid(bounds, 14);
  }

  const osmParsed = osmRaw ? parseOsmElements(osmRaw, lat, lon, bounds, { includeConstruction: withConstruction }) : null;

  if (!osmParsed && !mtVector && (!overtureBuildings || overtureBuildings.length === 0)) {
    throw new Error('Nije moguće preuzeti podatke mape za izabranu lokaciju.');
  }

  // Hybrid spatial merge:
  // Enrich OSM heights from Overture 2026 + fill missing footprints from Overture & MapTiler MVT!
  const { buildings: buildingsRaw, overtureAddedCount, overturePartsAdded, heightsEnriched } = mergeBuildingsHybrid(
    osmParsed?.buildings || [],
    overtureBuildings || [],
    mtVector?.mvtBuildings || [],
    fetchSize / 2,
    osmParsed?.parks || [],
    mtVector?.waterPolygons || osmParsed?.waterPolygons || []
  );

  // Give untagged buildings real measured heights: Copernicus Urban Atlas 10m (14 Serbian cities) -> GHSL 90m -> area heuristic
  const { urbanAtlasHeightsApplied, ghslHeightsApplied } = refineUntaggedBuildingHeights(
    buildingsRaw,
    urbanAtlasGrid,
    ghslGrid,
    lat,
    lon,
    bounds
  );

  const waterPolygonsRaw =
    mtVector && mtVector.waterPolygons.length > 0
      ? mtVector.waterPolygons
      : osmParsed?.waterPolygons || [];

  const waterLinesRaw =
    mtVector && (mtVector.waterLines.length > 0 || mtVector.waterPolygons.length > 0)
      ? mtVector.waterLines
      : osmParsed?.waterLines || [];

  // Combine MapTiler parks + OSM fine courtyard lawns/grass/gardens so inner residential blocks stay lush green!
  const parksRaw = [...(mtVector?.parks || []), ...(osmParsed?.parks || [])];

  const roadsRaw =
    mtVector && mtVector.roads.length > 0
      ? mtVector.roads
      : osmParsed?.roads || [];

  const buildings = rotator ? rotateBuildings(buildingsRaw, rotator, bearing) : buildingsRaw;
  const waterPolygons = rotator ? rotatePolygons(waterPolygonsRaw, rotator) : waterPolygonsRaw;
  const waterLines = rotator ? rotateLines(waterLinesRaw, rotator) : waterLinesRaw;
  const parks = rotator ? rotatePolygons(parksRaw, rotator) : parksRaw;
  const roads = rotator ? rotateLines(roadsRaw, rotator) : roadsRaw;
  const footways = rotator ? rotateLines(osmParsed?.footways || [], rotator) : osmParsed?.footways || [];
  const parkings = rotator ? rotatePolygons(osmParsed?.parkings || [], rotator) : osmParsed?.parkings || [];
  const plazas = rotator ? rotatePolygons(osmParsed?.plazas || [], rotator) : osmParsed?.plazas || [];
  const walls = rotator ? rotateLines(osmParsed?.walls || [], rotator) : osmParsed?.walls || [];
  const piers = rotator ? rotateLines(osmParsed?.piers || [], rotator) : osmParsed?.piers || [];
  const pools = rotator ? rotatePolygons(osmParsed?.pools || [], rotator) : osmParsed?.pools || [];
  const platforms = rotator ? rotateLines(osmParsed?.platforms || [], rotator) : osmParsed?.platforms || [];
  const pitches = rotator ? rotatePolygons(osmParsed?.pitches || [], rotator) : osmParsed?.pitches || [];
  const railways = rotator ? rotateLines(osmParsed?.railways || [], rotator) : osmParsed?.railways || [];
  const trees = rotator ? rotateTrees(osmParsed?.trees || [], rotator) : osmParsed?.trees || [];
  const bridges = rotator ? rotatePolygons(osmParsed?.bridges || [], rotator) : osmParsed?.bridges || [];
  const elevation = rotator
    ? resampleRotatedGrid(elevationRaw, fetchSize, clampedSize, bearing, { recomputeStats: 'elevation' })
    : elevationRaw;
  const canopy = rotator
    ? resampleRotatedGrid(canopyRaw, fetchSize, clampedSize, bearing, { recomputeStats: 'canopy' })
    : canopyRaw;
  const landcover = rotator
    ? resampleRotatedGrid(landcoverRaw, fetchSize, clampedSize, bearing, { categorical: true })
    : landcoverRaw;
  const outBounds = computeSquareBounds(lat, lon, clampedSize);

  const sourceParts = [
    mtVector ? 'MapTiler v3' : null,
    'OSM 3D',
    overtureBuildings?.length ? 'Overture' : null,
    urbanAtlasGrid ? 'Copernicus 10m' : null,
    ghslGrid ? 'GHSL' : null,
    fabdemElev ? 'FABDEM' : null,
    canopy ? 'Meta 1m' : null,
    landcover ? 'WorldCover' : null,
  ].filter(Boolean);

  const result = {
    mode: 'city',
    source: mtVector ? 'maptiler+osm+overture' : 'osm+overture',
    center: { lat, lon },
    sizeMeters: clampedSize,
    bearingDeg: bearing,
    bounds: {
      south: outBounds.south,
      north: outBounds.north,
      west: outBounds.west,
      east: outBounds.east,
    },
    placeInfo,
    elevation,
    canopy,
    landcover,
    stats: {
      source: sourceParts.join(' + '),
      elevationSource: elevation.source || (useMapTiler ? 'maptiler-terrain-rgb' : 'open-meteo'),
      buildings: buildings.length,
      overtureBuildingsAdded: overtureAddedCount,
      overturePartsAdded,
      overtureHeightsEnriched: heightsEnriched,
      urbanAtlasHeightsApplied,
      ghslHeightsApplied,
      buildingParts: buildings.filter((b) => b.isPart).length,
      constructionBuildings: buildings.filter((b) => b.isConstruction).length,
      includeConstruction: withConstruction,
      roads: roads.length,
      footways: footways.length,
      pitches: pitches.length,
      waterFeatures: waterPolygons.length + waterLines.length,
      parks: parks.length,
      parkings: parkings.length,
      plazas: plazas.length,
      walls: walls.length,
      piers: piers.length,
      pools: pools.length,
      platforms: platforms.length,
      trees: trees.length,
      treeCoverPercent: canopy?.treeCoverPercent ?? null,
      canopySource: canopy?.source || 'osm-fallback',
      landcoverSource: landcover?.source || 'osm-only',
      elevationRangeMeters: Math.round(elevation.reliefMeters),
      elevationGrid: `${elevation.gridSize}×${elevation.gridSize}`,
    },
    buildings,
    waterPolygons,
    waterLines,
    parks,
    parkings,
    plazas,
    walls,
    piers,
    pools,
    platforms,
    roads,
    footways,
    pitches,
    railways,
    trees,
    bridges,
  };

  setCache(cacheKey, result);
  return { ...result, fromCache: false };
}
