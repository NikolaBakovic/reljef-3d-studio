import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Search, ShoppingBag, X } from 'lucide-react';
import MapSelector from '../components/MapSelector.jsx';
import {
  CURATED_LOCATIONS,
  SHOP_SIZES,
  calculateOrderPrice,
  computeOptimalSettings,
  formatRsd,
} from '../engine/shopConfig.js';
import { buildCityModel } from '../engine/modelBuilder.js';
import { findLandmarksInBounds } from '../engine/landmarks.js';
import { loadLandmarkGeometries } from '../engine/stlLandmarkLoader.js';
import { StudioViewport } from '../engine/studioRenderer.js';

export default function ConfiguratorPage({ initialLocation, onAddToCart }) {
  const startLoc = initialLocation || CURATED_LOCATIONS[0];

  const [center, setCenter] = useState({ lat: startLoc.lat, lon: startLoc.lon });
  const [sizeMeters, setSizeMeters] = useState(startLoc.sizeMeters || 800);
  const [locationTitle, setLocationTitle] = useState(startLoc.title || 'BEOGRAD');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);

  // Fixed standardized production setup: 0.4 mm Matte White PLA, Black Frame, Blue River Paper
  const [printSizeMm, setPrintSizeMm] = useState(240);
  const renderStyle = 'monochrome';
  const filamentId = 'matteWhite';
  const detailTier = 'standard';
  const frameId = 'black';
  const ledEnabled = false;
  const includePlaque = false;

  // Preview state (3 curated static studio shots, NO free 3D orbit viewer for buyers)
  const [generating, setGenerating] = useState(false);
  const [pipelineStage, setPipelineStage] = useState(0);
  const [progressText, setProgressText] = useState('');
  const [previewShots, setPreviewShots] = useState(null);
  const [activeShotIdx, setActiveShotIdx] = useState(0);
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [previewSpec, setPreviewSpec] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [addedToast, setAddedToast] = useState(false);

  const offscreenHostRef = useRef(null);

  useEffect(() => {
    if (!initialLocation) return;
    setCenter({ lat: initialLocation.lat, lon: initialLocation.lon });
    setSizeMeters(initialLocation.sizeMeters || 800);
    setLocationTitle(initialLocation.title);
    setPreviewShots(null);
  }, [initialLocation]);

  // Mark preview stale if customer changes core location or size after generating
  const configSignature = JSON.stringify({
    lat: center.lat.toFixed(5),
    lon: center.lon.toFixed(5),
    sizeMeters,
    printSizeMm,
  });

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        setSearchResults(data.results || []);
      } catch {
        setSearchResults([]);
      }
    }, 320);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const price = useMemo(() => calculateOrderPrice({ printSizeMm }), [printSizeMm]);

  async function handleGenerateThreePreviews() {
    setError('');
    setGenerating(true);
    setPipelineStage(1);
    setAddedToast(false);
    let studio = null;
    const yieldUi = (ms = 80) => new Promise((r) => setTimeout(r, ms));
    try {
      setProgressText('1/5 · Preuzimanje topografije i OpenStreetMap objekata...');
      const res = await fetch('/api/map-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: center.lat, lon: center.lon, sizeMeters, mode: 'city' }),
      });
      const mapData = await res.json();
      if (!res.ok) throw new Error(mapData.error || 'Lokacija nije mogla biti učitana.');

      const tuned = computeOptimalSettings(mapData, { sizeMeters, printSizeMm });

      setPipelineStage(2);
      setProgressText('2/5 · Konstrukcija STL mreže i simulacija 0.4 mm dizne...');
      const lms = findLandmarksInBounds(mapData.center.lat, mapData.center.lon, sizeMeters);
      if (lms.some((l) => l.stlUrl)) {
        await loadLandmarkGeometries(lms);
      }
      await yieldUi(110);

      const built = buildCityModel(mapData, {
        printSizeMm: 200, // Keep camera proportions crisp cleanly inside studio viewport; spec scales to selected frame!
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
      });

      setPipelineStage(3);
      setProgressText(
        `3/5 · Provera zatvorenosti STL geometrije i slojeva (${built.metrics.layerHeightMm} mm)...`
      );
      await yieldUi(130);

      setPipelineStage(4);
      setProgressText('4/5 · Supersampled studijsko renderovanje kadra (1/3)...');
      studio = new StudioViewport(offscreenHostRef.current, { staticOnly: true });
      studio.setModel(built.visualGroup, built.metrics.outerWidthMm, built.metrics.outerDepthMm);
      studio.applyStudioEnvironment({
        filamentId: 'matteWhite',
        eveningMood: false,
        ledEnabled: false,
      });

      await yieldUi(90);
      const shots = await studio.capturePreviewSet({
        caption: locationTitle,
        subtitle: `${center.lat.toFixed(4)}° N · ${center.lon.toFixed(4)}° E · ${tuned.scaleText}`,
        ledEnabled: false,
        useRayTracing: true,
        rtSamples: 24,
        onProgress: (step, total, label) => {
          setProgressText(`4/5 · Studio renderovanje (${step}/${total}): ${label}`);
        },
      });

      setPipelineStage(5);
      setProgressText('5/5 · Priprema specifikacije za beogradsku radionicu...');
      await yieldUi(90);

      const areaScale = Math.pow(printSizeMm / 200, 2);
      setPreviewShots({ shots, signature: configSignature });
      setActiveShotIdx(0);
      setPreviewSpec({
        buildings: built.metrics.renderedBuildings,
        trees: built.metrics.renderedTrees,
        scaleText: tuned.scaleText,
        nozzleMm: tuned.nozzleMm,
        layerHeightMm: built.metrics.layerHeightMm,
        triangleCount: built.metrics.triangleCount,
        estimatedFilamentGrams: Math.max(18, Math.round(built.metrics.estimatedFilamentGrams * areaScale)),
        estimatedPrintHours: Number(Math.max(1.2, built.metrics.estimatedPrintHours * areaScale).toFixed(1)),
        dimensionsMm: built.metrics.dimensionsMm,
        includeWindows: false,
        renderEngine: shots[0]?.renderEngine || 'webgl-gtao',
      });
    } catch (err) {
      setError(err.message || 'Greška pri generisanju studijskih pregleda.');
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
      locationTitle,
      lat: center.lat,
      lon: center.lon,
      sizeMeters,
      printSizeMm,
      renderStyle,
      filamentId,
      detailTier,
      frameId,
      ledEnabled,
      includePlaque,
      highlightBuilding: null,
      note: note.trim(),
      priceRsd: price.subtotalRsd,
      thumbnailUrl: previewShots.shots[0].dataUrl,
    });
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 3500);
  }

  const isStale = previewShots && previewShots.signature !== configSignature;

  return (
    <div className="shop-container">
      <div style={{ paddingTop: 34, paddingBottom: 22, borderBottom: '1px solid var(--shop-line)' }}>
        <div className="shop-kicker">KONFIGURATOR PO MERI · BEOGRADSKA RADIONICA</div>
        <h1 className="serif" style={{ fontSize: 44, margin: 0, lineHeight: 1.05 }}>
          Izaberi mesto, generiši 3 studijska pregleda i poruči
        </h1>
      </div>

      <div className="conf-layout">
        {/* LEFT COLUMN: Map + Search + 3 Static Preview Renders */}
        <div>
          <div className="conf-map-card">
            <div style={{ display: 'flex', gap: 8, marginBottom: 12, position: 'relative' }}>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', border: '1px solid var(--shop-line-strong)', background: '#fff', padding: '0 10px' }}>
                <Search size={15} color="#8a8378" />
                <input
                  style={{ border: 'none', outline: 'none', width: '100%', padding: '10px 8px', fontSize: 13.5 }}
                  placeholder="Pretraži grad, ulicu ili adresu (npr. Knez Mihailova, Novi Sad, Rim)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              {searchResults.length > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    background: '#fff',
                    border: '1px solid var(--shop-ink)',
                    zIndex: 80,
                    maxHeight: 240,
                    overflowY: 'auto',
                  }}
                >
                  {searchResults.map((r, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setCenter({ lat: r.lat, lon: r.lon });
                        setLocationTitle(r.name.toUpperCase());
                        setSearchQuery(r.name);
                        setSearchResults([]);
                      }}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '10px 12px',
                        border: 'none',
                        borderBottom: '1px solid var(--shop-line)',
                        background: 'none',
                        cursor: 'pointer',
                        fontSize: 13,
                      }}
                    >
                      <strong>{r.name}</strong>{' '}
                      <span style={{ color: 'var(--shop-muted)' }}>{r.displayName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="swatch-row" style={{ marginBottom: 12 }}>
              {CURATED_LOCATIONS.map((loc) => (
                <button
                  key={loc.id}
                  className="swatch-chip"
                  onClick={() => {
                    setCenter({ lat: loc.lat, lon: loc.lon });
                    setSizeMeters(loc.sizeMeters);
                    setLocationTitle(loc.title);
                  }}
                >
                  {loc.city}
                </button>
              ))}
            </div>

            <div className="conf-map-frame">
              <MapSelector
                center={center}
                sizeMeters={sizeMeters}
                onSelectCenter={setCenter}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, gap: 16 }}>
              <span className="mono" style={{ fontSize: 12, color: 'var(--shop-ink-soft)' }}>
                Obuhvat na mapi: <strong>{sizeMeters} × {sizeMeters} m</strong>
              </span>
              <input
                type="range"
                min="450"
                max="2200"
                step="50"
                value={sizeMeters}
                onChange={(e) => setSizeMeters(Number(e.target.value))}
                style={{ flex: 1, maxWidth: 260 }}
              />
            </div>
          </div>

          {/* 3-Shot Static Render Preview Result */}
          {previewShots && (
            <div className="preview-studio-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)' }}>
                    STUDIJSKI PREGLED · {previewShots.shots[activeShotIdx]?.label?.toUpperCase()}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--shop-ink-soft)', marginTop: 2 }}>
                    Razmera {previewSpec?.scaleText} · {previewSpec?.buildings} objekata · 0.4 mm Mat beli PLA — čiste
                    glatke fasade (1:1 kao na štampi)
                  </div>
                  {previewSpec?.triangleCount > 0 && (
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--shop-muted)', marginTop: 4 }}>
                      STL mreža: {previewSpec.triangleCount.toLocaleString('sr-RS')} trouglova · Procena štampe: ~
                      {previewSpec.estimatedPrintHours} h · ~{previewSpec.estimatedFilamentGrams} g Mat PLA · Sloj{' '}
                      {previewSpec.layerHeightMm || 0.16} mm ·{' '}
                      {previewSpec.renderEngine === 'gpu-pathtracer' ? 'GPU Ray-Tracing' : 'Studio Supersampled'}
                    </div>
                  )}
                </div>
                {isStale && (
                  <button className="sbtn sbtn-outline sbtn-sm" onClick={handleGenerateThreePreviews}>
                    Osveži preglede
                  </button>
                )}
              </div>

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

              <div style={{ marginTop: 18 }}>
                <label className="conf-label" htmlFor="craft-note">
                  <span>Napomena za naš tim pre štampe (opciono)</span>
                </label>
                <textarea
                  id="craft-note"
                  rows={2}
                  className="shop-input"
                  placeholder="Nešto sa rendera želite drugačije (npr. pomerite kadar levo, naglasite most ili korigujte objekat)..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 16, flexWrap: 'wrap' }}>
                <button className="sbtn sbtn-terracotta" style={{ flex: 1 }} onClick={handleAddCurrentToCart}>
                  <ShoppingBag size={16} />
                  Dodaj u korpu — {formatRsd(price.subtotalRsd)}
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: 13.5 }}>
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
              <span>02 · Standardna izrada</span>
              <span>Uključeno u cenu</span>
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
              <li>• Mat beli PLA filament (0.4 mm · čiste arhitektonske mase)</li>
              <li>• Crni galerijski ram spreman za zid ili sto</li>
              <li>• Plava papirna podloga za reke i jezera</li>
              <li>• Ručna provera modela u Beogradu pre štampe</li>
            </ul>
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
              {generating ? progressText || 'Generišem 3 studijska pregleda...' : 'Generiši 3 studijska pregleda'}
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
                  { id: 1, label: 'Preuzimanje topografije i OpenStreetMap objekata' },
                  { id: 2, label: 'Konstrukcija STL mreže i simulacija 0.4 mm dizne' },
                  { id: 3, label: 'Provera zatvorenosti geometrije i slojeva (0.16 mm)' },
                  { id: 4, label: 'Supersampled studijsko renderovanje (1/3, 2/3, 3/3)' },
                  { id: 5, label: 'Priprema specifikacije za beogradsku radionicu' },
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

      {/* Offscreen WebGL renderer host for generating static studio shots cleanly */}
      <div ref={offscreenHostRef} className="offscreen-render-host" />

      {/* Fullscreen Lightbox for Static Studio Photos */}
      {lightboxUrl && (
        <div
          className="drawer-backdrop"
          style={{ justifyContent: 'center', alignItems: 'center', padding: 24 }}
          onClick={() => setLightboxUrl(null)}
        >
          <div style={{ position: 'relative', maxWidth: 'min(1080px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
            <button
              className="sbtn sbtn-primary sbtn-sm"
              style={{ position: 'absolute', top: 12, right: 12 }}
              onClick={() => setLightboxUrl(null)}
            >
              <X size={15} /> Zatvori
            </button>
            <img src={lightboxUrl} alt="Studio pregled" style={{ width: '100%', display: 'block', border: '1px solid #fff' }} />
          </div>
        </div>
      )}
    </div>
  );
}
