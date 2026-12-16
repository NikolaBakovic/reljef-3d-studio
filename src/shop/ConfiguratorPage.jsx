import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Crosshair, Search, ShoppingBag, Sparkles, X } from 'lucide-react';
import MapSelector from '../components/MapSelector.jsx';
import { COLOR_PALETTES, LED_PRESETS } from '../engine/themes.js';
import {
  CURATED_LOCATIONS,
  DETAIL_TIERS,
  HIGHLIGHT_COLORS,
  HIGHLIGHT_EXTRA_RSD,
  MONOCHROME_SWATCHES,
  PLAQUE_EXTRA_RSD,
  SHOP_FRAMES,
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
  const [locationSubtitle, setLocationSubtitle] = useState(startLoc.subtitle || 'SRBIJA · ARHITEKTONSKI RELJEF');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);

  // Product options
  const [printSizeMm, setPrintSizeMm] = useState(240);
  const [renderStyle, setRenderStyle] = useState(startLoc.defaultStyle || 'studioColor');
  const [colorPaletteId, setColorPaletteId] = useState(startLoc.defaultPalette || 'alpineClassic');
  const [filamentId, setFilamentId] = useState('matteWhite');
  const [detailTier, setDetailTier] = useState('hd');
  const [frameId, setFrameId] = useState('black');
  const [ledEnabled, setLedEnabled] = useState(false);
  const [ledPresetId, setLedPresetId] = useState('warm');
  const [includePlaque, setIncludePlaque] = useState(false);
  const [plaqueTitle, setPlaqueTitle] = useState(startLoc.title || 'BEOGRAD');
  const [plaqueSubtitle, setPlaqueSubtitle] = useState(startLoc.subtitle || 'SRBIJA');

  // Single-building accent highlight option
  const [highlightEnabled, setHighlightEnabled] = useState(false);
  const [highlightColor, setHighlightColor] = useState(HIGHLIGHT_COLORS[0].hex);
  const [highlightPos, setHighlightPos] = useState(null);
  const [placingHighlight, setPlacingHighlight] = useState(false);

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
    setLocationSubtitle(initialLocation.subtitle);
    setPlaqueTitle(initialLocation.title);
    setPlaqueSubtitle(initialLocation.subtitle);
    setColorPaletteId(initialLocation.defaultPalette || 'alpineClassic');
    setRenderStyle(initialLocation.defaultStyle || 'studioColor');
    setPreviewShots(null);
  }, [initialLocation]);

  // Mark preview stale if customer changes core geometry/options after generating
  const configSignature = JSON.stringify({
    lat: center.lat.toFixed(5),
    lon: center.lon.toFixed(5),
    sizeMeters,
    printSizeMm,
    renderStyle,
    colorPaletteId,
    filamentId,
    detailTier,
    frameId,
    ledEnabled,
    ledPresetId,
    includePlaque,
    plaqueTitle,
    plaqueSubtitle,
    highlightEnabled,
    highlightColor,
    highlightPos,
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

  const price = useMemo(
    () =>
      calculateOrderPrice({
        printSizeMm,
        renderStyle,
        detailTier,
        frameId,
        ledEnabled,
        includePlaque,
        highlightEnabled,
        highlightBuilding: highlightPos,
      }),
    [printSizeMm, renderStyle, detailTier, frameId, ledEnabled, includePlaque, highlightEnabled, highlightPos]
  );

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

      const tuned = computeOptimalSettings(mapData, { sizeMeters, printSizeMm, detailTier });
      const ledHex = LED_PRESETS[ledPresetId]?.color || '#ffbe6b';

      setPipelineStage(2);
      setProgressText(`2/5 · Konstrukcija STL mreže i simulacija ${tuned.nozzleMm} mm dizne...`);
      const lms = findLandmarksInBounds(mapData.center.lat, mapData.center.lon, sizeMeters);
      if (lms.some((l) => l.stlUrl)) {
        await loadLandmarkGeometries(lms);
      }
      await yieldUi(110);

      const built = buildCityModel(mapData, {
        printSizeMm: 200, // Keep camera proportions crisp cleanly inside studio viewport; spec scales to selected frame!
        renderStyle,
        colorPaletteId,
        filamentId,
        riverPaperId: 'skyBlue',
        frameId,
        heightScale: tuned.heightScale,
        terrainExaggeration: tuned.terrainExaggeration,
        includeMainRoads: tuned.includeMainRoads,
        includeFootways: tuned.includeFootways,
        includeBridges: tuned.includeBridges,
        includeRailways: tuned.includeRailways,
        includePitches: tuned.includePitches,
        includePitchLines: tuned.includePitchLines,
        cutoutRivers: true,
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
        includePlaque,
        plaqueTitle,
        plaqueSubtitle,
        highlightBuilding:
          highlightEnabled && highlightPos ? { u: highlightPos.u, v: highlightPos.v, color: highlightColor } : null,
        ledEnabled,
        ledPresetId,
        ledIntensity: 1.25,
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
        filamentId,
        eveningMood: ledEnabled,
        ledEnabled,
        ledColor: ledHex,
      });

      await yieldUi(90);
      const shots = await studio.capturePreviewSet({
        caption: locationTitle,
        subtitle: `${center.lat.toFixed(4)}° N · ${center.lon.toFixed(4)}° E · ${tuned.scaleText}`,
        ledEnabled,
        ledColor: ledHex,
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
        includeWindows: tuned.includeWindows,
        highlightedFound: built.metrics.highlightedBuildingFound,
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
      colorPaletteId,
      filamentId,
      detailTier,
      frameId,
      ledEnabled,
      ledPresetId,
      includePlaque,
      plaqueTitle,
      plaqueSubtitle,
      highlightBuilding: highlightEnabled && highlightPos ? { ...highlightPos, color: highlightColor } : null,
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
                        setLocationSubtitle((r.country || 'SVET').toUpperCase());
                        setPlaqueTitle(r.name.toUpperCase());
                        setPlaqueSubtitle((r.country || '').toUpperCase());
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
                    setLocationSubtitle(loc.subtitle);
                    setPlaqueTitle(loc.title);
                    setPlaqueSubtitle(loc.subtitle);
                    setHighlightPos(null);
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
                onSelectCenter={(next) => {
                  setCenter(next);
                  setHighlightPos(null);
                }}
                highlightPos={highlightEnabled ? highlightPos : null}
                highlightColor={highlightColor}
                placingHighlight={placingHighlight}
                onPlaceHighlight={(pos) => {
                  setHighlightPos(pos);
                  setPlacingHighlight(false);
                }}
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
                    Razmera {previewSpec?.scaleText} · {previewSpec?.buildings} objekata ·{' '}
                    {previewSpec?.nozzleMm === 0.4
                      ? '0.4 mm Standard — čiste glatke fasade bez prozora (1:1 kao na štampi)'
                      : previewSpec?.includeWindows
                        ? '0.2 mm HD — fizički prozori, venci, staze i ograde mostova'
                        : '0.2 mm HD — preširok kadar za pojedinačne prozore'}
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

        {/* RIGHT COLUMN: Architectural Configurator & Live RSD Pricing */}
        <div className="conf-panel">
          <div className="conf-group">
            <div className="conf-label">
              <span>01 · Dimenzija rama</span>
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
              <span>02 · Stil štampe & boje</span>
              <span>{renderStyle === 'monochrome' ? 'Najpovoljnije' : `+${formatRsd(price.size.colorExtraRsd)}`}</span>
            </div>
            <div className="option-grid-2">
              <button
                className={`option-tile ${renderStyle === 'monochrome' ? 'active' : ''}`}
                onClick={() => setRenderStyle('monochrome')}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Jednobojni Mat PLA</div>
                <div style={{ fontSize: 11.5, color: 'var(--shop-muted)', marginTop: 2 }}>Uključeno · Idealno za LED</div>
              </button>
              <button
                className={`option-tile ${renderStyle === 'studioColor' ? 'active' : ''}`}
                onClick={() => setRenderStyle('studioColor')}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Studio Kolor (Više boja)</div>
                <div style={{ fontSize: 11.5, color: 'var(--shop-muted)', marginTop: 2 }}>
                  +{formatRsd(price.size.colorExtraRsd)}
                </div>
              </button>
            </div>

            {renderStyle === 'monochrome' ? (
              <div className="swatch-row">
                {MONOCHROME_SWATCHES.map((m) => (
                  <button
                    key={m.id}
                    className={`swatch-chip ${filamentId === m.id ? 'active' : ''}`}
                    onClick={() => setFilamentId(m.id)}
                  >
                    <span className="swatch-dot" style={{ background: m.hex }} />
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="swatch-row">
                {Object.values(COLOR_PALETTES).map((cp) => (
                  <button
                    key={cp.id}
                    className={`swatch-chip ${colorPaletteId === cp.id ? 'active' : ''}`}
                    onClick={() => setColorPaletteId(cp.id)}
                  >
                    <span className="swatch-dot" style={{ background: cp.swatch }} />
                    <span>{cp.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="conf-group">
            <div className="conf-label">
              <span>03 · Količina detalja (dizna)</span>
            </div>
            <div className="option-grid-2">
              {DETAIL_TIERS.map((dt) => (
                <button
                  key={dt.id}
                  className={`option-tile ${detailTier === dt.id ? 'active' : ''}`}
                  onClick={() => setDetailTier(dt.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: 13 }}>
                    <span>{dt.name}</span>
                    <span className="mono">{dt.id === 'hd' ? `+${formatRsd(price.size.hdExtraRsd)}` : '0 RSD'}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--shop-muted)', marginTop: 3 }}>{dt.nozzle}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="conf-group">
            <div className="conf-label">
              <span>04 · Ram i pozadinsko LED svetlo</span>
            </div>
            <div className="swatch-row" style={{ marginTop: 0, marginBottom: 12 }}>
              {SHOP_FRAMES.map((fr) => (
                <button
                  key={fr.id}
                  className={`swatch-chip ${frameId === fr.id ? 'active' : ''}`}
                  onClick={() => setFrameId(fr.id)}
                >
                  <span className="swatch-dot" style={{ background: fr.swatch }} />
                  <span>
                    {fr.name} ({fr.note})
                  </span>
                </button>
              ))}
            </div>

            <div className="option-grid-2">
              <button
                className={`option-tile ${!ledEnabled ? 'active' : ''}`}
                onClick={() => setLedEnabled(false)}
              >
                <div style={{ fontWeight: 600, fontSize: 13 }}>Bez LED trake</div>
                <div style={{ fontSize: 11.5, color: 'var(--shop-muted)' }}>Klasično galerijsko svetlo</div>
              </button>
              <button
                className={`option-tile ${ledEnabled ? 'active' : ''}`}
                onClick={() => setLedEnabled(true)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: 13 }}>
                  <span>Ugrađen donji LED</span>
                  <span className="mono">+{formatRsd(price.size.ledExtraRsd)}</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--shop-muted)' }}>Senke odozdo + USB-C dimer</div>
              </button>
            </div>
            {ledEnabled && (
              <div className="swatch-row">
                {['warm', 'neutral', 'amber'].map((lid) => (
                  <button
                    key={lid}
                    className={`swatch-chip ${ledPresetId === lid ? 'active' : ''}`}
                    onClick={() => setLedPresetId(lid)}
                  >
                    <span className="swatch-dot" style={{ background: LED_PRESETS[lid].swatch }} />
                    <span>{LED_PRESETS[lid].name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="conf-group">
            <div className="conf-label">
              <span>05 · Personalizacija (Posveta & Istaknuta zgrada)</span>
            </div>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13.5, cursor: 'pointer', marginBottom: 10 }}>
              <span>Gravirana pločica sa posvetom i koordinatama</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 12 }}>+{formatRsd(PLAQUE_EXTRA_RSD)}</span>
                <input type="checkbox" checked={includePlaque} onChange={(e) => setIncludePlaque(e.target.checked)} />
              </span>
            </label>
            {includePlaque && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                <input
                  className="shop-input"
                  placeholder="Glavni naslov (npr. BEOGRAD)"
                  value={plaqueTitle}
                  onChange={(e) => setPlaqueTitle(e.target.value)}
                />
                <input
                  className="shop-input"
                  placeholder="Posveta / datum"
                  value={plaqueSubtitle}
                  onChange={(e) => setPlaqueSubtitle(e.target.value)}
                />
              </div>
            )}

            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13.5, cursor: 'pointer' }}>
              <span>Istakni jednu zgradu u posebnoj boji</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 12 }}>+{formatRsd(HIGHLIGHT_EXTRA_RSD)}</span>
                <input
                  type="checkbox"
                  checked={highlightEnabled}
                  onChange={(e) => {
                    setHighlightEnabled(e.target.checked);
                    if (!e.target.checked) setPlacingHighlight(false);
                  }}
                />
              </span>
            </label>
            {highlightEnabled && (
              <div style={{ marginTop: 10 }}>
                <div className="swatch-row" style={{ marginTop: 0, marginBottom: 10 }}>
                  {HIGHLIGHT_COLORS.map((hc) => (
                    <button
                      key={hc.id}
                      className={`swatch-chip ${highlightColor === hc.hex ? 'active' : ''}`}
                      onClick={() => setHighlightColor(hc.hex)}
                    >
                      <span className="swatch-dot" style={{ background: hc.hex }} />
                      <span>{hc.name}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="sbtn sbtn-outline sbtn-sm"
                  onClick={() => setPlacingHighlight(!placingHighlight)}
                >
                  <Crosshair size={14} />
                  {placingHighlight
                    ? 'Klikni sada na objekat na mapi...'
                    : highlightPos
                      ? 'Zgrada označena — klikni da promeniš'
                      : 'Označi zgradu klikom na mapi'}
                </button>
              </div>
            )}
          </div>

          <div style={{ paddingTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
              <span style={{ fontSize: 14, color: 'var(--shop-ink-soft)' }}>Ukupna cena konfiguracije</span>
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
                  {
                    id: 2,
                    label: `Konstrukcija STL mreže i simulacija ${detailTier === 'hd' ? '0.2 mm HD' : '0.4 mm'} dizne`,
                  },
                  {
                    id: 3,
                    label: `Provera zatvorenosti geometrije i slojeva (${detailTier === 'hd' ? '0.08' : '0.16'} mm)`,
                  },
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
