import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Camera, Check, Lock, Play, RotateCcw, Search, ShoppingBag, X } from 'lucide-react';
import MapSelector from '../components/MapSelector.jsx';
import {
  CURATED_LOCATIONS,
  FREE_SHIPPING_THRESHOLD_RSD,
  SHOP_FRAMES,
  SHOP_SIZES,
  calculateOrderPrice,
  computeOptimalSettings,
  formatRsd,
  getFrameById,
} from '../engine/shopConfig.js';
import { buildCityModel } from '../engine/modelBuilder.js';
import { findLandmarksInBounds } from '../engine/landmarks.js';
import { loadLandmarkGeometries } from '../engine/stlLandmarkLoader.js';
import { StudioViewport } from '../engine/studioRenderer.js';
import { parseCoordinatesInput } from '../engine/coordParser.js';
import { cyrillicToLatin } from '../engine/transliterate.js';

export const UNLOCK_360_STORAGE_KEY = 'maketa_360_unlocked_v1';

export default function ConfiguratorPage({ initialLocation, onAddToCart }) {
  const startLoc = initialLocation || CURATED_LOCATIONS[0];

  const [center, setCenter] = useState({ lat: startLoc.lat, lon: startLoc.lon });
  const [sizeMeters, setSizeMeters] = useState(startLoc.sizeMeters || 800);
  const [bearingDeg, setBearingDeg] = useState(0);
  const [locationTitle, setLocationTitle] = useState(() => cyrillicToLatin(startLoc.title || 'BEOGRAD'));
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);

  // Standardized production setup: 0.4 mm Matte White PLA, Blue River Paper, selectable wooden frame
  const [printSizeMm, setPrintSizeMm] = useState(240);
  const renderStyle = 'monochrome';
  const filamentId = 'matteWhite';
  const detailTier = 'standard';
  const [frameId, setFrameId] = useState('black');
  const ledEnabled = false;
  const includePlaque = false;

  // Preview state (5 curated static angles + 360° build animation, NO free 3D orbit viewer for buyers)
  const [generating, setGenerating] = useState(false);
  const [pipelineStage, setPipelineStage] = useState(0);
  const [progressText, setProgressText] = useState('');
  const [previewShots, setPreviewShots] = useState(null);
  const [activeShotIdx, setActiveShotIdx] = useState(0);
  const [viewMode, setViewMode] = useState('photos'); // 'photos' | 'orbit3d' | 'animation'
  const [animState, setAnimState] = useState({ playing: false, completed: false, stageLabel: '', progress: 0 });
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [previewSpec, setPreviewSpec] = useState(null);
  const [dedication, setDedication] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [addedToast, setAddedToast] = useState(false);

  // Email lead magnet gate for 360° 3D orbit viewer and build animation
  const [unlocked360, setUnlocked360] = useState(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem(UNLOCK_360_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [gateEmail, setGateEmail] = useState('');
  const [gateWebsite, setGateWebsite] = useState('');
  const [gateSubmitting, setGateSubmitting] = useState(false);
  const [gateError, setGateError] = useState('');

  const offscreenHostRef = useRef(null);
  const lastMapDataRef = useRef(null);
  const animHostRef = useRef(null);
  const animStudioRef = useRef(null);
  const orbitHostRef = useRef(null);
  const orbitStudioRef = useRef(null);
  const previewSectionRef = useRef(null);

  useEffect(() => {
    const syncUnlock = () => {
      try {
        if (localStorage.getItem(UNLOCK_360_STORAGE_KEY) === '1') {
          setUnlocked360(true);
        }
      } catch {
        // Ignore storage access errors
      }
    };
    const onStorage = (e) => {
      if (!e.key || e.key === UNLOCK_360_STORAGE_KEY) syncUnlock();
    };
    window.addEventListener('maketa-360-unlocked', syncUnlock);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('maketa-360-unlocked', syncUnlock);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!lightboxUrl) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxUrl(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxUrl]);

  const buildStandardModel = useCallback(
    (mapData, tuned) =>
      buildCityModel(mapData, {
        printSizeMm: 200, // Keep camera proportions crisp inside studio viewport; final output scales to selected format
        renderStyle,
        filamentId,
        riverPaperId: 'skyBlue',
        frameId,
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
        visualOnly: true,
      }),
    [frameId]
  );

  const startAnimOnStudio = useCallback((studio) => {
    if (!studio) return;
    setAnimState({ playing: true, completed: false, stageLabel: 'Priprema gradnje...', progress: 0 });
    studio.startAssemblyAnimation({
      onUpdate: (st) => {
        setAnimState({
          playing: true,
          completed: false,
          stageLabel: st.stageLabel || '',
          progress: st.progress || 0,
        });
      },
      onComplete: () => {
        if (animStudioRef.current?.controls) {
          animStudioRef.current.controls.enabled = false;
        }
        setAnimState((prev) => ({
          ...prev,
          playing: false,
          completed: true,
          stageLabel: 'Završni pregled',
          progress: 1,
        }));
      },
    });
  }, []);

  useEffect(() => {
    if (viewMode !== 'animation' || !unlocked360 || !previewShots || !animHostRef.current || !lastMapDataRef.current) {
      if (animStudioRef.current) {
        animStudioRef.current.dispose();
        animStudioRef.current = null;
      }
      return;
    }

    const { mapData, tuned } = lastMapDataRef.current;
    const built = buildStandardModel(mapData, tuned);
    const animStudio = new StudioViewport(animHostRef.current, { staticOnly: false });
    animStudioRef.current = animStudio;
    animStudio.setModel(built.visualGroup, built.metrics.outerWidthMm, built.metrics.outerDepthMm);
    animStudio.applyStudioEnvironment({
      filamentId: 'matteWhite',
      eveningMood: false,
      ledEnabled: false,
    });
    animStudio.applySceneStyle('cleanDesk');
    animStudio.applyStaging('tabletop', false);
    if (animStudio.lifestyleProps) animStudio.lifestyleProps.visible = false;
    if (animStudio.controls) animStudio.controls.enabled = false;

    startAnimOnStudio(animStudio);

    return () => {
      if (animStudioRef.current) {
        animStudioRef.current.dispose();
        animStudioRef.current = null;
      }
    };
  }, [viewMode, unlocked360, previewShots, buildStandardModel, startAnimOnStudio]);

  useEffect(() => {
    if (viewMode !== 'orbit3d' || !unlocked360 || !previewShots || !orbitHostRef.current || !lastMapDataRef.current) {
      if (orbitStudioRef.current) {
        orbitStudioRef.current.dispose();
        orbitStudioRef.current = null;
      }
      return;
    }

    const { mapData, tuned } = lastMapDataRef.current;
    const built = buildStandardModel(mapData, tuned);
    const orbitStudio = new StudioViewport(orbitHostRef.current, { staticOnly: false });
    orbitStudioRef.current = orbitStudio;
    orbitStudio.setModel(built.visualGroup, built.metrics.outerWidthMm, built.metrics.outerDepthMm);
    orbitStudio.applyStudioEnvironment({
      filamentId: 'matteWhite',
      eveningMood: false,
      ledEnabled: false,
    });
    orbitStudio.applySceneStyle('cleanDesk');
    orbitStudio.applyStaging('tabletop', true);
    if (orbitStudio.lifestyleProps) orbitStudio.lifestyleProps.visible = false;
    if (orbitStudio.controls) {
      orbitStudio.controls.enabled = true;
      orbitStudio.controls.minDistance = 120;
      orbitStudio.controls.maxDistance = 560;
      orbitStudio.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    }

    return () => {
      if (orbitStudioRef.current) {
        orbitStudioRef.current.dispose();
        orbitStudioRef.current = null;
      }
    };
  }, [viewMode, unlocked360, previewShots, buildStandardModel]);

  async function handleUnlock360Submit(e) {
    e.preventDefault();
    const email = gateEmail.trim();
    if (!email) {
      setGateError('Unesi ispravnu mejl adresu.');
      return;
    }
    setGateError('');
    setGateSubmitting(true);
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          source: '360-pregled',
          website: gateWebsite,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGateError(data.error || 'Došlo je do greške. Pokušaj ponovo.');
        return;
      }
      try {
        localStorage.setItem(UNLOCK_360_STORAGE_KEY, '1');
      } catch {
        // Ignore storage access errors
      }
      setUnlocked360(true);
      window.dispatchEvent(new Event('maketa-360-unlocked'));
    } catch {
      setGateError('Došlo je do greške pri slanju. Proveri konekciju i pokušaj ponovo.');
    } finally {
      setGateSubmitting(false);
    }
  }

  function handleResetOrbitView() {
    orbitStudioRef.current?.applyStaging('tabletop', true);
  }

  function handleReplayAnimation() {
    if (animStudioRef.current) {
      startAnimOnStudio(animStudioRef.current);
    }
  }

  useEffect(() => {
    if (!initialLocation) return;
    setCenter({ lat: initialLocation.lat, lon: initialLocation.lon });
    setSizeMeters(initialLocation.sizeMeters || 800);
    setBearingDeg(0);
    setLocationTitle(cyrillicToLatin(initialLocation.title));
    setPreviewShots(null);
  }, [initialLocation]);

  // Mark preview stale if customer changes core location or size after generating
  const configSignature = JSON.stringify({
    lat: center.lat.toFixed(5),
    lon: center.lon.toFixed(5),
    sizeMeters,
    bearingDeg,
    printSizeMm,
    frameId,
  });

  useEffect(() => {
    const q = searchQuery.trim();
    const parsed = parseCoordinatesInput(q);
    if (parsed) {
      setSearchResults([
        {
          id: 'coord-direct',
          name: `Koordinate: ${parsed.lat.toFixed(5)}, ${parsed.lon.toFixed(5)}`,
          displayName: 'Idi direktno na unete koordinate',
          lat: parsed.lat,
          lon: parsed.lon,
        },
      ]);
      return;
    }
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        const normalized = (data.results || []).map((item) => ({
          ...item,
          name: cyrillicToLatin(item.name),
          displayName: cyrillicToLatin(item.displayName),
          country: cyrillicToLatin(item.country),
        }));
        setSearchResults(normalized);
      } catch {
        setSearchResults([]);
      }
    }, 320);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const price = useMemo(() => calculateOrderPrice({ printSizeMm, frameId }), [printSizeMm, frameId]);
  const selectedFrame = useMemo(() => getFrameById(frameId), [frameId]);

  async function handleGenerateThreePreviews() {
    setError('');
    setGenerating(true);
    setPipelineStage(1);
    setAddedToast(false);
    setViewMode('photos');
    if (animStudioRef.current) {
      animStudioRef.current.dispose();
      animStudioRef.current = null;
    }
    let studio = null;
    const yieldUi = (ms = 80) => new Promise((r) => setTimeout(r, ms));
    try {
      setProgressText('1/5 · Preuzimanje mape i reljefa terena...');
      const res = await fetch('/api/map-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: center.lat,
          lon: center.lon,
          sizeMeters,
          bearingDeg,
          mode: 'city',
        }),
      });
      const mapData = await res.json();
      if (!res.ok) throw new Error(mapData.error || 'Lokacija nije mogla biti učitana.');

      if (mapData.placeInfo) {
        mapData.placeInfo = {
          ...mapData.placeInfo,
          title: cyrillicToLatin(mapData.placeInfo.title),
          subtitle: cyrillicToLatin(mapData.placeInfo.subtitle),
          displayName: cyrillicToLatin(mapData.placeInfo.displayName),
        };
      }

      const tuned = computeOptimalSettings(mapData, { sizeMeters, printSizeMm });
      lastMapDataRef.current = { mapData, tuned };

      setPipelineStage(2);
      setProgressText('2/5 · Oblikovanje zgrada, ulica i reka...');
      const lms = findLandmarksInBounds(
        mapData.center.lat,
        mapData.center.lon,
        sizeMeters,
        mapData.bearingDeg || 0
      );
      if (lms.some((l) => l.stlUrl)) {
        await loadLandmarkGeometries(lms);
      }
      await yieldUi(110);

      const built = buildStandardModel(mapData, tuned);

      setPipelineStage(3);
      setProgressText('3/5 · Priprema kompozicije u ramu...');
      await yieldUi(130);

      setPipelineStage(4);
      setProgressText('4/5 · Renderovanje 5 studijskih uglova (1/5)...');
      studio = new StudioViewport(offscreenHostRef.current, { staticOnly: true });
      studio.setModel(built.visualGroup, built.metrics.outerWidthMm, built.metrics.outerDepthMm);
      studio.applyStudioEnvironment({
        filamentId: 'matteWhite',
        eveningMood: false,
        ledEnabled: false,
      });

      await yieldUi(90);
      const isNarrowMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
      const shots = await studio.capturePreviewSet({
        caption: cyrillicToLatin(locationTitle),
        subtitle: `${center.lat.toFixed(4)}° N · ${center.lon.toFixed(4)}° E · ${tuned.scaleText}`,
        ledEnabled: false,
        width: isNarrowMobile ? 960 : 1440,
        height: isNarrowMobile ? 720 : 1080,
        supersample: isNarrowMobile ? 1.0 : 1.5,
        useRayTracing: true,
        rtSamples: isNarrowMobile ? 10 : 18,
        onProgress: (step, total, label) => {
          setProgressText(`4/5 · Renderovanje (${step}/${total}): ${label}`);
        },
      });

      setPipelineStage(5);
      setProgressText('5/5 · Priprema pregleda i animacije gradnje...');
      await yieldUi(90);

      setPreviewShots({ shots, signature: configSignature });
      setActiveShotIdx(0);
      setViewMode('photos');
      setPreviewSpec({
        buildings: built.metrics.renderedBuildings,
        scaleText: tuned.scaleText,
      });
      setTimeout(() => {
        previewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch (err) {
      setError(err.message || 'Greška pri generisanju pregleda.');
    } finally {
      if (studio) studio.dispose();
      setGenerating(false);
      setPipelineStage(0);
      setProgressText('');
    }
  }

  function handleAddCurrentToCart() {
    if (!previewShots?.shots?.length) return;
    onAddToCart({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      locationTitle: cyrillicToLatin(locationTitle),
      lat: center.lat,
      lon: center.lon,
      sizeMeters,
      bearingDeg,
      printSizeMm,
      renderStyle,
      filamentId,
      detailTier,
      frameId,
      frameName: selectedFrame.name,
      ledEnabled,
      includePlaque,
      highlightBuilding: null,
      dedication: dedication.trim(),
      note: note.trim(),
      priceRsd: price.subtotalRsd,
      thumbnailUrl: previewShots.shots[0].dataUrl,
    });
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 3500);
  }

  function handleQuickAddToCart() {
    const matched = CURATED_LOCATIONS.find(
      (loc) => Math.abs(loc.lat - center.lat) < 0.004 && Math.abs(loc.lon - center.lon) < 0.004
    );
    const thumb = previewShots?.shots?.[0]?.dataUrl || matched?.renderImage || '/renders/hero-pariz.jpg';
    onAddToCart({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      locationTitle: cyrillicToLatin(locationTitle),
      lat: center.lat,
      lon: center.lon,
      sizeMeters,
      bearingDeg,
      printSizeMm,
      renderStyle,
      filamentId,
      detailTier,
      frameId,
      frameName: selectedFrame.name,
      ledEnabled,
      includePlaque,
      highlightBuilding: null,
      dedication: dedication.trim(),
      note: note.trim(),
      priceRsd: price.subtotalRsd,
      thumbnailUrl: thumb,
    });
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 3500);
  }

  const isStale = previewShots && previewShots.signature !== configSignature;

  return (
    <div className="shop-container">
      <div className="conf-header">
        <div className="shop-kicker">BESPLATAN 3D PREGLED · 0 RSD UNAPRED · GARANCIJA TAČNOSTI MAPE I BEZBEDNE DOSTAVE</div>
        <h1 className="serif conf-h1">
          Napravi 3D pregled svoje ulice za 30 sekundi
        </h1>
      </div>

      <div className="conf-layout">
        {/* LEFT COLUMN: Map + Search + 5 Static Preview Renders */}
        <div>
          <div className="conf-map-card">
            <div className="conf-search-wrap">
              <div className="conf-search-box">
                <Search size={15} color="#8a8378" style={{ flexShrink: 0 }} />
                <input
                  className="conf-search-input"
                  spellCheck={false}
                  placeholder="Grad, ulica ili adresa..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="conf-search-clear"
                    aria-label="Obriši pretragu"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                    }}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              {searchResults.length > 0 && (
                <div className="conf-search-dropdown">
                  {searchResults.map((r, i) => (
                    <button
                      key={i}
                      type="button"
                      className="conf-search-result"
                      onClick={() => {
                        setCenter({ lat: r.lat, lon: r.lon });
                        setBearingDeg(0);
                        const latinName = cyrillicToLatin(r.name);
                        setLocationTitle(latinName.toUpperCase());
                        setSearchQuery(latinName);
                        setSearchResults([]);
                      }}
                    >
                      <strong>{r.name}</strong>{' '}
                      <span style={{ color: 'var(--shop-muted)' }}>{r.displayName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="swatch-row conf-city-chips">
              {CURATED_LOCATIONS.map((loc) => {
                const chipLabel =
                  loc.id === 'beograd-kalemegdan'
                    ? 'Kalemegdan'
                    : loc.id === 'beograd-hram'
                      ? 'Hram Sv. Save'
                      : loc.city;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    className={`swatch-chip ${locationTitle === loc.title ? 'active' : ''}`}
                    onClick={() => {
                      setCenter({ lat: loc.lat, lon: loc.lon });
                      setSizeMeters(loc.sizeMeters);
                      setBearingDeg(0);
                      setLocationTitle(cyrillicToLatin(loc.title));
                    }}
                  >
                    {chipLabel}
                  </button>
                );
              })}
            </div>

            <div className="conf-map-frame">
              <MapSelector
                center={center}
                sizeMeters={sizeMeters}
                bearingDeg={bearingDeg}
                onSelectCenter={setCenter}
              />
            </div>

            <div className="conf-range-row">
              <span className="mono" style={{ fontSize: 12, color: 'var(--shop-ink-soft)' }}>
                Obuhvat na mapi: <strong>{sizeMeters} × {sizeMeters} m</strong>
              </span>
              <input
                type="range"
                className="conf-range-input"
                min="450"
                max="2200"
                step="50"
                value={sizeMeters}
                onChange={(e) => setSizeMeters(Number(e.target.value))}
              />
            </div>

            <div className="conf-rotate-block">
              <div className="conf-rotate-head">
                <span className="mono" style={{ fontSize: 12, color: 'var(--shop-ink-soft)' }}>
                  Rotacija okvira:{' '}
                  <strong>{bearingDeg > 0 ? `+${bearingDeg}°` : `${bearingDeg}°`}</strong>
                </span>
                <div className="conf-rotate-btns">
                  <button
                    type="button"
                    className="conf-rotate-btn mono"
                    onClick={() =>
                      setBearingDeg((d) => {
                        const n = d - 15;
                        return n < -180 ? n + 360 : n;
                      })
                    }
                  >
                    −15°
                  </button>
                  <button
                    type="button"
                    className={`conf-rotate-btn mono ${bearingDeg === 0 ? 'active' : ''}`}
                    onClick={() => setBearingDeg(0)}
                  >
                    0°
                  </button>
                  <button
                    type="button"
                    className="conf-rotate-btn mono"
                    onClick={() =>
                      setBearingDeg((d) => {
                        const n = d + 15;
                        return n > 180 ? n - 360 : n;
                      })
                    }
                  >
                    +15°
                  </button>
                </div>
              </div>
              <input
                type="range"
                className="conf-range-input"
                style={{ maxWidth: 'none', width: '100%' }}
                min="-180"
                max="180"
                step="1"
                value={bearingDeg}
                onChange={(e) => setBearingDeg(Number(e.target.value))}
                aria-label="Rotacija okvira mape"
              />
              <div className="conf-rotate-hint">
                Narandžasta linija označava gornju ivicu rama.
              </div>
            </div>
          </div>

          {/* 5-Shot Static Render Preview & 360° Assembly Animation */}
          {previewShots && (
            <div ref={previewSectionRef} className="preview-studio-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)' }}>
                    {viewMode === 'animation'
                      ? 'ANIMACIJA GRADNJE · 360° PREGLED'
                      : viewMode === 'orbit3d'
                        ? 'INTERAKTIVNI 3D PREGLED · OKREĆI SA SVIH STRANA'
                        : `STUDIJSKI PREGLED · ${previewShots.shots[activeShotIdx]?.label?.toUpperCase()}`}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--shop-ink-soft)', marginTop: 2 }}>
                    Razmera {previewSpec?.scaleText} · {previewSpec?.buildings} objekata · {printSizeMm / 10} ×{' '}
                    {printSizeMm / 10} cm
                  </div>
                </div>
                {isStale && (
                  <button className="sbtn sbtn-outline sbtn-sm" onClick={handleGenerateThreePreviews}>
                    Osveži preglede
                  </button>
                )}
              </div>

              <div className="preview-mode-bar">
                <button
                  type="button"
                  className={`preview-mode-btn ${viewMode === 'photos' ? 'active' : ''}`}
                  onClick={() => setViewMode('photos')}
                >
                  <Camera size={14} />
                  <span>5 uglova</span>
                </button>
                <button
                  type="button"
                  className={`preview-mode-btn ${viewMode === 'orbit3d' ? 'active' : ''}`}
                  onClick={() => setViewMode('orbit3d')}
                >
                  <Box size={14} />
                  <span>360° pregled</span>
                  {!unlocked360 && <Lock size={12} />}
                </button>
                <button
                  type="button"
                  className={`preview-mode-btn ${viewMode === 'animation' ? 'active' : ''}`}
                  onClick={() => setViewMode('animation')}
                >
                  <Play size={14} />
                  <span>360° animacija</span>
                  {!unlocked360 && <Lock size={12} />}
                </button>
              </div>

              {viewMode === 'photos' ? (
                <>
                  <img
                    src={previewShots.shots[activeShotIdx]?.dataUrl}
                    alt={previewShots.shots[activeShotIdx]?.label}
                    className="preview-main-img"
                    onClick={() => setLightboxUrl(previewShots.shots[activeShotIdx]?.dataUrl)}
                  />

                  <div className="preview-thumbs">
                    {previewShots.shots.map((sh, i) => (
                      <button
                        key={sh.id}
                        className={`preview-thumb ${activeShotIdx === i ? 'active' : ''}`}
                        onClick={() => setActiveShotIdx(i)}
                      >
                        <img src={sh.dataUrl} alt={sh.label} />
                        <div className="preview-thumb-cap">
                          0{i + 1}. {sh.label}
                        </div>
                      </button>
                    ))}
                  </div>

                  {!unlocked360 && (
                    <div className="preview-unlock-banner">
                      <p className="preview-unlock-banner-text">
                        Želiš da okreneš maketu za 360° sa svih strana i vidiš animaciju gradnje? Otključaj besplatno uz mejl.
                      </p>
                      <button
                        type="button"
                        className="sbtn sbtn-primary sbtn-sm"
                        onClick={() => setViewMode('orbit3d')}
                      >
                        <Lock size={13} />
                        Otključaj 360° pregled
                      </button>
                    </div>
                  )}
                </>
              ) : !unlocked360 ? (
                <div className="preview-unlock-stage">
                  {previewShots.shots[0]?.dataUrl && (
                    <img
                      src={previewShots.shots[0].dataUrl}
                      alt=""
                      aria-hidden="true"
                      className="preview-unlock-bg"
                    />
                  )}
                  <div className="preview-unlock-card">
                    <div className="preview-unlock-kicker mono">
                      BESPLATAN 360° PRIKAZ UŽIVO
                    </div>
                    <h3 className="preview-unlock-title serif">
                      Okreni maketu svoje ulice sa svih strana
                    </h3>
                    <p className="preview-unlock-desc">
                      Upiši mejl adresu i odmah otključaj interaktivni 360° 3D model (rotacija i zumiranje prstom ili mišem) i animaciju gradnje sloj po sloj.
                    </p>
                    <form className="preview-unlock-form" onSubmit={handleUnlock360Submit}>
                      <input
                        type="text"
                        name="website"
                        className="newsletter-hp"
                        tabIndex={-1}
                        autoComplete="off"
                        aria-hidden="true"
                        value={gateWebsite}
                        onChange={(e) => setGateWebsite(e.target.value)}
                      />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        autoCapitalize="none"
                        placeholder="Unesi svoj mejl..."
                        className="shop-input"
                        value={gateEmail}
                        onChange={(e) => setGateEmail(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="sbtn sbtn-primary"
                        disabled={gateSubmitting}
                      >
                        {gateSubmitting ? 'Otključavam...' : 'Otključaj 360° pregled odmah'}
                      </button>
                      {gateError && (
                        <div className="newsletter-status error" role="alert">
                          {gateError}
                        </div>
                      )}
                      <div className="preview-unlock-note">
                        Otključavaš prikaz za sve lokacije. Bez spama.
                      </div>
                    </form>
                  </div>
                </div>
              ) : viewMode === 'orbit3d' ? (
                <div className="preview-orbit-stage">
                  <div ref={orbitHostRef} className="preview-orbit-canvas" />
                  <div className="preview-orbit-hud">
                    <span>Pomeraj prstom ili mišem za 360° pregled</span>
                    <button type="button" className="preview-anim-replay" onClick={handleResetOrbitView}>
                      <RotateCcw size={12} />
                      Resetuj pogled
                    </button>
                  </div>
                </div>
              ) : (
                <div className="preview-anim-stage">
                  <div ref={animHostRef} className="preview-anim-canvas" />
                  <div className="preview-anim-hud">
                    <div className="preview-anim-hud-row">
                      <span>{animState.stageLabel || 'Animacija gradnje'}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                        <span>{Math.round((animState.progress || 0) * 100)}%</span>
                        {animState.completed && (
                          <button type="button" className="preview-anim-replay" onClick={handleReplayAnimation}>
                            <RotateCcw size={12} />
                            Pusti ponovo
                          </button>
                        )}
                      </span>
                    </div>
                    <div className="preview-anim-bar">
                      <div
                        className="preview-anim-bar-fill"
                        style={{ width: `${Math.round((animState.progress || 0) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div style={{ marginTop: 18 }}>
                <label className="conf-label" htmlFor="craft-note">
                  <span>Napomena za naš tim pre izrade (opciono)</span>
                </label>
                <textarea
                  id="craft-note"
                  rows={2}
                  className="shop-input"
                  placeholder="Želiš nešto drugačije na renderu? Npr. pomeri kadar levo, naglasi most ili proveri određenu zgradu."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 16, flexWrap: 'wrap' }}>
                <button className="sbtn sbtn-terracotta" style={{ flex: 1 }} onClick={handleAddCurrentToCart}>
                  <ShoppingBag size={16} />
                  Dodaj u korpu · {formatRsd(price.subtotalRsd)}
                </button>
                {addedToast && (
                  <span className="mono" style={{ fontSize: 12, color: '#246642', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Check size={14} /> Dodato u korpu
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Simple Size Selector & Standardized Setup Summary */}
        <div className="conf-panel">
          <div className="conf-group">
            <div className="conf-label">
              <span>01 · Izaberi veličinu modela</span>
              <span>{price.size.leadDays}</span>
            </div>
            <div className="option-grid-2">
              {SHOP_SIZES.map((s) => (
                <button
                  key={s.mm}
                  className={`option-tile ${printSizeMm === s.mm ? 'active' : ''}`}
                  onClick={() => setPrintSizeMm(s.mm)}
                >
                  <div className="option-tile-head">
                    <span>
                      {s.code} · {s.label}
                    </span>
                    <span className="mono">{formatRsd(s.baseRsd)}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--shop-muted)', marginTop: 3 }}>{s.tileNote}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="conf-group">
            <div className="conf-label">
              <span>02 · Izaberi drveni ram</span>
              <span>Ručna izrada</span>
            </div>
            <div className="frame-grid-3">
              {SHOP_FRAMES.map((fr) => (
                <button
                  key={fr.id}
                  type="button"
                  className={`frame-tile ${frameId === fr.id ? 'active' : ''}`}
                  aria-pressed={frameId === fr.id}
                  onClick={() => setFrameId(fr.id)}
                >
                  <div className="frame-tile-top">
                    <span className="frame-swatch" style={{ background: fr.swatch }} />
                    <span className="mono frame-tile-price">{fr.note}</span>
                  </div>
                  <div className="frame-tile-name">{fr.name}</div>
                </button>
              ))}
            </div>
            {printSizeMm === 240 && frameId === 'black' && (
              <div className="frame-nudge">
                Dodaj <strong>Prirodni hrast (+1.600 RSD)</strong> ili <strong>Tamni orah (+1.900 RSD)</strong> da
                pređeš {formatRsd(FREE_SHIPPING_THRESHOLD_RSD)} i dobiješ <strong>besplatnu dostavu</strong>.
              </div>
            )}
            {price.subtotalRsd >= FREE_SHIPPING_THRESHOLD_RSD && (
              <div className="frame-nudge unlocked">
                ✓ Prelaziš {formatRsd(FREE_SHIPPING_THRESHOLD_RSD)} · <strong>Besplatna dostava širom Srbije</strong> je uključena.
              </div>
            )}
          </div>

          <div className="conf-group">
            <div className="conf-label">
              <span>03 · Uključeno u svaku maketu</span>
              <span>Standard</span>
            </div>
            <ul
              style={{
                margin: 0,
                padding: '12px 14px',
                listStyle: 'none',
                border: '1px solid var(--shop-line)',
                background: '#faf8f4',
                fontSize: 13,
                lineHeight: 1.75,
                color: 'var(--shop-ink-soft)',
              }}
            >
              <li>• Mat bela 0.4 mm PLA maketa + {selectedFrame.name} + plava papirna reka</li>
              <li>• <strong>GRATIS</strong> kartica sa koordinatama i posvetom</li>
              <li>• <strong>GRATIS</strong> 360° video gradnje na Viber/WhatsApp</li>
              <li>• <strong>0 RSD unapred</strong> · Garancija tačnosti mape i bezbedne dostave</li>
            </ul>

            <div style={{ marginTop: 14 }}>
              <label className="mono" style={{ display: 'block', fontSize: 11, color: 'var(--shop-muted)', marginBottom: 6 }}>
                POSVETA ZA GRATIS KARTICU (OPCIONO)
              </label>
              <input
                type="text"
                className="shop-input"
                maxLength={120}
                placeholder="npr. Za Anu, mesto gde je sve počelo"
                value={dedication}
                onChange={(e) => setDedication(e.target.value)}
              />
            </div>
          </div>

          <div style={{ paddingTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
              <span style={{ fontSize: 14, color: 'var(--shop-ink-soft)' }}>Ukupna cena</span>
              <span className="mono" style={{ fontSize: 22, fontWeight: 600 }}>
                {formatRsd(price.subtotalRsd)}
              </span>
            </div>

            <button
              className="sbtn sbtn-primary"
              style={{ width: '100%' }}
              disabled={generating}
              onClick={handleGenerateThreePreviews}
            >
              <Camera size={16} />
              {generating ? progressText || 'Generišem 5 pregleda i animaciju...' : 'Prikaži besplatan 3D pregled'}
            </button>

            <button
              type="button"
              className="sbtn sbtn-outline sbtn-sm"
              style={{ width: '100%', marginTop: 8, minHeight: 42 }}
              disabled={generating}
              onClick={handleQuickAddToCart}
            >
              <ShoppingBag size={14} />
              Već znaš lokaciju? Dodaj odmah u korpu
            </button>

            {generating && (
              <div
                style={{
                  marginTop: 12,
                  padding: '12px 14px',
                  border: '1px solid var(--shop-line)',
                  background: '#faf8f4',
                  fontSize: 12,
                }}
              >
                {[
                  { id: 1, label: 'Preuzimanje mape i reljefa terena' },
                  { id: 2, label: 'Oblikovanje zgrada, ulica i reka' },
                  { id: 3, label: 'Priprema 3D kompozicije u ramu' },
                  { id: 4, label: 'Renderovanje 5 studijskih uglova (1 do 5)' },
                  { id: 5, label: 'Priprema pregleda i animacije gradnje' },
                ].map((st) => {
                  const isDone = pipelineStage > st.id;
                  const isActive = pipelineStage === st.id;
                  return (
                    <div
                      key={st.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '3px 0',
                        color: isActive
                          ? 'var(--shop-terracotta)'
                          : isDone
                            ? 'var(--shop-ink)'
                            : 'var(--shop-muted)',
                        fontWeight: isActive ? 600 : 400,
                      }}
                    >
                      <span className="mono" style={{ width: 14, display: 'inline-block', textAlign: 'center' }}>
                        {isDone ? '✓' : isActive ? '▸' : '·'}
                      </span>
                      <span>{st.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {error && (
              <div style={{ marginTop: 10, padding: 10, background: '#f9e3e1', color: '#9c2c23', fontSize: 12.5 }}>
                {error}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sticky mobile bottom summary & CTA bar (visible <= 1024px) */}
      <div className="conf-mobile-bar">
        <div className="conf-mobile-bar-meta">
          <span className="mono conf-mobile-bar-size">{printSizeMm / 10} × {printSizeMm / 10} cm</span>
          <span className="mono conf-mobile-bar-price">{formatRsd(price.subtotalRsd)}</span>
        </div>
        {previewShots && !isStale ? (
          <button
            type="button"
            className="sbtn sbtn-terracotta conf-mobile-bar-cta"
            onClick={handleAddCurrentToCart}
          >
            <ShoppingBag size={15} />
            {addedToast ? 'Dodato ✓' : 'Dodaj u korpu'}
          </button>
        ) : (
          <button
            type="button"
            className="sbtn sbtn-primary conf-mobile-bar-cta"
            disabled={generating}
            onClick={handleGenerateThreePreviews}
          >
            <Camera size={15} />
            {generating ? 'Renderujem...' : isStale ? 'Osveži preglede' : 'Besplatan 3D pregled'}
          </button>
        )}
      </div>

      {/* Offscreen WebGL renderer host for generating static studio shots cleanly */}
      <div ref={offscreenHostRef} className="offscreen-render-host" />

      {/* Fullscreen Lightbox for Static Studio Photos */}
      {lightboxUrl && (
        <div
          className="drawer-backdrop conf-lightbox-backdrop"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="conf-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="sbtn sbtn-primary sbtn-sm conf-lightbox-close"
              aria-label="Zatvori pregled"
              onClick={() => setLightboxUrl(null)}
            >
              <X size={16} /> Zatvori
            </button>
            <img src={lightboxUrl} alt="Studio pregled" className="conf-lightbox-img" />
          </div>
        </div>
      )}
    </div>
  );
}
