import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Camera,
  CheckCircle2,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  Layers,
  Lightbulb,
  Mail,
  MapPin,
  Moon,
  MoreHorizontal,
  Mountain,
  Palette,
  Play,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import MapSelector from '../components/MapSelector.jsx';
import Viewport3D from '../components/Viewport3D.jsx';
import RenderModal from '../components/RenderModal.jsx';
import {
  COLOR_PALETTES,
  FILAMENT_COLORS,
  FRAME_STYLES,
  LED_PRESETS,
  LIGHTING_PRESETS,
  MOUNTAIN_PALETTES,
  MOUNTAIN_PRESETS,
  PRESET_CATEGORIES,
  PRESET_LOCATIONS,
  PRINT_SIZES_MM,
  RIVER_PAPER_COLORS,
} from '../engine/themes.js';
import { buildCityModel, exportPrintReadySTL } from '../engine/modelBuilder.js';
import { BAMBU_LAYER_PRESETS, exportBambuProject3MF } from '../engine/bambu3mfExporter.js';
import {
  buildDiffuserPlateMesh,
  buildPrintableFrameMesh,
  buildPrintableLedFrameMesh,
} from '../engine/frameBuilder.js';
import { findLandmarksInBounds } from '../engine/landmarks.js';
import { loadLandmarkGeometries } from '../engine/stlLandmarkLoader.js';
import { parseCoordinatesInput } from '../engine/coordParser.js';
import { computeOptimalSettings } from '../engine/shopConfig.js';

const INITIAL_PRESET = PRESET_LOCATIONS[0];

function readInitialStudioQuery() {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawLat = params.get('lat');
    const rawLon = params.get('lon');
    if (rawLat === null || rawLon === null) return null;
    const lat = Number(rawLat);
    const lon = Number(rawLon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -85 || lat > 85 || lon < -180 || lon > 180) {
      return null;
    }
    const rawSize = Number(params.get('size'));
    const sizeMeters = Number.isFinite(rawSize) ? Math.max(350, Math.min(40000, Math.round(rawSize))) : INITIAL_PRESET.sizeMeters;
    const rawBearing = Number(params.get('bearing') || 0);
    const bearingDeg = Number.isFinite(rawBearing) ? Math.max(-180, Math.min(180, Math.round(rawBearing))) : 0;
    const rawPrintSize = Number(params.get('printSize'));
    const printSizeMm = rawPrintSize === 180 || rawPrintSize === 240 ? rawPrintSize : 240;
    const title = String(params.get('title') || '').trim();
    const fromOrder = params.get('fromOrder') === '1';
    return { lat, lon, sizeMeters, bearingDeg, printSizeMm, title, fromOrder };
  } catch {
    return null;
  }
}

export default function StudioApp({ onNavigate }) {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 980
  );
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth <= 980 ? '3d' : 'split'
  ); // 'map' | 'split' | '3d'
  const [activeTab, setActiveTab] = useState('design'); // 'location' | 'design' | 'render'
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 980px)');
    const handleChange = (e) => {
      setIsMobile(e.matches);
      if (e.matches) {
        setViewMode((prev) => (prev === 'split' ? '3d' : prev));
      } else {
        setMobileMenuOpen(false);
        setMobileSheetOpen(false);
      }
    };
    handleChange(mq);
    if (mq.addEventListener) {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  // Location & map state (auto-hydrated from ?lat=&lon=&size=&bearing=&printSize= order deep-links)
  const initialQueryRef = useRef(readInitialStudioQuery());
  const iq = initialQueryRef.current;

  const [mapMode, setMapMode] = useState('city'); // 'city' | 'mountain'
  const [center, setCenter] = useState(() =>
    iq ? { lat: iq.lat, lon: iq.lon } : { lat: INITIAL_PRESET.lat, lon: INITIAL_PRESET.lon }
  );
  const [sizeMeters, setSizeMeters] = useState(() => (iq ? iq.sizeMeters : INITIAL_PRESET.sizeMeters));
  const [bearingDeg, setBearingDeg] = useState(() => (iq ? iq.bearingDeg : 0));
  const [latInput, setLatInput] = useState(() => (iq ? iq.lat : INITIAL_PRESET.lat).toFixed(5));
  const [lonInput, setLonInput] = useState(() => (iq ? iq.lon : INITIAL_PRESET.lon).toFixed(5));
  const [coordPaste, setCoordPaste] = useState('');
  const [coordError, setCoordError] = useState('');
  const [coordsCopied, setCoordsCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [presetCategory, setPresetCategory] = useState('all');

  const visiblePresets = useMemo(
    () =>
      presetCategory === 'all'
        ? PRESET_LOCATIONS
        : PRESET_LOCATIONS.filter((p) => p.category === presetCategory),
    [presetCategory]
  );

  // Fetched real-world MapTiler + OSM data
  const [mapData, setMapData] = useState(null);
  const [loadingMap, setLoadingMap] = useState(false);
  const [mapError, setMapError] = useState('');

  // Color 3D-print palette, Monochrome filament, river paper backing, frame, and LED backlight options
  const [renderStyle, setRenderStyle] = useState('monochrome'); // 'monochrome' | 'studioColor'
  const [colorPaletteId, setColorPaletteId] = useState('alpineClassic');
  const [filamentId, setFilamentId] = useState('matteWhite');
  const [riverPaperId, setRiverPaperId] = useState('skyBlue');
  const [frameId, setFrameId] = useState('black');
  const [printSizeMm, setPrintSizeMm] = useState(() => (iq ? iq.printSizeMm : 240));
  const [heightScale, setHeightScale] = useState(1.2);
  const [terrainExaggeration, setTerrainExaggeration] = useState(0.55);

  // Granular independent layer toggles & detail sliders
  const [includeBuildings, setIncludeBuildings] = useState(true);
  const [includeParks, setIncludeParks] = useState(true);
  const [includeParkings, setIncludeParkings] = useState(true);
  const [includePlazas, setIncludePlazas] = useState(true);
  const [includeWalls, setIncludeWalls] = useState(true);
  const [includePiers, setIncludePiers] = useState(false);
  const [includePools, setIncludePools] = useState(false);
  const [includePlatforms, setIncludePlatforms] = useState(false);
  const [includeSilos, setIncludeSilos] = useState(false);
  const [includeRoofColors, setIncludeRoofColors] = useState(true);
  const [includeMainRoads, setIncludeMainRoads] = useState(true);
  const [includeFootways, setIncludeFootways] = useState(true);
  const [includeBridges, setIncludeBridges] = useState(true);
  const [includeRailways, setIncludeRailways] = useState(true);
  const [includePitches, setIncludePitches] = useState(true);
  const [includePitchLines, setIncludePitchLines] = useState(false);
  const [cutoutRivers, setCutoutRivers] = useState(true);
  const [riverMode, setRiverMode] = useState('cutout'); // 'cutout' | 'filamentSwap'
  const [baseThicknessMm, setBaseThicknessMm] = useState(1.6);

  const [includeParkTrees, setIncludeParkTrees] = useState(true);
  const [includeBoulevardTrees, setIncludeBoulevardTrees] = useState(true);
  const [treeDensity, setTreeDensity] = useState(1.0);
  const [treeScale, setTreeScale] = useState(1.0);

  const [includeWindows, setIncludeWindows] = useState(false);
  const [includeWindowsInStl, setIncludeWindowsInStl] = useState(false);
  const [windowMinHeightM, setWindowMinHeightM] = useState(10.5);
  const [windowScale, setWindowScale] = useState(1.0);
  const [windowDepthMm, setWindowDepthMm] = useState(0.16);
  const [includeRoofDetails, setIncludeRoofDetails] = useState(false);
  const [nozzleMm, setNozzleMm] = useState(0.4);
  const [bambuLayerId, setBambuLayerId] = useState('0.16');
  const [bambuTreeSupport, setBambuTreeSupport] = useState(false);
  const [exporting3mf, setExporting3mf] = useState(false);
  const [exportingFrame3mf, setExportingFrame3mf] = useState(false);
  const [exportingLedFrame3mf, setExportingLedFrame3mf] = useState(false);
  const [exportingDiffuser3mf, setExportingDiffuser3mf] = useState(false);
  const [enhanceRoofs, setEnhanceRoofs] = useState(true);
  const [enhanceLandmarks, setEnhanceLandmarks] = useState(true);
  const [includePlaque, setIncludePlaque] = useState(false);
  const [includeFrameInStl, setIncludeFrameInStl] = useState(false);
  const [plaqueTitle, setPlaqueTitle] = useState(() => (iq?.title ? iq.title.toUpperCase() : INITIAL_PRESET.title));
  const [plaqueSubtitle, setPlaqueSubtitle] = useState(() => (iq ? '' : INITIAL_PRESET.subtitle));

  // LED Strip Backlighting state
  const [ledEnabled, setLedEnabled] = useState(false);
  const [ledPresetId, setLedPresetId] = useState('warm');
  const [ledIntensity, setLedIntensity] = useState(1.2);
  const [eveningMood, setEveningMood] = useState(false);

  // Landmarks & custom STL preload revision
  const [landmarkRev, setLandmarkRev] = useState(0);

  // Investor mode (construction buildings + custom proposed towers)
  const [investorMode, setInvestorMode] = useState(false);
  const [plannedBuildings, setPlannedBuildings] = useState([]);
  const [plannedDrawerOpen, setPlannedDrawerOpen] = useState(false);
  const [plannedDraft, setPlannedDraft] = useState({
    name: 'Nova kula',
    lat: '',
    lon: '',
    widthM: '42',
    depthM: '28',
    heightM: '68',
    rotDeg: '0',
  });
  const [plannedError, setPlannedError] = useState('');

  // Mountain / Nature Relief Mode state
  const [mountainPaletteId, setMountainPaletteId] = useState('alpine');
  const [mountainContours, setMountainContours] = useState(true);
  const [mountainStepped, setMountainStepped] = useState(false);
  const [showMountainRoads, setShowMountainRoads] = useState(false);

  // Optional highlight pin marker
  const [markerPos, setMarkerPos] = useState(null);
  const [placingMarker, setPlacingMarker] = useState(false);

  // Studio render & lighting state
  const [sceneStyle, setSceneStyle] = useState('cleanDesk'); // 'cleanDesk' | 'deskCoffee' | 'galleryWall' | 'cleanStudio'
  const [useRayTracing, setUseRayTracing] = useState(
    () =>
      !(
        typeof window !== 'undefined' &&
        (window.innerWidth <= 980 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent))
      )
  );
  const [rtProgress, setRtProgress] = useState('');
  const [lightingId, setLightingId] = useState('gallery');
  const [sunAzimuth, setSunAzimuth] = useState(-48);
  const [sunElevation, setSunElevation] = useState(31);
  const [staging, setStaging] = useState('tabletop');
  const [lastRender, setLastRender] = useState(null);
  const [showRenderModal, setShowRenderModal] = useState(false);
  const [capturingRender, setCapturingRender] = useState(false);
  const [assemblyState, setAssemblyState] = useState(null);
  const canRecordVideo = typeof MediaRecorder !== 'undefined';

  // Email & STL delivery state
  const [email, setEmail] = useState('');
  const [emailFormat, setEmailFormat] = useState('both'); // 'both' | '3mf' | 'stl'
  const [emailStatus, setEmailStatus] = useState({ smtpConfigured: false, host: null });
  const [showCustomSmtp, setShowCustomSmtp] = useState(false);
  const [customSmtp, setCustomSmtp] = useState({
    host: 'smtp.gmail.com',
    port: '587',
    secure: false,
    user: '',
    pass: '',
  });
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState(null);
  const [emailError, setEmailError] = useState('');

  // Newsletter admin state (protected by Studio Bearer token)
  const [newsletterSubs, setNewsletterSubs] = useState([]);
  const [newsletterStorage, setNewsletterStorage] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterCopied, setNewsletterCopied] = useState(false);

  const viewportRef = useRef(null);

  function getStudioAuthHeaders() {
    const token =
      typeof sessionStorage !== 'undefined'
        ? sessionStorage.getItem('maketa_studio_token') || ''
        : '';
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async function loadNewsletterSubscribers() {
    setNewsletterLoading(true);
    setNewsletterError('');
    try {
      const res = await fetch('/api/newsletter/subscribers', {
        headers: getStudioAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Učitavanje newsletter liste nije uspelo.');
      }
      setNewsletterSubs(Array.isArray(data.subscribers) ? data.subscribers : []);
      setNewsletterStorage(data.storage || '');
    } catch (err) {
      setNewsletterError(err.message || 'Učitavanje liste nije uspelo.');
    } finally {
      setNewsletterLoading(false);
    }
  }

  async function handleDownloadNewsletterCsv() {
    setNewsletterError('');
    try {
      const res = await fetch('/api/newsletter/export.csv', {
        headers: getStudioAuthHeaders(),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'Izvoz CSV fajla nije uspeo.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `maketa-newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNewsletterError(err.message || 'Izvoz CSV fajla nije uspeo.');
    }
  }

  async function handleCopyNewsletterEmails() {
    if (!newsletterSubs.length) return;
    try {
      const text = newsletterSubs.map((s) => s.email).filter(Boolean).join(', ');
      await navigator.clipboard.writeText(text);
      setNewsletterCopied(true);
      setTimeout(() => setNewsletterCopied(false), 2000);
    } catch {
      setNewsletterError('Kopiranje nije uspelo. Preuzmi CSV fajl.');
    }
  }

  async function handleRemoveNewsletterSubscriber(targetEmail) {
    if (!targetEmail) return;
    setNewsletterError('');
    try {
      const res = await fetch('/api/newsletter/subscribers', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...getStudioAuthHeaders(),
        },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Uklanjanje mejla nije uspelo.');
      }
      setNewsletterSubs((prev) => prev.filter((item) => item.email !== targetEmail));
    } catch (err) {
      setNewsletterError(err.message || 'Uklanjanje mejla nije uspelo.');
    }
  }

  useEffect(() => {
    if (activeTab === 'render') {
      loadNewsletterSubscribers();
    }
  }, [activeTab]);

  useEffect(() => {
    const key = nozzleMm >= 0.35 ? '0.4' : '0.2';
    const presets = BAMBU_LAYER_PRESETS[key];
    if (!presets.some((p) => p.id === bambuLayerId)) {
      setBambuLayerId(key === '0.4' ? '0.16' : '0.10');
    }
  }, [nozzleMm, bambuLayerId]);

  useEffect(() => {
    fetch('/api/config/email-status')
      .then((r) => r.json())
      .then((data) => setEmailStatus(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLatInput(center.lat.toFixed(5));
    setLonInput(center.lon.toFixed(5));
  }, [center.lat, center.lon]);

  useEffect(() => {
    const q = initialQueryRef.current;
    if (q) {
      generate3DModel(
        q.lat,
        q.lon,
        q.sizeMeters,
        q.title ? { title: q.title.toUpperCase(), subtitle: '' } : null,
        'city',
        q.bearingDeg,
        { applyOrderTuning: q.fromOrder, targetPrintSizeMm: q.printSizeMm }
      );
      return;
    }
    generate3DModel(INITIAL_PRESET.lat, INITIAL_PRESET.lon, INITIAL_PRESET.sizeMeters, {
      title: INITIAL_PRESET.title,
      subtitle: INITIAL_PRESET.subtitle,
    });
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    const parsed = parseCoordinatesInput(q);
    if (parsed) {
      const coordItem = {
        id: 'coord-direct',
        name: `Koordinate: ${parsed.lat.toFixed(5)}, ${parsed.lon.toFixed(5)}`,
        displayName: 'Idi direktno na unete koordinate',
        lat: parsed.lat,
        lon: parsed.lon,
      };
      setSearchResults([coordItem]);
      setSearching(false);
      return;
    }
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        setSearchResults(data.results || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 360);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  async function generate3DModel(
    targetLat = center.lat,
    targetLon = center.lon,
    targetSize = sizeMeters,
    customLabels = null,
    targetMode = mapMode,
    targetBearing = bearingDeg,
    options = {}
  ) {
    setLoadingMap(true);
    setMapError('');
    setEmailResult(null);
    try {
      const activeLms =
        targetMode !== 'mountain' && enhanceLandmarks
          ? findLandmarksInBounds(targetLat, targetLon, targetSize, targetBearing)
          : [];

      const useConstruction =
        options?.includeConstruction !== undefined ? Boolean(options.includeConstruction) : investorMode;
      const mapUrl = useConstruction ? '/api/map-data?includeConstruction=1' : '/api/map-data';

      const [res, loadedCount] = await Promise.all([
        fetch(mapUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lat: targetLat,
            lon: targetLon,
            sizeMeters: targetSize,
            bearingDeg: targetBearing,
            mode: targetMode,
            includeConstruction: useConstruction,
          }),
        }),
        loadLandmarkGeometries(activeLms),
      ]);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Greška pri preuzimanju mape.');
      }
      setMapData(data);
      if (options?.applyOrderTuning) {
        const tuned = computeOptimalSettings(data, {
          sizeMeters: targetSize,
          printSizeMm: options.targetPrintSizeMm || printSizeMm,
        });
        setRenderStyle('monochrome');
        setFilamentId('matteWhite');
        setRiverMode('cutout');
        setCutoutRivers(true);
        setNozzleMm(tuned.nozzleMm);
        setHeightScale(tuned.heightScale);
        setTerrainExaggeration(tuned.terrainExaggeration);
        setBaseThicknessMm(tuned.baseThicknessMm);
        setIncludeWindows(tuned.includeWindows);
        setIncludeWindowsInStl(tuned.includeWindowsInStl);
        setIncludeRoofDetails(tuned.includeRoofDetails);
        setIncludeMainRoads(tuned.includeMainRoads);
        setIncludeFootways(tuned.includeFootways);
        setIncludeBridges(tuned.includeBridges);
        setIncludeRailways(tuned.includeRailways);
        setIncludePiers(tuned.includePiers);
        setIncludePlatforms(tuned.includePlatforms);
        setIncludePools(tuned.includePools);
        setIncludeSilos(tuned.includeSilos);
        setIncludePitches(tuned.includePitches);
        setIncludePitchLines(tuned.includePitchLines);
        setTreeDensity(tuned.treeDensity);
        setTreeScale(tuned.treeScale);
      }
      if (loadedCount > 0) {
        setLandmarkRev((v) => v + 1);
      }
      if (customLabels) {
        setPlaqueTitle(customLabels.title);
        setPlaqueSubtitle(customLabels.subtitle);
      } else if (data.placeInfo) {
        setPlaqueTitle((data.placeInfo.title || 'LOKACIJA').toUpperCase());
        setPlaqueSubtitle((data.placeInfo.subtitle || '').toUpperCase());
      }
      if (viewMode === 'map') {
        setViewMode(isMobile ? '3d' : 'split');
      }
      if (isMobile) {
        setMobileSheetOpen(false);
      }
    } catch (err) {
      setMapError(err.message || 'Nije moguće generisati 3D model za ovu lokaciju.');
    } finally {
      setLoadingMap(false);
    }
  }

  const layerCounts = useMemo(() => {
    if (!mapData) return null;
    const SILO_KINDS = new Set(['silo', 'storage_tank', 'chimney', 'water_tower', 'lighthouse']);
    let silos = 0;
    let roofColors = 0;
    const allBuildings = mapData.buildings || [];
    for (const b of allBuildings) {
      const k = String(b.kind || '').toLowerCase();
      const mm = String(b.manMade || '').toLowerCase();
      if (SILO_KINDS.has(k) || SILO_KINDS.has(mm)) silos++;
      if (b.roofColor) roofColors++;
    }
    const roadsList = mapData.roads || [];
    const footwaysList = mapData.footways || [];
    const railwaysList = mapData.railways || [];
    const bridges =
      roadsList.filter((x) => x.isBridge).length +
      footwaysList.filter((x) => x.isBridge).length +
      railwaysList.filter((x) => x.isBridge).length;
    return {
      buildings: allBuildings.length - silos,
      silos,
      roofColors,
      roads: roadsList.filter((x) => !x.isBridge).length,
      footways: footwaysList.filter((x) => !x.isBridge).length,
      railways: railwaysList.filter((x) => !x.isBridge).length,
      bridges,
      platforms: (mapData.platforms || []).length,
      parkings: (mapData.parkings || []).length,
      piers: (mapData.piers || []).length,
      plazas: (mapData.plazas || []).length,
      walls: (mapData.walls || []).length,
      pools: (mapData.pools || []).length,
      pitches: (mapData.pitches || []).length,
      parks: (mapData.parks || []).length,
    };
  }, [mapData]);

  const fmtCount = (n) => (layerCounts && Number.isFinite(n) ? ` (${n})` : '');

  function enableAllCityLayers() {
    setIncludeBuildings(true);
    setIncludeParks(true);
    setIncludeParkings(true);
    setIncludePlazas(true);
    setIncludeWalls(true);
    setIncludePiers(true);
    setIncludePools(true);
    setIncludePlatforms(true);
    setIncludeSilos(true);
    setIncludeRoofColors(true);
    setIncludeMainRoads(true);
    setIncludeFootways(true);
    setIncludeBridges(true);
    setIncludeRailways(true);
    setIncludePitches(true);
    setIncludeParkTrees(true);
    setIncludeBoulevardTrees(true);
  }

  const builtModel = useMemo(() => {
    if (!mapData) return null;
    return buildCityModel(mapData, {
      printSizeMm,
      renderStyle,
      colorPaletteId,
      filamentId,
      riverPaperId,
      frameId,
      heightScale,
      terrainExaggeration,
      includeBuildings,
      includeParks,
      includeParkings,
      includePlazas,
      includeWalls,
      includePiers,
      includePools,
      includePlatforms,
      includeSilos,
      includeRoofColors,
      includeMainRoads,
      includeFootways,
      includeBridges,
      includeRailways,
      includePitches,
      includePitchLines,
      cutoutRivers,
      riverMode,
      baseThicknessMm,
      riverDepthMm: baseThicknessMm,
      includeParkTrees,
      includeBoulevardTrees,
      treeDensity,
      treeScale,
      includeWindows,
      includeWindowsInStl,
      windowMinHeightM,
      windowScale,
      windowDepthMm,
      includeRoofDetails,
      nozzleMm,
      bridgeGuardrails: nozzleMm < 0.35,
      minBuildingAreaMm2: nozzleMm >= 0.35 ? 0.65 : 0.22,
      simpleTreeDomes: nozzleMm >= 0.35,
      enhanceRoofs,
      enhanceLandmarks,
      includePlaque,
      includeFrameInStl,
      plaqueTitle,
      plaqueSubtitle,
      markerPos,
      includeConstruction: investorMode,
      highlightConstruction: investorMode,
      plannedBuildings,
      ledEnabled,
      ledPresetId,
      ledIntensity,
      mapMode,
      mountainPaletteId,
      mountainContours,
      mountainStepped,
      showMountainRoads,
    });
  }, [
    mapData,
    printSizeMm,
    renderStyle,
    colorPaletteId,
    filamentId,
    riverPaperId,
    frameId,
    heightScale,
    terrainExaggeration,
    includeBuildings,
    includeParks,
    includeParkings,
    includePlazas,
    includeWalls,
    includePiers,
    includePools,
    includePlatforms,
    includeSilos,
    includeRoofColors,
    includeMainRoads,
    includeFootways,
    includeBridges,
    includeRailways,
    includePitches,
    includePitchLines,
    cutoutRivers,
    riverMode,
    baseThicknessMm,
    includeParkTrees,
    includeBoulevardTrees,
    treeDensity,
    treeScale,
    includeWindows,
    includeWindowsInStl,
    windowMinHeightM,
    windowScale,
    windowDepthMm,
    includeRoofDetails,
    nozzleMm,
    enhanceRoofs,
    enhanceLandmarks,
    includePlaque,
    includeFrameInStl,
    plaqueTitle,
    plaqueSubtitle,
    markerPos,
    investorMode,
    plannedBuildings,
    ledEnabled,
    ledPresetId,
    ledIntensity,
    mapMode,
    mountainPaletteId,
    mountainContours,
    mountainStepped,
    showMountainRoads,
    landmarkRev,
  ]);

  useEffect(() => {
    if (!mapData || mapData.mode === 'mountain' || !enhanceLandmarks) return;
    const activeLms = findLandmarksInBounds(
      mapData.center.lat,
      mapData.center.lon,
      mapData.sizeMeters || 900,
      mapData.bearingDeg || 0
    );
    if (!activeLms.some((lm) => lm.stlUrl)) return;
    loadLandmarkGeometries(activeLms).then((cnt) => {
      if (cnt > 0) setLandmarkRev((v) => v + 1);
    });
  }, [mapData, enhanceLandmarks]);

  function handleSwitchMapMode(nextMode) {
    if (nextMode === mapMode) return;
    setMapMode(nextMode);
    setMarkerPos(null);
    setPlacingMarker(false);
    setSearchQuery('');
    setSearchResults([]);
    if (nextMode === 'mountain') {
      const firstMtn = MOUNTAIN_PRESETS[0];
      setTerrainExaggeration(1.65);
      setCenter({ lat: firstMtn.lat, lon: firstMtn.lon });
      setSizeMeters(firstMtn.sizeMeters);
      setBearingDeg(0);
      generate3DModel(
        firstMtn.lat,
        firstMtn.lon,
        firstMtn.sizeMeters,
        { title: firstMtn.title, subtitle: firstMtn.subtitle },
        'mountain',
        0
      );
    } else {
      setTerrainExaggeration(0.55);
      setCenter({ lat: INITIAL_PRESET.lat, lon: INITIAL_PRESET.lon });
      setSizeMeters(INITIAL_PRESET.sizeMeters);
      setBearingDeg(0);
      generate3DModel(
        INITIAL_PRESET.lat,
        INITIAL_PRESET.lon,
        INITIAL_PRESET.sizeMeters,
        { title: INITIAL_PRESET.title, subtitle: INITIAL_PRESET.subtitle },
        'city',
        0
      );
    }
  }

  function handleToggleInvestorMode(nextEnabled) {
    setInvestorMode(nextEnabled);
    if (nextEnabled) {
      setPlannedDrawerOpen(true);
    }
    if (mapMode !== 'mountain') {
      generate3DModel(center.lat, center.lon, sizeMeters, null, mapMode, bearingDeg, {
        includeConstruction: nextEnabled,
      });
    }
  }

  function handleAddPlannedBuilding(e) {
    if (e?.preventDefault) e.preventDefault();
    setPlannedError('');
    const parseNum = (v) => Number(String(v ?? '').trim().replace(',', '.'));
    const lat = String(plannedDraft.lat).trim() ? parseNum(plannedDraft.lat) : center.lat;
    const lon = String(plannedDraft.lon).trim() ? parseNum(plannedDraft.lon) : center.lon;
    const widthM = parseNum(plannedDraft.widthM);
    const depthM = parseNum(plannedDraft.depthM);
    const heightM = parseNum(plannedDraft.heightM);
    const rotDeg = parseNum(plannedDraft.rotDeg || 0);

    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -85 || lat > 85 || lon < -180 || lon > 180) {
      setPlannedError('Unesi ispravne koordinate (lat / lon).');
      return;
    }
    if (!Number.isFinite(widthM) || widthM < 3 || widthM > 300 || !Number.isFinite(depthM) || depthM < 3 || depthM > 300) {
      setPlannedError('Širina i dubina moraju biti između 3 i 300 m.');
      return;
    }
    if (!Number.isFinite(heightM) || heightM < 3 || heightM > 400) {
      setPlannedError('Visina mora biti između 3 i 400 m.');
      return;
    }
    if (!Number.isFinite(rotDeg) || rotDeg < -180 || rotDeg > 180) {
      setPlannedError('Rotacija mora biti između -180° i 180°.');
      return;
    }

    const entry = {
      id: `pb-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: String(plannedDraft.name || 'Buduća zgrada').trim() || 'Buduća zgrada',
      lat,
      lon,
      widthM,
      depthM,
      heightM,
      rotDeg,
    };
    setPlannedBuildings((prev) => [...prev, entry]);
    if (!investorMode) {
      setInvestorMode(true);
    }
  }

  function handleRemovePlannedBuilding(id) {
    setPlannedBuildings((prev) => prev.filter((item) => item.id !== id));
  }

  function handleToggleLed(checked) {
    setLedEnabled(checked);
    // Automatically switch to evening mood when enabling LED so the halo & backlit river immediately pop
    setEveningMood(checked);
  }

  function handleSelectPreset(preset) {
    setCenter({ lat: preset.lat, lon: preset.lon });
    setSizeMeters(preset.sizeMeters);
    setBearingDeg(0);
    setMarkerPos(null);
    setPlacingMarker(false);
    setSearchQuery('');
    setSearchResults([]);
    generate3DModel(
      preset.lat,
      preset.lon,
      preset.sizeMeters,
      {
        title: preset.title,
        subtitle: preset.subtitle,
      },
      mapMode,
      0
    );
  }

  function handleSelectSearchResult(item) {
    setCenter({ lat: item.lat, lon: item.lon });
    setSearchQuery(item.name);
    setSearchResults([]);
    setMarkerPos(null);
    generate3DModel(item.lat, item.lon, sizeMeters, {
      title: item.name.toUpperCase(),
      subtitle: (item.country || '').toUpperCase(),
    });
  }

  function handleSelectLightingPreset(presetId) {
    setLightingId(presetId);
    const presetAngles = {
      gallery: [-48, 31],
      golden: [68, 22],
      museum: [20, 68],
      dramatic: [-55, 20],
    };
    const [az, el] = presetAngles[presetId] || [-42, 42];
    setSunAzimuth(az);
    setSunElevation(el);
  }

  function handleChangeCameraView(view) {
    if (view === 'hero') {
      setStaging('tabletop');
      if (sceneStyle === 'galleryWall') setSceneStyle('deskCoffee');
    } else if (view === 'wall') {
      setStaging('wall');
      setSceneStyle('galleryWall');
    } else if (view === 'top') {
      setStaging('topdown');
      if (sceneStyle === 'galleryWall') setSceneStyle('deskCoffee');
    }
    viewportRef.current?.setCameraView(view);
  }

  async function handleCaptureRender(openModal = true) {
    if (!builtModel || !viewportRef.current) return null;
    if (viewMode === 'map') {
      setViewMode('3d');
      await new Promise((r) => setTimeout(r, 150));
    }
    setCapturingRender(true);
    setRtProgress('');
    try {
      const coords = `${Math.abs(center.lat).toFixed(4)}°${center.lat >= 0 ? 'N' : 'S'}  ${Math.abs(center.lon).toFixed(4)}°${center.lon >= 0 ? 'E' : 'W'}`;
      const filName = FILAMENT_COLORS[filamentId]?.name?.split('(')[0]?.trim() || 'PLA';
      const ledSuffix = ledEnabled ? `  ·  LED ${LED_PRESETS[ledPresetId]?.name || ''}` : '';
      const render = await viewportRef.current.captureStudioRender({
        width: isMobile ? 1280 : 1920,
        height: isMobile ? 960 : 1440,
        supersample: isMobile ? 1.0 : 1.5,
        useRayTracing,
        rtSamples: isMobile ? 12 : 28,
        onRtProgress: (s, t) => setRtProgress(`Ray-Tracing ${s}/${t}`),
        caption: plaqueTitle || '3D MODEL',
        subtitle: `${plaqueSubtitle ? `${plaqueSubtitle}  ·  ` : ''}${coords}  ·  ${filName}${ledSuffix}`,
      });
      setLastRender(render);
      if (openModal) setShowRenderModal(true);
      return render;
    } finally {
      setCapturingRender(false);
      setRtProgress('');
    }
  }

  async function handleStartAssembly({ recordVideo = false } = {}) {
    if (!builtModel || !viewportRef.current) return;
    if (viewMode === 'map') {
      setViewMode('3d');
      await new Promise((r) => setTimeout(r, 150));
    }
    const slug = (plaqueTitle || 'maketa-3d').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    viewportRef.current?.startAssemblyAnimation({
      recordVideo,
      filename: `${slug}-sastavljanje-3d.webm`,
      onUpdate: (st) => setAssemblyState(st),
      onComplete: () => setAssemblyState(null),
    });
  }

  function handleStopAssembly() {
    viewportRef.current?.stopAssemblyAnimation();
    setAssemblyState(null);
  }

  function handleDownloadPng() {
    if (!lastRender) return;
    const slug = (plaqueTitle || 'render').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const a = document.createElement('a');
    a.href = lastRender.dataUrl;
    a.download = `${slug}-studio-render.png`;
    a.click();
  }

  function handleDownloadStlDirect() {
    if (!builtModel?.printMesh) return;
    const { blob } = exportPrintReadySTL(builtModel.printMesh);
    const url = URL.createObjectURL(blob);
    const slug = (plaqueTitle || 'model').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-${printSizeMm}mm-print-ready.stl`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function handleDownloadBambu3mf() {
    if (!builtModel?.printMesh || exporting3mf) return;
    setExporting3mf(true);
    try {
      await new Promise((r) => setTimeout(r, 24));
      const slug = (plaqueTitle || 'maketa-reljef')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'maketa-reljef';
      const filamentHex = FILAMENT_COLORS[filamentId]?.color || '#FFFFFF';
      const { blob } = exportBambuProject3MF(builtModel.printMesh, {
        modelName: `${slug}-${printSizeMm}mm`,
        nozzleMm,
        layerPresetId: bambuLayerId,
        filamentHex,
        enableSupport: bambuTreeSupport,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-${printSizeMm}mm-bambu-a1.3mf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally {
      setExporting3mf(false);
    }
  }

  async function handleDownloadFrame3mf() {
    if (exportingFrame3mf) return;
    setExportingFrame3mf(true);
    try {
      await new Promise((r) => setTimeout(r, 24));
      const { mesh } = buildPrintableFrameMesh({ innerSizeMm: 180 });
      const { blob } = exportBambuProject3MF(mesh, {
        modelName: 'maketa-ram-18x18',
        nozzleMm: 0.4,
        layerPresetId: '0.20',
        filamentHex: '#1E1D1B',
        wallGenerator: 'arachne',
        sparseInfillPattern: 'gyroid',
        sparseInfillDensity: '15%',
        topShellLayers: 4,
        bottomShellLayers: 3,
        wallLoops: 3,
        enableSupport: false,
        brimType: 'no_brim',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'maketa-ram-18x18-bambu-a1.3mf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally {
      setExportingFrame3mf(false);
    }
  }

  async function handleDownloadLedFrame3mf() {
    if (exportingLedFrame3mf) return;
    setExportingLedFrame3mf(true);
    try {
      await new Promise((r) => setTimeout(r, 24));
      const { mesh } = buildPrintableLedFrameMesh({ innerSizeMm: 180 });
      const { blob } = exportBambuProject3MF(mesh, {
        modelName: 'maketa-ram-18x18-led',
        nozzleMm: 0.4,
        layerPresetId: '0.24',
        filamentHex: '#1E1D1B',
        wallGenerator: 'arachne',
        sparseInfillPattern: 'lightning',
        sparseInfillDensity: '10%',
        topShellLayers: 3,
        bottomShellLayers: 2,
        wallLoops: 2,
        enableSupport: false,
        brimType: 'no_brim',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'maketa-ram-18x18-led-bambu-a1.3mf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally {
      setExportingLedFrame3mf(false);
    }
  }

  async function handleDownloadDiffuser3mf() {
    if (exportingDiffuser3mf) return;
    setExportingDiffuser3mf(true);
    try {
      await new Promise((r) => setTimeout(r, 24));
      const { mesh } = buildDiffuserPlateMesh({ innerSizeMm: 180 });
      const { blob } = exportBambuProject3MF(mesh, {
        modelName: 'maketa-difuzor-18x18-beli',
        nozzleMm: 0.4,
        layerPresetId: '0.20',
        filamentHex: '#FFFFFF',
        wallGenerator: 'arachne',
        sparseInfillPattern: 'gyroid',
        sparseInfillDensity: '10%',
        topShellLayers: 3,
        bottomShellLayers: 3,
        wallLoops: 2,
        enableSupport: false,
        brimType: 'no_brim',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'maketa-difuzor-18x18-beli-bambu-a1.3mf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally {
      setExportingDiffuser3mf(false);
    }
  }

  async function handleSendEmail(e) {
    e.preventDefault();
    setEmailError('');
    setEmailResult(null);

    if (!builtModel?.printMesh) {
      setEmailError('Prvo generišite 3D model lokacije.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Unesite ispravnu email adresu.');
      return;
    }

    setSendingEmail(true);
    try {
      let renderObj = lastRender;
      if (!renderObj && viewportRef.current) {
        renderObj = await handleCaptureRender(false);
      }

      const includeStl = emailFormat === 'both' || emailFormat === 'stl';
      const include3mf = emailFormat === 'both' || emailFormat === '3mf';

      const form = new FormData();
      form.append('email', email.trim());
      form.append('locationTitle', plaqueTitle || '3D Lokacija');
      form.append('subtitle', plaqueSubtitle || '');
      form.append('coordinates', `${center.lat.toFixed(5)}°, ${center.lon.toFixed(5)}°`);
      form.append('printSizeMm', String(printSizeMm));
      form.append('scaleText', builtModel.metrics.scaleText);
      form.append('triangleCount', String(builtModel.metrics.triangleCount));
      form.append('buildingCount', String(builtModel.metrics.renderedBuildings));

      if (include3mf) {
        const slug = (plaqueTitle || 'maketa-reljef')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'maketa-reljef';
        const filamentHex = FILAMENT_COLORS[filamentId]?.color || '#FFFFFF';
        const { blob: threemfBlob } = exportBambuProject3MF(builtModel.printMesh, {
          modelName: `${slug}-${printSizeMm}mm`,
          nozzleMm,
          layerPresetId: bambuLayerId,
          filamentHex,
          enableSupport: bambuTreeSupport,
        });
        form.append('threemf', threemfBlob, `${slug}-${printSizeMm}mm-bambu-a1.3mf`);
      }

      if (includeStl) {
        const { blob: stlBlob } = exportPrintReadySTL(builtModel.printMesh);
        if (typeof CompressionStream !== 'undefined') {
          const gzBlob = await new Response(
            stlBlob.stream().pipeThrough(new CompressionStream('gzip'))
          ).blob();
          form.append('stl', gzBlob, 'model.stl.gz');
          form.append('stlCompressed', 'gzip');
        } else {
          form.append('stl', stlBlob, 'model.stl');
        }
      }

      if (renderObj?.blob) {
        form.append('render', renderObj.blob, 'studio-render.png');
      }

      if (showCustomSmtp && customSmtp.host && customSmtp.user && customSmtp.pass) {
        form.append('customSmtp', JSON.stringify(customSmtp));
      }

      const res = await fetch('/api/send-email', {
        method: 'POST',
        body: form,
      });
      if (res.status === 413) {
        throw new Error(
          'Model prelazi Vercel limit od 4.5 MB za slanje na mejl. Preuzmi STL direktno dugmetom ispod ili isključi opciju "Uključi 3D prozore u STL" pa pošalji ponovo.'
        );
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Slanje mejla nije uspelo.');
      }
      setEmailResult(data);
    } catch (err) {
      setEmailError(err.message || 'Greška pri slanju 3D fajla na mejl.');
    } finally {
      setSendingEmail(false);
    }
  }

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div className="brand">
          <div className="brand-mark">M</div>
          <div>
            <div className="brand-title">
              MAKETA<span className="hide-on-mobile"> · Pro Studio</span>
            </div>
            <div className="brand-sub">Jednobojni 3D print · Izrezana reka (papir) · LED pozadinsko svetlo</div>
          </div>
        </div>

        <div className="view-switcher">
          <button
            className={`view-pill ${viewMode === 'map' ? 'active' : ''}`}
            onClick={() => setViewMode('map')}
          >
            <MapPin size={14} />
            Mapa Sveta
          </button>
          <button
            className={`view-pill ${viewMode === 'split' ? 'active' : ''}`}
            onClick={() => setViewMode('split')}
          >
            <Columns2 size={14} />
            Podeljeno
          </button>
          <button
            className={`view-pill ${viewMode === '3d' ? 'active' : ''}`}
            onClick={() => setViewMode('3d')}
          >
            <Box size={14} />
            3D Studio
          </button>
        </div>

        <div className="mobile-view-switcher" role="tablist" aria-label="Prikaz">
          <button
            type="button"
            className={`view-pill ${viewMode === 'map' ? 'active' : ''}`}
            onClick={() => {
              setViewMode('map');
              setMobileMenuOpen(false);
            }}
          >
            <MapPin size={13} />
            Mapa
          </button>
          <button
            type="button"
            className={`view-pill ${viewMode === '3d' ? 'active' : ''}`}
            onClick={() => {
              setViewMode('3d');
              setMobileMenuOpen(false);
            }}
          >
            <Box size={13} />
            3D
          </button>
        </div>

        <div className="header-actions">
          {onNavigate && (
            <button
              className="btn btn-secondary btn-sm studio-back-btn"
              onClick={() => onNavigate('/')}
              title="Nazad na prodavnicu"
              aria-label="Nazad na prodavnicu"
            >
              <ArrowLeft size={14} />
              <span className="hide-on-mobile">Prodavnica</span>
            </button>
          )}
          <button
            className={`btn btn-sm desktop-only-action ${mapMode === 'mountain' ? 'btn-accent' : 'btn-secondary'}`}
            onClick={() => handleSwitchMapMode(mapMode === 'mountain' ? 'city' : 'mountain')}
            title="Planinski i prirodni reljef velikih površina (2–40 km)"
          >
            <Mountain size={14} />
            {mapMode === 'mountain' ? 'Planinski mod' : 'Grad / Reljef'}
          </button>
          <button
            className={`btn btn-sm desktop-only-action ${ledEnabled ? 'btn-accent' : 'btn-secondary'}`}
            onClick={() => handleToggleLed(!ledEnabled)}
            title="Pozadinsko LED osvetljenje"
          >
            <Lightbulb size={14} />
            LED {ledEnabled ? 'ON' : 'OFF'}
          </button>
          <button
            className={`btn btn-sm desktop-only-action ${assemblyState?.playing ? 'btn-accent' : 'btn-secondary'}`}
            disabled={!builtModel}
            onClick={() =>
              assemblyState?.playing
                ? handleStopAssembly()
                : handleStartAssembly({ recordVideo: false })
            }
            title="Pusti 360° animaciju sastavljanja modela po slojevima"
          >
            {assemblyState?.playing ? <Square size={14} /> : <Play size={14} />}
            {assemblyState?.playing ? 'Zaustavi' : 'Animacija'}
          </button>
          <button
            className="btn btn-secondary btn-sm studio-render-header-btn"
            disabled={!builtModel || capturingRender}
            onClick={() => {
              setMobileMenuOpen(false);
              setMobileSheetOpen(false);
              handleCaptureRender(true);
            }}
            aria-label="Studio Render"
            title="Studio Render"
          >
            <Camera size={14} />
            <span className="hide-on-mobile">{capturingRender ? 'Render...' : 'Studio Render'}</span>
          </button>
          <button
            className="btn btn-accent btn-sm desktop-only-action"
            disabled={!builtModel || exporting3mf}
            onClick={handleDownloadBambu3mf}
            title="Preuzmi gotov Bambu Studio .3mf projekat sa Arachne + Lightning podešavanjima za A1"
          >
            <Download size={14} />
            {exporting3mf ? 'Pakujem .3mf...' : 'Bambu .3mf'}
          </button>
          <button
            className="btn btn-primary btn-sm desktop-only-action"
            onClick={() => {
              setActiveTab('render');
              if (viewMode === 'map') setViewMode('3d');
            }}
          >
            <Mail size={14} />
            Pošalji STL
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-more-btn"
            aria-label="Više opcija"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? <X size={16} /> : <MoreHorizontal size={16} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <>
            <div className="studio-menu-backdrop" onClick={() => setMobileMenuOpen(false)} />
            <div className="studio-mobile-menu">
              <button
                type="button"
                className="studio-menu-item"
                disabled={!builtModel || exporting3mf}
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleDownloadBambu3mf();
                }}
              >
                <Download size={15} />
                <span>{exporting3mf ? 'Pakujem .3mf...' : 'Preuzmi Bambu .3mf (A1)'}</span>
              </button>
              <button
                type="button"
                className="studio-menu-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setActiveTab('render');
                  setMobileSheetOpen(true);
                  if (viewMode === 'map') setViewMode('3d');
                }}
              >
                <Mail size={15} />
                <span>Pošalji STL na mejl</span>
              </button>
              <button
                type="button"
                className="studio-menu-item"
                disabled={!builtModel}
                onClick={() => {
                  setMobileMenuOpen(false);
                  setMobileSheetOpen(false);
                  if (viewMode === 'map') setViewMode('3d');
                  if (assemblyState?.playing) handleStopAssembly();
                  else handleStartAssembly({ recordVideo: false });
                }}
              >
                {assemblyState?.playing ? <Square size={15} /> : <Play size={15} />}
                <span>{assemblyState?.playing ? 'Zaustavi animaciju' : '360° Animacija gradnje'}</span>
              </button>
              <button
                type="button"
                className="studio-menu-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleToggleLed(!ledEnabled);
                }}
              >
                <Lightbulb size={15} />
                <span>LED osvetljenje: {ledEnabled ? 'UKLJUČENO' : 'ISKLJUČENO'}</span>
              </button>
              <button
                type="button"
                className="studio-menu-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleSwitchMapMode(mapMode === 'mountain' ? 'city' : 'mountain');
                }}
              >
                <Mountain size={15} />
                <span>{mapMode === 'mountain' ? 'Pređi na Grad / Reljef' : 'Pređi na Planinski mod'}</span>
              </button>
              {onNavigate && (
                <button
                  type="button"
                  className="studio-menu-item"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('/');
                  }}
                >
                  <ArrowLeft size={15} />
                  <span>Nazad na prodavnicu</span>
                </button>
              )}
            </div>
          </>
        )}
      </header>

      <div className="studio-body">
        {isMobile && mobileSheetOpen && (
          <div className="mobile-sheet-backdrop" onClick={() => setMobileSheetOpen(false)} />
        )}
        <aside className={`sidebar ${mobileSheetOpen ? 'mobile-open' : 'mobile-collapsed'}`}>
          <div className="sidebar-tabs">
            <button
              className={`sidebar-tab ${activeTab === 'location' && (!isMobile || mobileSheetOpen) ? 'active' : ''}`}
              onClick={() => {
                if (isMobile) {
                  if (mobileSheetOpen && activeTab === 'location') setMobileSheetOpen(false);
                  else {
                    setActiveTab('location');
                    setMobileSheetOpen(true);
                  }
                } else {
                  setActiveTab('location');
                }
              }}
            >
              <MapPin size={14} />
              <span className="hide-on-mobile">1. </span>Lokacija
            </button>
            <button
              className={`sidebar-tab ${activeTab === 'design' && (!isMobile || mobileSheetOpen) ? 'active' : ''}`}
              onClick={() => {
                if (isMobile) {
                  if (mobileSheetOpen && activeTab === 'design') setMobileSheetOpen(false);
                  else {
                    setActiveTab('design');
                    setMobileSheetOpen(true);
                  }
                } else {
                  setActiveTab('design');
                }
              }}
            >
              <Palette size={14} />
              <span className="hide-on-mobile">2. Filament &amp; LED</span>
              <span className="show-on-mobile">Dizajn</span>
            </button>
            <button
              className={`sidebar-tab ${activeTab === 'render' && (!isMobile || mobileSheetOpen) ? 'active' : ''}`}
              onClick={() => {
                if (isMobile) {
                  if (mobileSheetOpen && activeTab === 'render') setMobileSheetOpen(false);
                  else {
                    setActiveTab('render');
                    setMobileSheetOpen(true);
                  }
                } else {
                  setActiveTab('render');
                }
              }}
            >
              <Mail size={14} />
              <span className="hide-on-mobile">3. Render &amp; Mejl</span>
              <span className="show-on-mobile">Export</span>
            </button>
          </div>

          {isMobile && mobileSheetOpen && (
            <button
              type="button"
              className="mobile-sheet-handle"
              onClick={() => setMobileSheetOpen(false)}
              aria-label="Zatvori panel"
            >
              <span className="mobile-sheet-pill" />
              <span className="mobile-sheet-close-label">Sakrij kontrole</span>
            </button>
          )}

          <div className="sidebar-scroll">
            {/* TAB 1: LOCATION */}
            {activeTab === 'location' && (
              <>
                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <Mountain size={13} />
                      Režim 3D Mape
                    </span>
                  </div>
                  <div className="mode-switcher">
                    <button
                      className={`mode-btn ${mapMode === 'city' ? 'active' : ''}`}
                      onClick={() => handleSwitchMapMode('city')}
                    >
                      <Box size={13} />
                      Grad & Arhitektura
                    </button>
                    <button
                      className={`mode-btn ${mapMode === 'mountain' ? 'active' : ''}`}
                      onClick={() => handleSwitchMapMode('mountain')}
                    >
                      <Mountain size={13} />
                      Planina & Priroda
                    </button>
                  </div>
                  <div className="section-hint">
                    {mapMode === 'mountain'
                      ? 'Fokus na vrhovima, kanjonima, fjordovima i prirodi (2–40 km), bez urbanih zgrada i sitnih ulica.'
                      : 'Fokus na detaljnim 3D zgradama, krovovima, mostovima, parkovima i ulicama (350–2200 m).'}
                  </div>
                </div>

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <Search size={13} />
                      Pretraga bilo kog mesta na svetu
                    </span>
                  </div>

                  <div className="search-box">
                    <div className="search-input-wrap">
                      <Search size={15} color="#8a8378" />
                      <input
                        className="search-input"
                        type="text"
                        placeholder="Grad, adresa, planina, ostrvo... (npr. Kalemegdan)"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                    {(searchResults.length > 0 || searching) && (
                      <div className="search-dropdown">
                        {searching && (
                          <div style={{ padding: '10px 12px', fontSize: 12, color: '#8a8378' }}>
                            Pretraga lokacija...
                          </div>
                        )}
                        {searchResults.map((item) => (
                          <button
                            key={item.id}
                            className="search-result-item"
                            onClick={() => handleSelectSearchResult(item)}
                          >
                            <span className="search-result-name">{item.name}</span>
                            <span className="search-result-desc">{item.displayName}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="section-hint">
                    Ili dodirni direktno na mapi da precizno postaviš okvir isečka.
                  </div>
                </div>

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <MapPin size={13} />
                      Koordinate (Lat / Lon)
                    </span>
                    <button
                      type="button"
                      className="link-btn"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            `${center.lat.toFixed(5)}, ${center.lon.toFixed(5)}`
                          );
                          setCoordsCopied(true);
                          setTimeout(() => setCoordsCopied(false), 1800);
                        } catch {
                          // ignore clipboard errors
                        }
                      }}
                    >
                      <Copy size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {coordsCopied ? 'Kopirano!' : 'Kopiraj'}
                    </button>
                  </div>

                  <form
                    style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      setCoordError('');
                      const pasted = coordPaste.trim() ? parseCoordinatesInput(coordPaste) : null;
                      const lat = pasted ? pasted.lat : Number(String(latInput).replace(',', '.'));
                      const lon = pasted ? pasted.lon : Number(String(lonInput).replace(',', '.'));
                      if (
                        !Number.isFinite(lat) ||
                        !Number.isFinite(lon) ||
                        lat < -85 ||
                        lat > 85 ||
                        lon < -180 ||
                        lon > 180
                      ) {
                        setCoordError('Unesi ispravne koordinate (npr. 44.82150, 20.45150).');
                        return;
                      }
                      setCenter({ lat, lon });
                      setLatInput(lat.toFixed(5));
                      setLonInput(lon.toFixed(5));
                      setCoordPaste('');
                      generate3DModel(lat, lon, sizeMeters, null, mapMode, bearingDeg);
                    }}
                  >
                    <input
                      className="text-input"
                      type="text"
                      placeholder="Nalepi npr. 44.82150, 20.45150 ili Google Maps link"
                      value={coordPaste}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCoordPaste(val);
                        setCoordError('');
                        const parsed = parseCoordinatesInput(val);
                        if (parsed) {
                          setLatInput(parsed.lat.toFixed(5));
                          setLonInput(parsed.lon.toFixed(5));
                        }
                      }}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <label className="field" style={{ gap: 4 }}>
                        <span className="field-label">Lat (širina)</span>
                        <input
                          className="text-input"
                          type="text"
                          inputMode="decimal"
                          value={latInput}
                          onChange={(e) => {
                            setLatInput(e.target.value);
                            setCoordError('');
                          }}
                        />
                      </label>
                      <label className="field" style={{ gap: 4 }}>
                        <span className="field-label">Lon (dužina)</span>
                        <input
                          className="text-input"
                          type="text"
                          inputMode="decimal"
                          value={lonInput}
                          onChange={(e) => {
                            setLonInput(e.target.value);
                            setCoordError('');
                          }}
                        />
                      </label>
                    </div>
                    {coordError && <div className="alert-box alert-error">{coordError}</div>}
                    <button type="submit" className="btn btn-secondary btn-full btn-sm" disabled={loadingMap}>
                      <MapPin size={13} />
                      Idi na koordinate i generiši
                    </button>
                  </form>
                </div>

                {mapMode === 'mountain' ? (
                  <div className="panel-section">
                    <div className="section-header">
                      <span className="section-title">
                        <Mountain size={13} />
                        Planine, Kanjoni & Priroda ({MOUNTAIN_PRESETS.length})
                      </span>
                    </div>
                    <div className="preset-grid preset-grid-scroll">
                      {MOUNTAIN_PRESETS.map((p) => {
                        const isActive =
                          Math.abs(center.lat - p.lat) < 0.002 && Math.abs(center.lon - p.lon) < 0.002;
                        return (
                          <button
                            key={p.name}
                            className={`preset-chip ${isActive ? 'active' : ''}`}
                            onClick={() => handleSelectPreset(p)}
                          >
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="panel-section">
                    <div className="section-header">
                      <span className="section-title">
                        <Sparkles size={13} />
                        Znamenite lokacije ({visiblePresets.length})
                      </span>
                    </div>
                    <div className="preset-cat-bar">
                      {PRESET_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          className={`preset-cat-btn ${presetCategory === cat.id ? 'active' : ''}`}
                          onClick={() => setPresetCategory(cat.id)}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                    <div className="preset-grid preset-grid-scroll">
                      {visiblePresets.map((p) => {
                        const isActive =
                          Math.abs(center.lat - p.lat) < 0.0005 && Math.abs(center.lon - p.lon) < 0.0005;
                        return (
                          <button
                            key={p.name}
                            className={`preset-chip ${isActive ? 'active' : ''}`}
                            onClick={() => handleSelectPreset(p)}
                          >
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <Layers size={13} />
                      Područje isečka (Obuhvat)
                    </span>
                  </div>

                  <div className="field">
                    <div className="field-row">
                      <span className="field-label">Širina terena na mapi</span>
                      <span className="field-value">
                        {mapMode === 'mountain' || sizeMeters >= 2000
                          ? `${(sizeMeters / 1000).toFixed(1)} × ${(sizeMeters / 1000).toFixed(1)} km`
                          : `${sizeMeters} × ${sizeMeters} m`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={mapMode === 'mountain' ? '2000' : '350'}
                      max={mapMode === 'mountain' ? '40000' : '2200'}
                      step={mapMode === 'mountain' ? '500' : '50'}
                      value={sizeMeters}
                      onChange={(e) => setSizeMeters(Number(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <div className="field-row">
                      <span className="field-label">Rotacija isečka (ugao okvira)</span>
                      <span className="field-value">
                        {bearingDeg > 0 ? `+${bearingDeg}°` : `${bearingDeg}°`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      step="1"
                      value={bearingDeg}
                      onChange={(e) => setBearingDeg(Number(e.target.value))}
                    />
                    <div className="preset-grid" style={{ marginTop: 6 }}>
                      {[-45, -15, 0, 15, 45, 90].map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          className={`preset-chip ${bearingDeg === deg ? 'active' : ''}`}
                          onClick={() => setBearingDeg(deg)}
                        >
                          {deg > 0 ? `+${deg}°` : `${deg}°`}
                        </button>
                      ))}
                    </div>
                    <div className="section-hint" style={{ marginTop: 4 }}>
                      Narandžasta linija na mapi označava gornju ivicu rama.
                    </div>
                  </div>

                  <button
                    className="btn btn-primary btn-full"
                    disabled={loadingMap}
                    onClick={() =>
                      generate3DModel(center.lat, center.lon, sizeMeters, null, mapMode, bearingDeg)
                    }
                  >
                    <Box size={15} />
                    {loadingMap
                      ? 'Generisanje 3D modela...'
                      : mapMode === 'mountain'
                        ? 'Generiši 3D Planinski Reljef'
                        : 'Generiši 3D Objekat Izabranog Mesta'}
                  </button>

                  {mapError && <div className="alert-box alert-error">{mapError}</div>}

                  {mapData && !mapError && (
                    <div className="alert-box alert-info">
                      <div>
                        <strong>{mapData.stats.source || 'OpenStreetMap'}</strong>
                      </div>
                      <div style={{ marginTop: 3 }}>
                        {mapData.mode === 'mountain' ? (
                          <>
                            DEM mreža <strong>{mapData.stats.elevationGrid || '144×144'}</strong> · visinska razlika{' '}
                            <strong>{mapData.stats.elevationRangeMeters} m</strong> ·{' '}
                            <strong>{mapData.stats.waterFeatures}</strong> jezera/reka.
                          </>
                        ) : (
                          <>
                            <strong>{mapData.stats.buildings}</strong> zgrada · <strong>{mapData.stats.roads}</strong> ulica ·{' '}
                            <strong>{mapData.stats.waterFeatures}</strong> vodenih površina · teren{' '}
                            <strong>{mapData.stats.elevationGrid || '64×64'}</strong> ({mapData.stats.elevationRangeMeters} m reljefa).
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 2: MONOCHROME FILAMENT, PAPER RIVER, FRAME & LED */}
            {activeTab === 'design' && (
              <>
                {mapMode !== 'mountain' && (
                  <div className="panel-section">
                    <div className="section-header">
                      <span className="section-title">
                        <Sparkles size={13} />
                        Investitor mod (objekti u izgradnji)
                      </span>
                    </div>
                    <label className="toggle-row">
                      <span>Prikaži objekte u izgradnji u zlatnoj boji</span>
                      <input
                        type="checkbox"
                        checked={investorMode}
                        onChange={(e) => handleToggleInvestorMode(e.target.checked)}
                      />
                    </label>
                    {investorMode && builtModel?.metrics && (
                      <div className="section-hint" style={{ marginTop: 4 }}>
                        U izgradnji: <strong>{builtModel.metrics.constructionBuildingsCount || 0}</strong> · Buduće kule:{' '}
                        <strong>{builtModel.metrics.plannedBuildingsCount || 0}</strong>
                      </div>
                    )}
                    <button
                      type="button"
                      className={`btn btn-sm btn-full ${plannedDrawerOpen ? 'btn-accent' : 'btn-secondary'}`}
                      style={{ marginTop: 6 }}
                      onClick={() => setPlannedDrawerOpen((v) => !v)}
                    >
                      <Box size={13} />
                      {plannedDrawerOpen
                        ? 'Sakrij: Dodaj buduću zgradu (Investitor)'
                        : 'Dodaj buduću zgradu (Investitor)'}
                    </button>

                    {plannedDrawerOpen && (
                      <form
                        onSubmit={handleAddPlannedBuilding}
                        style={{
                          marginTop: 8,
                          padding: 10,
                          borderRadius: 8,
                          background: '#faf8f4',
                          border: '1px solid #e4ddd0',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="field-label" style={{ margin: 0 }}>Parametri budućeg objekta</span>
                          <button
                            type="button"
                            className="link-btn"
                            style={{ fontSize: 11 }}
                            onClick={() =>
                              setPlannedDraft((prev) => ({
                                ...prev,
                                lat: center.lat.toFixed(5),
                                lon: center.lon.toFixed(5),
                              }))
                            }
                          >
                            Postavi na centar
                          </button>
                        </div>
                        <input
                          className="text-input"
                          type="text"
                          placeholder="Naziv (npr. Kula B)"
                          value={plannedDraft.name}
                          onChange={(e) => setPlannedDraft((p) => ({ ...p, name: e.target.value }))}
                        />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                          <label className="field" style={{ gap: 2 }}>
                            <span className="field-label">Lat</span>
                            <input
                              className="text-input"
                              type="text"
                              inputMode="decimal"
                              placeholder={center.lat.toFixed(5)}
                              value={plannedDraft.lat}
                              onChange={(e) => setPlannedDraft((p) => ({ ...p, lat: e.target.value }))}
                            />
                          </label>
                          <label className="field" style={{ gap: 2 }}>
                            <span className="field-label">Lon</span>
                            <input
                              className="text-input"
                              type="text"
                              inputMode="decimal"
                              placeholder={center.lon.toFixed(5)}
                              value={plannedDraft.lon}
                              onChange={(e) => setPlannedDraft((p) => ({ ...p, lon: e.target.value }))}
                            />
                          </label>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                          <label className="field" style={{ gap: 2 }}>
                            <span className="field-label">Širina (m)</span>
                            <input
                              className="text-input"
                              type="text"
                              inputMode="decimal"
                              value={plannedDraft.widthM}
                              onChange={(e) => setPlannedDraft((p) => ({ ...p, widthM: e.target.value }))}
                            />
                          </label>
                          <label className="field" style={{ gap: 2 }}>
                            <span className="field-label">Dubina (m)</span>
                            <input
                              className="text-input"
                              type="text"
                              inputMode="decimal"
                              value={plannedDraft.depthM}
                              onChange={(e) => setPlannedDraft((p) => ({ ...p, depthM: e.target.value }))}
                            />
                          </label>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                          <label className="field" style={{ gap: 2 }}>
                            <span className="field-label">Visina (m)</span>
                            <input
                              className="text-input"
                              type="text"
                              inputMode="decimal"
                              value={plannedDraft.heightM}
                              onChange={(e) => setPlannedDraft((p) => ({ ...p, heightM: e.target.value }))}
                            />
                          </label>
                          <label className="field" style={{ gap: 2 }}>
                            <span className="field-label">Rotacija (°)</span>
                            <input
                              className="text-input"
                              type="text"
                              inputMode="decimal"
                              value={plannedDraft.rotDeg}
                              onChange={(e) => setPlannedDraft((p) => ({ ...p, rotDeg: e.target.value }))}
                            />
                          </label>
                        </div>
                        {plannedError && <div className="alert-box alert-error">{plannedError}</div>}
                        <button type="submit" className="btn btn-primary btn-sm btn-full">
                          Dodaj
                        </button>
                        {plannedBuildings.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2 }}>
                            {plannedBuildings.map((pb) => (
                              <div
                                key={pb.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 6,
                                  padding: '6px 8px',
                                  borderRadius: 6,
                                  background: '#ffffff',
                                  border: '1px solid #e4ddd0',
                                  fontSize: 11.5,
                                }}
                              >
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div style={{ fontWeight: 600, color: '#1b1a17' }}>{pb.name}</div>
                                  <div style={{ color: '#7a746b', fontSize: 10.5 }}>
                                    {pb.widthM}×{pb.depthM}×{pb.heightM} m · {pb.rotDeg}°
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemovePlannedBuilding(pb.id)}
                                  title="Ukloni zgradu"
                                  aria-label={`Ukloni ${pb.name}`}
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    color: '#8a8378',
                                    cursor: 'pointer',
                                    padding: 4,
                                    display: 'inline-flex',
                                  }}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </form>
                    )}
                  </div>
                )}

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <Palette size={13} />
                      Stil Rendera & Boja 3D Filamenta
                    </span>
                  </div>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <span className="field-label">Profil dizne (1:1 sa STL-om)</span>
                    <div className="frame-grid">
                      <button
                        className={`frame-card ${nozzleMm >= 0.35 ? 'active' : ''}`}
                        onClick={() => {
                          setNozzleMm(0.4);
                          setIncludeWindows(false);
                          setIncludeWindowsInStl(false);
                          setIncludeRoofDetails(false);
                          setIncludeFootways(true);
                          setIncludeRailways(true);
                        }}
                      >
                        <span>0.4 mm Standard</span>
                      </button>
                      <button
                        className={`frame-card ${nozzleMm < 0.35 ? 'active' : ''}`}
                        onClick={() => {
                          setNozzleMm(0.2);
                          setIncludeWindows(true);
                          setIncludeWindowsInStl(true);
                          setIncludeRoofDetails(true);
                          setIncludeFootways(true);
                          setIncludeRailways(true);
                          setWindowDepthMm(0.24);
                        }}
                      >
                        <span>0.2 mm HD</span>
                      </button>
                    </div>
                  </div>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <span className="field-label">Fasadni prozori</span>
                    <div className="frame-grid">
                      <button
                        type="button"
                        className={`frame-card ${includeWindows ? 'active' : ''}`}
                        onClick={() => {
                          setIncludeWindows(true);
                          setIncludeWindowsInStl(true);
                        }}
                      >
                        <span>Sa prozorima</span>
                      </button>
                      <button
                        type="button"
                        className={`frame-card ${!includeWindows ? 'active' : ''}`}
                        onClick={() => {
                          setIncludeWindows(false);
                          setIncludeWindowsInStl(false);
                        }}
                      >
                        <span>Bez prozora</span>
                      </button>
                    </div>
                  </div>
                  <div className="frame-grid">
                    <button
                      className={`frame-card ${renderStyle === 'monochrome' ? 'active' : ''}`}
                      onClick={() => setRenderStyle('monochrome')}
                    >
                      <span className="frame-swatch" style={{ background: '#f4f2ec' }} />
                      <span>Jednobojni PLA</span>
                    </button>
                    <button
                      className={`frame-card ${renderStyle === 'studioColor' ? 'active' : ''}`}
                      onClick={() => setRenderStyle('studioColor')}
                    >
                      <span
                        className="frame-swatch"
                        style={{ background: 'linear-gradient(135deg,#f4f2ec 45%,#4b9455 45%)' }}
                      />
                      <span>Studio Kolor</span>
                    </button>
                  </div>
                  <div className="section-hint">
                    {renderStyle === 'monochrome'
                      ? 'Jedna realna boja Matte PLA filamenta, render odgovara 1:1 jednobojnom otisku.'
                      : 'Multi-color prikaz sa porcelan zgradama, krovovima, reljefnim tlom i parkovima.'}
                  </div>
                  {renderStyle === 'studioColor' && mapMode !== 'mountain' && (
                    <div className="field" style={{ marginTop: 10 }}>
                      <span className="field-label">Paleta boja za 3D štampu</span>
                      <div className="theme-list">
                        {Object.values(COLOR_PALETTES).map((cp) => (
                          <button
                            key={cp.id}
                            className={`theme-option ${colorPaletteId === cp.id ? 'active' : ''}`}
                            onClick={() => setColorPaletteId(cp.id)}
                          >
                            <div>
                              <div style={{ fontSize: 12.5, fontWeight: 600 }}>{cp.name}</div>
                              <div style={{ fontSize: 11, color: '#7a746b' }}>{cp.description}</div>
                            </div>
                            <span
                              className="frame-swatch"
                              style={{ background: cp.swatch, width: 22, height: 22, borderRadius: '50%' }}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {renderStyle === 'monochrome' && (
                    <div className="theme-list">
                      {Object.values(FILAMENT_COLORS).map((f) => (
                        <button
                          key={f.id}
                          className={`theme-option ${filamentId === f.id ? 'active' : ''}`}
                          onClick={() => setFilamentId(f.id)}
                        >
                          <div>
                            <div style={{ fontSize: 12.5, fontWeight: 600 }}>{f.name}</div>
                            <div style={{ fontSize: 11, color: '#7a746b' }}>{f.description}</div>
                          </div>
                          <span
                            className="frame-swatch"
                            style={{ background: f.swatch, width: 22, height: 22, borderRadius: '50%' }}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">Reka: otvoren izrez do Z = 0 (plavi papir)</span>
                  </div>
                  <label className="toggle-row">
                    <span>Izreži reku skroz do podloge (0 mm štampe, plavi papir ispod)</span>
                    <input
                      type="checkbox"
                      checked={cutoutRivers}
                      onChange={(e) => setCutoutRivers(e.target.checked)}
                    />
                  </label>
                  {cutoutRivers && (
                    <>
                      <div className="field" style={{ marginTop: 8 }}>
                        <span className="field-label">Način štampe reke (za A1)</span>
                        <div className="frame-grid">
                          <button
                            type="button"
                            className={`frame-card ${riverMode === 'cutout' ? 'active' : ''}`}
                            onClick={() => setRiverMode('cutout')}
                          >
                            <span>Izrez za papir (Z=0)</span>
                          </button>
                          <button
                            type="button"
                            className={`frame-card ${riverMode === 'filamentSwap' ? 'active' : ''}`}
                            onClick={() => setRiverMode('filamentSwap')}
                          >
                            <span>Plava baza 0.6 mm</span>
                          </button>
                        </div>
                        {riverMode === 'filamentSwap' && (
                          <div className="section-hint" style={{ marginTop: 6 }}>
                            Prva 3–4 sloja (0.6 mm) u plavom PLA → dodaj <strong>Pause</strong> u Bambu Studiju na 0.8 mm → mat beli PLA odozgo. Sve izlazi iz 1 čvrstog komada!
                          </div>
                        )}
                      </div>
                      <div className="frame-grid">
                        {Object.values(RIVER_PAPER_COLORS).map((rp) => (
                          <button
                            key={rp.id}
                            className={`frame-card ${riverPaperId === rp.id ? 'active' : ''}`}
                            onClick={() => setRiverPaperId(rp.id)}
                          >
                            <span className="frame-swatch" style={{ background: rp.swatch }} />
                            <span>{rp.name}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {mapMode === 'mountain' && (
                  <div className="panel-section">
                    <div className="section-header">
                      <span className="section-title">
                        <Mountain size={13} />
                        Planinski reljef & Priroda
                      </span>
                    </div>

                    <div className="field">
                      <div className="field-row">
                        <span className="field-label">Izražajnost vrhova i kanjona</span>
                        <span className="field-value">{terrainExaggeration.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min="0.6"
                        max="3.5"
                        step="0.05"
                        value={terrainExaggeration}
                        onChange={(e) => setTerrainExaggeration(Number(e.target.value))}
                      />
                    </div>

                    {renderStyle === 'studioColor' && (
                      <>
                        <div className="field">
                          <span className="field-label">Paleta prirode</span>
                          <div className="theme-list">
                            {Object.values(MOUNTAIN_PALETTES).map((mp) => (
                              <button
                                key={mp.id}
                                className={`theme-option ${mountainPaletteId === mp.id ? 'active' : ''}`}
                                onClick={() => setMountainPaletteId(mp.id)}
                              >
                                <div>
                                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>{mp.name}</div>
                                  <div style={{ fontSize: 11, color: '#7a746b' }}>{mp.description}</div>
                                </div>
                                <span
                                  className="frame-swatch"
                                  style={{ background: mp.swatch, width: 22, height: 22, borderRadius: '50%' }}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        <label className="toggle-row">
                          <span>Topografske izohipse (linije nadmorske visine)</span>
                          <input
                            type="checkbox"
                            checked={mountainContours}
                            onChange={(e) => setMountainContours(e.target.checked)}
                          />
                        </label>
                      </>
                    )}

                    <label className="toggle-row">
                      <span>Stepenasti 3D reljef (fizički slojevi u STL-u)</span>
                      <input
                        type="checkbox"
                        checked={mountainStepped}
                        onChange={(e) => setMountainStepped(e.target.checked)}
                      />
                    </label>

                    <label className="toggle-row">
                      <span>Glavni putevi / planinski prevoji</span>
                      <input
                        type="checkbox"
                        checked={showMountainRoads}
                        onChange={(e) => setShowMountainRoads(e.target.checked)}
                      />
                    </label>

                    <label className="toggle-row">
                      <span>Pločica sa nazivom i koordinatama</span>
                      <input
                        type="checkbox"
                        checked={includePlaque}
                        onChange={(e) => setIncludePlaque(e.target.checked)}
                      />
                    </label>
                  </div>
                )}

                {mapMode !== 'mountain' && (
                  <>
                    <div className="panel-section">
                      <div className="section-header">
                        <span className="section-title">Slojevi saobraćaja i infrastrukture</span>
                        <button
                          type="button"
                          className="link-btn"
                          style={{ fontSize: 11 }}
                          onClick={enableAllCityLayers}
                        >
                          Uključi sve
                        </button>
                      </div>
                      <label className="toggle-row">
                        <span>Glavne i sporedne ulice{fmtCount(layerCounts?.roads)}</span>
                        <input
                          type="checkbox"
                          checked={includeMainRoads}
                          onChange={(e) => setIncludeMainRoads(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Mostovi sa stubovima i ogradom{fmtCount(layerCounts?.bridges)}</span>
                        <input
                          type="checkbox"
                          checked={includeBridges}
                          onChange={(e) => setIncludeBridges(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Pešačke staze u parkovima i dvorištima{fmtCount(layerCounts?.footways)}</span>
                        <input
                          type="checkbox"
                          checked={includeFootways}
                          onChange={(e) => setIncludeFootways(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Železničke pruge i tramvaj{fmtCount(layerCounts?.railways)}</span>
                        <input
                          type="checkbox"
                          checked={includeRailways}
                          onChange={(e) => setIncludeRailways(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Železnički peroni{fmtCount(layerCounts?.platforms)}</span>
                        <input
                          type="checkbox"
                          checked={includePlatforms}
                          onChange={(e) => setIncludePlatforms(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Otvoreni parkinzi{fmtCount(layerCounts?.parkings)}</span>
                        <input
                          type="checkbox"
                          checked={includeParkings}
                          onChange={(e) => setIncludeParkings(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Pristaništa, kejevi i brane{fmtCount(layerCounts?.piers)}</span>
                        <input
                          type="checkbox"
                          checked={includePiers}
                          onChange={(e) => setIncludePiers(e.target.checked)}
                        />
                      </label>
                    </div>

                    <div className="panel-section">
                      <div className="section-header">
                        <span className="section-title">Urbani i arhitektonski slojevi (OSM)</span>
                      </div>
                      <label className="toggle-row">
                        <span>Javni trgovi i pešački platoi{fmtCount(layerCounts?.plazas)}</span>
                        <input
                          type="checkbox"
                          checked={includePlazas}
                          onChange={(e) => setIncludePlazas(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Zidine tvrđava i potporni zidovi{fmtCount(layerCounts?.walls)}</span>
                        <input
                          type="checkbox"
                          checked={includeWalls}
                          onChange={(e) => setIncludeWalls(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Bazeni i fontane{fmtCount(layerCounts?.pools)}</span>
                        <input
                          type="checkbox"
                          checked={includePools}
                          onChange={(e) => setIncludePools(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Silosi, dimnjaci, vodotornjevi i svetionici{fmtCount(layerCounts?.silos)}</span>
                        <input
                          type="checkbox"
                          checked={includeSilos}
                          onChange={(e) => setIncludeSilos(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Sportski tereni (fudbal / tenis){fmtCount(layerCounts?.pitches)}</span>
                        <input
                          type="checkbox"
                          checked={includePitches}
                          onChange={(e) => setIncludePitches(e.target.checked)}
                        />
                      </label>
                      {includePitches && (
                        <label className="toggle-row" style={{ paddingLeft: 14, opacity: 0.9 }}>
                          <span>Linije na fudbalskim terenima</span>
                          <input
                            type="checkbox"
                            checked={includePitchLines}
                            onChange={(e) => setIncludePitchLines(e.target.checked)}
                          />
                        </label>
                      )}
                    </div>

                    <div className="panel-section">
                      <div className="section-header">
                        <span className="section-title">Drveće, Parkovi i Zelenilo</span>
                      </div>
                      <label className="toggle-row">
                        <span>Parkovi i zeleno tlo (tekstura šuma i parkova){fmtCount(layerCounts?.parks)}</span>
                        <input
                          type="checkbox"
                          checked={includeParks}
                          onChange={(e) => setIncludeParks(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Drveće u parkovima i šumama</span>
                        <input
                          type="checkbox"
                          checked={includeParkTrees}
                          onChange={(e) => setIncludeParkTrees(e.target.checked)}
                        />
                      </label>
                      <label className="toggle-row">
                        <span>Drvoredi duž bulevara</span>
                        <input
                          type="checkbox"
                          checked={includeBoulevardTrees}
                          onChange={(e) => setIncludeBoulevardTrees(e.target.checked)}
                        />
                      </label>
                      {(includeParkTrees || includeBoulevardTrees) && (
                        <>
                          <div className="field">
                            <div className="field-row">
                              <span className="field-label">Gustina (broj drveća)</span>
                              <span className="field-value">{Math.round(treeDensity * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min="0.2"
                              max="2.0"
                              step="0.1"
                              value={treeDensity}
                              onChange={(e) => setTreeDensity(Number(e.target.value))}
                            />
                          </div>
                          <div className="field">
                            <div className="field-row">
                              <span className="field-label">Veličina drveća</span>
                              <span className="field-value">{treeScale.toFixed(2)}×</span>
                            </div>
                            <input
                              type="range"
                              min="0.6"
                              max="1.6"
                              step="0.05"
                              value={treeScale}
                              onChange={(e) => setTreeScale(Number(e.target.value))}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <Lightbulb size={13} />
                      Pozadinsko LED Osvetljenje (LED trake)
                    </span>
                  </div>

                  <label className="toggle-row">
                    <span>Uključi LED trake iza rama i reke</span>
                    <input
                      type="checkbox"
                      checked={ledEnabled}
                      onChange={(e) => handleToggleLed(e.target.checked)}
                    />
                  </label>

                  <label className="toggle-row">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Moon size={13} /> Večernji ambijent studija
                    </span>
                    <input
                      type="checkbox"
                      checked={eveningMood}
                      onChange={(e) => setEveningMood(e.target.checked)}
                    />
                  </label>

                  {ledEnabled && (
                    <>
                      <div className="frame-grid">
                        {Object.values(LED_PRESETS).map((lp) => (
                          <button
                            key={lp.id}
                            className={`frame-card ${ledPresetId === lp.id ? 'active' : ''}`}
                            onClick={() => setLedPresetId(lp.id)}
                          >
                            <span
                              className="frame-swatch"
                              style={{
                                background: lp.swatch,
                                boxShadow: `0 0 10px ${lp.swatch}`,
                              }}
                            />
                            <span>{lp.name}</span>
                          </button>
                        ))}
                      </div>

                      <div className="field">
                        <div className="field-row">
                          <span className="field-label">Jačina LED trake</span>
                          <span className="field-value">{Math.round(ledIntensity * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min="0.4"
                          max="1.9"
                          step="0.05"
                          value={ledIntensity}
                          onChange={(e) => setLedIntensity(Number(e.target.value))}
                        />
                      </div>

                      <button
                        className="btn btn-secondary btn-sm btn-full"
                        onClick={() => {
                          if (viewMode === 'map') setViewMode('3d');
                          if (isMobile) setMobileSheetOpen(false);
                          handleChangeCameraView('wall');
                        }}
                      >
                        Prikaži na zidu sa LED oreolom
                      </button>
                    </>
                  )}
                </div>

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">Okvir / Ram & Veličina</span>
                  </div>
                  <div className="frame-grid">
                    {Object.values(FRAME_STYLES).map((f) => (
                      <button
                        key={f.id}
                        className={`frame-card ${frameId === f.id ? 'active' : ''}`}
                        onClick={() => setFrameId(f.id)}
                      >
                        <span className="frame-swatch" style={{ background: f.swatch }} />
                        <span>{f.name}</span>
                      </button>
                    ))}
                  </div>

                  <div className="size-grid">
                    {PRINT_SIZES_MM.map((s) => (
                      <button
                        key={s.mm}
                        className={`size-card ${printSizeMm === s.mm ? 'active' : ''}`}
                        onClick={() => setPrintSizeMm(s.mm)}
                      >
                        <div className="size-label">{s.label}</div>
                        <div className="size-note">{s.note}</div>
                      </button>
                    ))}
                  </div>

                  <label className="toggle-row">
                    <span>Uključi i ram u STL fajl (inače samo umetak za ram)</span>
                    <input
                      type="checkbox"
                      checked={includeFrameInStl}
                      onChange={(e) => setIncludeFrameInStl(e.target.checked)}
                    />
                  </label>

                  <div className="field" style={{ marginTop: 8 }}>
                    <div className="field-row">
                      <span className="field-label">Debljina podloge celog modela</span>
                      <span className="field-value">{baseThicknessMm.toFixed(1)} mm</span>
                    </div>
                    <input
                      type="range"
                      min="0.8"
                      max="4.5"
                      step="0.1"
                      value={baseThicknessMm}
                      onChange={(e) => setBaseThicknessMm(Number(e.target.value))}
                    />
                    <div className="section-hint">
                      Tanji model štedi filament i daje nižu, čistiju obalu reke iznad plavog papira.
                    </div>
                  </div>
                </div>

                {mapMode !== 'mountain' && (
                  <div className="panel-section">
                    <div className="section-header">
                      <span className="section-title">Zgrade, Prozori & Krovovi</span>
                    </div>

                  <div className="field">
                    <div className="field-row">
                      <span className="field-label">Naglašenost visine zgrada</span>
                      <span className="field-value">{heightScale.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="2.4"
                      step="0.05"
                      value={heightScale}
                      onChange={(e) => setHeightScale(Number(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <div className="field-row">
                      <span className="field-label">Reljef nadmorske visine</span>
                      <span className="field-value">{terrainExaggeration.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="2.8"
                      step="0.1"
                      value={terrainExaggeration}
                      onChange={(e) => setTerrainExaggeration(Number(e.target.value))}
                    />
                    <div className="frame-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 6 }}>
                      <button
                        type="button"
                        className={`frame-card ${terrainExaggeration === 0 ? 'active' : ''}`}
                        onClick={() => setTerrainExaggeration(0)}
                      >
                        <span>Ravan 0×</span>
                      </button>
                      <button
                        type="button"
                        className={`frame-card ${Math.abs(terrainExaggeration - 0.5) < 0.08 ? 'active' : ''}`}
                        onClick={() => setTerrainExaggeration(0.5)}
                      >
                        <span>Blag 0.5×</span>
                      </button>
                      <button
                        type="button"
                        className={`frame-card ${Math.abs(terrainExaggeration - 1.0) < 0.08 ? 'active' : ''}`}
                        onClick={() => setTerrainExaggeration(1.0)}
                      >
                        <span>Realan 1×</span>
                      </button>
                    </div>
                  </div>

                  <label className="toggle-row">
                    <span>3D Zgrade i objekti{fmtCount(layerCounts?.buildings)}</span>
                    <input
                      type="checkbox"
                      checked={includeBuildings}
                      onChange={(e) => setIncludeBuildings(e.target.checked)}
                    />
                  </label>

                  <label className="toggle-row">
                    <span>Prozori na fasadama</span>
                    <input
                      type="checkbox"
                      checked={includeWindows}
                      onChange={(e) => setIncludeWindows(e.target.checked)}
                    />
                  </label>
                  {includeWindows && (
                    <>
                      <label className="toggle-row">
                        <span>Uključi 3D prozore u STL (SLA / SLS / 0.2mm)</span>
                        <input
                          type="checkbox"
                          checked={includeWindowsInStl}
                          onChange={(e) => setIncludeWindowsInStl(e.target.checked)}
                        />
                      </label>

                      <div className="field">
                        <span className="field-label">Na koje zgrade idu prozori</span>
                        <select
                          className="text-input"
                          value={windowMinHeightM}
                          onChange={(e) => setWindowMinHeightM(Number(e.target.value))}
                        >
                          <option value={10.5}>Zgrade 3+ sprata (preporuka: čiste male kuće)</option>
                          <option value={6}>Sve zgrade (i manje kuće od 6 m+)</option>
                          <option value={16}>Samo visoke zgrade i kule (16 m+)</option>
                        </select>
                      </div>

                      <div className="field">
                        <div className="field-row">
                          <span className="field-label">Veličina / razmak prozora</span>
                          <span className="field-value">{windowScale.toFixed(2)}×</span>
                        </div>
                        <input
                          type="range"
                          min="0.7"
                          max="1.5"
                          step="0.05"
                          value={windowScale}
                          onChange={(e) => setWindowScale(Number(e.target.value))}
                        />
                      </div>

                      <div className="field">
                        <div className="field-row">
                          <span className="field-label">Dubina reljefa prozora</span>
                          <span className="field-value">{windowDepthMm.toFixed(2)} mm</span>
                        </div>
                        <input
                          type="range"
                          min="0.10"
                          max="0.34"
                          step="0.02"
                          value={windowDepthMm}
                          onChange={(e) => setWindowDepthMm(Number(e.target.value))}
                        />
                      </div>
                    </>
                  )}

                  <label className="toggle-row">
                    <span>Kosi krovovi na malim kućama</span>
                    <input
                      type="checkbox"
                      checked={enhanceRoofs}
                      onChange={(e) => setEnhanceRoofs(e.target.checked)}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Realne boje krovova iz OSM-a{fmtCount(layerCounts?.roofColors)}</span>
                    <input
                      type="checkbox"
                      checked={includeRoofColors}
                      onChange={(e) => setIncludeRoofColors(e.target.checked)}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Krovni detalji (parapeti & HVAC kućice)</span>
                    <input
                      type="checkbox"
                      checked={includeRoofDetails}
                      onChange={(e) => setIncludeRoofDetails(e.target.checked)}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Skulpturalni 3D modeli znamenitosti</span>
                    <input
                      type="checkbox"
                      checked={enhanceLandmarks}
                      onChange={(e) => setEnhanceLandmarks(e.target.checked)}
                    />
                  </label>
                    <label className="toggle-row">
                      <span>Pločica sa nazivom i koordinatama</span>
                      <input
                        type="checkbox"
                        checked={includePlaque}
                        onChange={(e) => setIncludePlaque(e.target.checked)}
                      />
                    </label>
                  </div>
                )}

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">Personalizacija (Pločica & Pin)</span>
                  </div>

                  <div className="field">
                    <span className="field-label">Naslov na pločici</span>
                    <input
                      className="text-input"
                      value={plaqueTitle}
                      onChange={(e) => setPlaqueTitle(e.target.value)}
                      placeholder="npr. BEOGRAD"
                    />
                  </div>

                  <div className="field">
                    <span className="field-label">Podnaslov / Datum / Posveta</span>
                    <input
                      className="text-input"
                      value={plaqueSubtitle}
                      onChange={(e) => setPlaqueSubtitle(e.target.value)}
                      placeholder="npr. NAŠ PRVI DOM · 2026"
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className={`btn btn-sm ${placingMarker ? 'btn-accent' : 'btn-secondary'}`}
                      style={{ flex: 1 }}
                      onClick={() => {
                        const next = !placingMarker;
                        setPlacingMarker(next);
                        if (next && viewMode === '3d') {
                          setViewMode(isMobile ? 'map' : 'split');
                        }
                        if (next && isMobile) {
                          setMobileSheetOpen(false);
                        }
                      }}
                    >
                      <MapPin size={14} />
                      {placingMarker ? 'Klikni na mapu...' : markerPos ? 'Pomeri 3D Pin' : 'Dodaj 3D Pin Marker'}
                    </button>
                    {markerPos && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setMarkerPos(null);
                          setPlacingMarker(false);
                        }}
                      >
                        Ukloni
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* TAB 3: STUDIO RENDER & EMAIL 3D PRINT */}
            {activeTab === 'render' && (
              <>
                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <Sun size={13} />
                      Studio Osvetljenje & Render
                    </span>
                  </div>

                  <div className="frame-grid">
                    {Object.values(LIGHTING_PRESETS).map((lp) => (
                      <button
                        key={lp.id}
                        className={`frame-card ${lightingId === lp.id ? 'active' : ''}`}
                        onClick={() => handleSelectLightingPreset(lp.id)}
                      >
                        <Sun size={14} />
                        <span>{lp.name}</span>
                      </button>
                    ))}
                  </div>

                  <div className="field">
                    <div className="field-row">
                      <span className="field-label">Ugao sunca (azimut)</span>
                      <span className="field-value">{sunAzimuth}°</span>
                    </div>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={sunAzimuth}
                      onChange={(e) => setSunAzimuth(Number(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <div className="field-row">
                      <span className="field-label">Visina svetla (dužina senki)</span>
                      <span className="field-value">{sunElevation}°</span>
                    </div>
                    <input
                      type="range"
                      min="14"
                      max="78"
                      value={sunElevation}
                      onChange={(e) => setSunElevation(Number(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <span className="field-label">Scena za Studio Render (okruženje)</span>
                    <div className="frame-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                      <button
                        type="button"
                        className={`frame-card ${sceneStyle === 'cleanDesk' ? 'active' : ''}`}
                        onClick={() => {
                          setSceneStyle('cleanDesk');
                          setStaging('tabletop');
                        }}
                      >
                        <span>Čist Galerijski Sto</span>
                      </button>
                      <button
                        type="button"
                        className={`frame-card ${sceneStyle === 'deskCoffee' ? 'active' : ''}`}
                        onClick={() => {
                          setSceneStyle('deskCoffee');
                          setStaging('tabletop');
                        }}
                      >
                        <span>Sto + Kafa & Sveska</span>
                      </button>
                      <button
                        type="button"
                        className={`frame-card ${sceneStyle === 'galleryWall' ? 'active' : ''}`}
                        onClick={() => {
                          setSceneStyle('galleryWall');
                          setStaging('wall');
                        }}
                      >
                        <span>Na Zidu (Galerija)</span>
                      </button>
                      <button
                        type="button"
                        className={`frame-card ${sceneStyle === 'cleanStudio' ? 'active' : ''}`}
                        onClick={() => {
                          setSceneStyle('cleanStudio');
                          setStaging('tabletop');
                        }}
                      >
                        <span>Čist Studio</span>
                      </button>
                    </div>
                  </div>

                  <label className="toggle-row">
                    <span>GPU Ray-Tracing (Monte Carlo Path Tracing)</span>
                    <input
                      type="checkbox"
                      checked={useRayTracing}
                      onChange={(e) => setUseRayTracing(e.target.checked)}
                    />
                  </label>

                  <button
                    className="btn btn-primary btn-full"
                    disabled={!builtModel || capturingRender}
                    onClick={() => handleCaptureRender(true)}
                  >
                    <Camera size={15} />
                    {capturingRender
                      ? rtProgress || 'Generišem HD Studio Render...'
                      : useRayTracing
                        ? 'Generiši GPU Ray-Traced Render (1920×1440)'
                        : 'Generiši HD Studio Render (1920×1440)'}
                  </button>

                  <div className="field" style={{ marginTop: 10 }}>
                    <span className="field-label">Animacija Sastavljanja (360°)</span>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${assemblyState?.playing ? 'btn-accent' : 'btn-secondary'}`}
                        disabled={!builtModel || capturingRender}
                        onClick={() =>
                          assemblyState?.playing
                            ? handleStopAssembly()
                            : handleStartAssembly({ recordVideo: false })
                        }
                      >
                        {assemblyState?.playing ? <Square size={13} /> : <Play size={13} />}
                        {assemblyState?.playing ? 'Zaustavi' : 'Pusti Animaciju'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={!builtModel || capturingRender || Boolean(assemblyState?.playing) || !canRecordVideo}
                        onClick={() => handleStartAssembly({ recordVideo: true })}
                        title={
                          canRecordVideo
                            ? 'Snimi kompletnu 360° animaciju u .webm video fajl'
                            : 'Browser ne podržava MediaRecorder snimanje'
                        }
                      >
                        <Video size={13} />
                        Snimi Video (.webm)
                      </button>
                    </div>
                  </div>

                  {lastRender && (
                    <div className="render-thumb-box">
                      <img
                        src={lastRender.dataUrl}
                        alt="Poslednji Studio Render"
                        style={{ cursor: 'pointer' }}
                        onClick={() => setShowRenderModal(true)}
                      />
                    </div>
                  )}
                </div>

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <Download size={13} />
                      Bambu Lab A1: gotov .3mf projekat
                    </span>
                  </div>

                  <p className="section-hint" style={{ margin: 0, lineHeight: 1.5 }}>
                    Direktno otvori u <strong>Bambu Studiju</strong> i klikni <strong>Slice plate → Print plate</strong>. Sva podešavanja su već upisana unutra.
                  </p>

                  <div className="field">
                    <span className="field-label">Visina sloja (dizna {nozzleMm >= 0.35 ? '0.4' : '0.2'} mm)</span>
                    <div
                      className="frame-grid"
                      style={{
                        gridTemplateColumns:
                          nozzleMm >= 0.35 ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)',
                      }}
                    >
                      {BAMBU_LAYER_PRESETS[nozzleMm >= 0.35 ? '0.4' : '0.2'].map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          className={`frame-card ${bambuLayerId === preset.id ? 'active' : ''}`}
                          onClick={() => setBambuLayerId(preset.id)}
                        >
                          <span>{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="toggle-row">
                    <span>Tree Support (samo za velike mostove / Geneks)</span>
                    <input
                      type="checkbox"
                      checked={bambuTreeSupport}
                      onChange={(e) => setBambuTreeSupport(e.target.checked)}
                    />
                  </label>

                  <div
                    style={{
                      fontSize: 11.5,
                      color: '#5a554c',
                      background: '#f5f2ec',
                      border: '1px solid #e4ddd0',
                      borderRadius: 8,
                      padding: '8px 10px',
                      lineHeight: 1.45,
                    }}
                  >
                    Bambu Lab A1 · {nozzleMm >= 0.35 ? '0.4' : '0.2'} mm · <strong>Arachne</strong> · <strong>Lightning 15%</strong> · Top {nozzleMm >= 0.35 ? '3' : '5'} / Bottom {nozzleMm >= 0.35 ? '2' : '4'} · {bambuTreeSupport ? <strong>Support: Tree</strong> : 'Support OFF'} · Bez brima
                  </div>

                  <button
                    type="button"
                    className="btn btn-accent btn-full"
                    disabled={!builtModel || exporting3mf}
                    onClick={handleDownloadBambu3mf}
                  >
                    <Download size={15} />
                    {exporting3mf
                      ? 'Pakujem Bambu .3mf projekat...'
                      : 'Preuzmi Bambu .3mf (spreman za Slice)'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary btn-full btn-sm"
                    disabled={!builtModel}
                    onClick={handleDownloadStlDirect}
                  >
                    <Download size={14} />
                    Preuzmi običan Binary .STL
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary btn-full btn-sm"
                    disabled={exportingFrame3mf}
                    onClick={handleDownloadFrame3mf}
                  >
                    <Download size={14} />
                    {exportingFrame3mf
                      ? 'Pripremam 3D ram...'
                      : 'Preuzmi 3D Ram za 18×18 cm (.3mf · Crni Mat PLA)'}
                  </button>
                  <div className="section-hint" style={{ marginTop: -2 }}>
                    205 × 205 × 16 mm · bez supporta · ugrađen zidni žleb i puna leđa.
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary btn-full btn-sm"
                    disabled={exportingLedFrame3mf}
                    onClick={handleDownloadLedFrame3mf}
                  >
                    <Download size={14} />
                    {exportingLedFrame3mf
                      ? 'Pripremam LED 3D ram...'
                      : 'Preuzmi 3D LED Ram za 18×18 cm (.3mf · mesto za traku + kabl)'}
                  </button>
                  <div className="section-hint" style={{ marginTop: -2 }}>
                    199 × 199 × 20 mm · brza štampa 0.24 mm · Lightning 10% · bez supporta.
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary btn-full btn-sm"
                    disabled={exportingDiffuser3mf}
                    onClick={handleDownloadDiffuser3mf}
                  >
                    <Download size={14} />
                    {exportingDiffuser3mf
                      ? 'Pripremam difuzor...'
                      : 'Preuzmi Belu Difuzornu Ploču 0.6 mm (.3mf · ~35 min)'}
                  </button>
                  <div className="section-hint" style={{ marginTop: -2 }}>
                    180.4 × 180.4 × 0.6 mm · Mat Beli PLA (3 sloja) · ravna podloga za papir.
                  </div>
                </div>

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <Mail size={13} />
                      Pošalji 3D Fajl (.3mf / .stl) na Mejl
                    </span>
                  </div>

                  <p className="section-hint" style={{ margin: 0, lineHeight: 1.5 }}>
                    Izaberi da li šalješ <strong>Bambu .3mf</strong> projekat (sa svim podešavanjima), <strong>Binary .STL</strong> ili <strong>oba fajla</strong> + studijski render.
                  </p>

                  <form onSubmit={handleSendEmail} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="field">
                      <span className="field-label">Format priloga</span>
                      <div className="frame-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                        <button
                          type="button"
                          className={`frame-card ${emailFormat === 'both' ? 'active' : ''}`}
                          onClick={() => setEmailFormat('both')}
                        >
                          <span>.3mf + .STL</span>
                        </button>
                        <button
                          type="button"
                          className={`frame-card ${emailFormat === '3mf' ? 'active' : ''}`}
                          onClick={() => setEmailFormat('3mf')}
                        >
                          <span>Samo .3mf</span>
                        </button>
                        <button
                          type="button"
                          className={`frame-card ${emailFormat === 'stl' ? 'active' : ''}`}
                          onClick={() => setEmailFormat('stl')}
                        >
                          <span>Samo .STL</span>
                        </button>
                      </div>
                    </div>

                    <div className="field">
                      <span className="field-label">Tvoja Email adresa</span>
                      <input
                        className="text-input"
                        type="email"
                        required
                        placeholder="ime@domen.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>

                    <div style={{ fontSize: 11.5, color: '#6b655c' }}>
                      Status servera:{' '}
                      {emailStatus.smtpConfigured ? (
                        <strong style={{ color: '#2b7a52' }}>Pravi SMTP aktivan ({emailStatus.host})</strong>
                      ) : (
                        <span>
                          Test Inbox mod (Ethereal preview) ili unesi svoj SMTP ispod / u <code>.env</code>.
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => setShowCustomSmtp((v) => !v)}
                    >
                      <Settings2 size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {showCustomSmtp ? 'Sakrij sopstvena SMTP podešavanja' : 'Podesi svoj SMTP (Gmail / Brevo / Custom)'}
                    </button>

                    {showCustomSmtp && (
                      <div className="smtp-details">
                        <input
                          className="text-input"
                          placeholder="SMTP Host (npr. smtp.gmail.com)"
                          value={customSmtp.host}
                          onChange={(e) => setCustomSmtp({ ...customSmtp, host: e.target.value })}
                        />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                          <input
                            className="text-input"
                            placeholder="Port (587)"
                            value={customSmtp.port}
                            onChange={(e) => setCustomSmtp({ ...customSmtp, port: e.target.value })}
                          />
                          <label className="toggle-row" style={{ paddingLeft: 4 }}>
                            <span>SSL (465)</span>
                            <input
                              type="checkbox"
                              checked={customSmtp.secure}
                              onChange={(e) => setCustomSmtp({ ...customSmtp, secure: e.target.checked })}
                            />
                          </label>
                        </div>
                        <input
                          className="text-input"
                          placeholder="SMTP Korisnik / Email"
                          value={customSmtp.user}
                          onChange={(e) => setCustomSmtp({ ...customSmtp, user: e.target.value })}
                        />
                        <input
                          className="text-input"
                          type="password"
                          placeholder="SMTP Lozinka / Gmail App Password"
                          value={customSmtp.pass}
                          onChange={(e) => setCustomSmtp({ ...customSmtp, pass: e.target.value })}
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      className="btn btn-accent btn-full"
                      disabled={sendingEmail || !builtModel}
                    >
                      <Send size={15} />
                      {sendingEmail
                        ? 'Pakujem fajlove i šaljem na mejl...'
                        : emailFormat === 'both'
                          ? 'Pošalji .3mf + .STL + Render na Mejl'
                          : emailFormat === '3mf'
                            ? 'Pošalji Bambu .3mf + Render na Mejl'
                            : 'Pošalji .STL + Render na Mejl'}
                    </button>
                  </form>

                  {emailError && <div className="alert-box alert-error">{emailError}</div>}

                  {emailResult && (
                    <div className="alert-box alert-success">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 4 }}>
                        <CheckCircle2 size={15} />
                        Mejl uspešno poslat!
                      </div>
                      {emailResult.threemfFilename && (
                        <div>
                          .3mf: <strong>{emailResult.threemfFilename}</strong> (
                          {(emailResult.threemfSizeBytes / (1024 * 1024)).toFixed(2)} MB)
                        </div>
                      )}
                      {emailResult.stlFilename && (
                        <div>
                          .STL: <strong>{emailResult.stlFilename}</strong> (
                          {(emailResult.stlSizeBytes / (1024 * 1024)).toFixed(2)} MB)
                        </div>
                      )}
                      {emailResult.previewUrl && (
                        <div style={{ marginTop: 8 }}>
                          <a
                            href={emailResult.previewUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              color: '#1c5c3c',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            Otvori poslati mejl u Ethereal inboxu <ExternalLink size={12} />
                          </a>
                        </div>
                      )}
                      {emailResult.savedThreemfUrl && (
                        <div style={{ marginTop: 6 }}>
                          <a
                            href={emailResult.savedThreemfUrl}
                            download={emailResult.threemfFilename}
                            style={{ color: '#1c5c3c', textDecoration: 'underline' }}
                          >
                            Preuzmi sačuvani .3mf sa servera
                          </a>
                        </div>
                      )}
                      {emailResult.savedStlUrl && (
                        <div style={{ marginTop: 6 }}>
                          <a
                            href={emailResult.savedStlUrl}
                            download={emailResult.stlFilename}
                            style={{ color: '#1c5c3c', textDecoration: 'underline' }}
                          >
                            Preuzmi sačuvani STL sa servera
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="panel-section">
                  <div className="section-header">
                    <span className="section-title">
                      <Users size={13} />
                      Newsletter Lista ({newsletterSubs.length})
                    </span>
                    <button
                      type="button"
                      className="link-btn"
                      disabled={newsletterLoading}
                      onClick={loadNewsletterSubscribers}
                      title="Osveži listu"
                    >
                      <RefreshCw size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {newsletterLoading ? 'Učitavam...' : 'Osveži'}
                    </button>
                  </div>

                  <p className="section-hint" style={{ margin: 0, lineHeight: 1.5 }}>
                    Privatna baza prijavljenih mejlova sa sajta (početna, futer i korpa).{' '}
                    {newsletterStorage && (
                      <span>
                        Skladište:{' '}
                        <strong>
                          {newsletterStorage === 'vercel-blob' ? 'Vercel Blob (privatno)' : 'Lokalni fajl'}
                        </strong>
                      </span>
                    )}
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={!newsletterSubs.length}
                      onClick={handleDownloadNewsletterCsv}
                    >
                      <Download size={13} />
                      Preuzmi CSV
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={!newsletterSubs.length}
                      onClick={handleCopyNewsletterEmails}
                    >
                      <Copy size={13} />
                      {newsletterCopied ? 'Kopirano!' : 'Kopiraj mejlove'}
                    </button>
                  </div>

                  {newsletterError && <div className="alert-box alert-error">{newsletterError}</div>}

                  {newsletterSubs.length === 0 ? (
                    <div
                      style={{
                        padding: '12px',
                        background: '#f5f2ec',
                        border: '1px solid #e4ddd0',
                        borderRadius: 8,
                        fontSize: 12,
                        color: '#6b655c',
                        textAlign: 'center',
                      }}
                    >
                      {newsletterLoading
                        ? 'Učitavam prijavljene mejlove...'
                        : 'Još nema prijavljenih email adresa.'}
                    </div>
                  ) : (
                    <div
                      style={{
                        maxHeight: 240,
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      {newsletterSubs.map((sub) => (
                        <div
                          key={sub.email}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '8px 10px',
                            background: '#faf8f4',
                            border: '1px solid #e4ddd0',
                            borderRadius: 6,
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                fontSize: 12,
                                fontWeight: 600,
                                color: '#1b1a17',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                              title={sub.email}
                            >
                              {sub.email}
                            </div>
                            <div style={{ fontSize: 10.5, color: '#7a746b', marginTop: 2 }}>
                              {sub.name ? `${sub.name} · ` : ''}
                              {sub.source || 'homepage'} ·{' '}
                              {sub.subscribedAt
                                ? new Date(sub.subscribedAt).toLocaleDateString('sr-RS')
                                : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveNewsletterSubscriber(sub.email)}
                            title="Ukloni iz liste"
                            aria-label={`Ukloni ${sub.email}`}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#8a8378',
                              cursor: 'pointer',
                              padding: 4,
                              display: 'inline-flex',
                              flexShrink: 0,
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </aside>

        <main className="stage-area">
          <MapSelector
            className={
              viewMode === 'split'
                ? 'split-left'
                : viewMode === 'map'
                  ? ''
                  : 'pane-hidden'
            }
            center={center}
            sizeMeters={sizeMeters}
            bearingDeg={bearingDeg}
            onSelectCenter={(next) => setCenter(next)}
            markerPos={markerPos}
            placingMarker={placingMarker}
            onPlaceMarker={(pos) => {
              setMarkerPos(pos);
              setPlacingMarker(false);
            }}
            onCancelPlacement={() => setPlacingMarker(false)}
          />

          <Viewport3D
            className={viewMode === '3d' || viewMode === 'split' ? '' : 'pane-hidden'}
            isVisible={viewMode === '3d' || viewMode === 'split'}
            ref={viewportRef}
            visualGroup={builtModel?.visualGroup || null}
            metrics={builtModel?.metrics || null}
            filamentId={filamentId}
            eveningMood={eveningMood}
            ledEnabled={ledEnabled}
            ledColor={LED_PRESETS[ledPresetId]?.color}
            sceneStyle={sceneStyle}
            lightingId={lightingId}
            sunAzimuth={sunAzimuth}
            sunElevation={sunElevation}
            staging={staging}
            onChangeCameraView={handleChangeCameraView}
            onQuickRender={() => handleCaptureRender(true)}
            assemblyState={assemblyState}
            onToggleAssembly={() =>
              assemblyState?.playing
                ? handleStopAssembly()
                : handleStartAssembly({ recordVideo: false })
            }
            isLoading={loadingMap}
            loadingMessage="Preuzimamo 3D geometriju mesta i teren..."
          />
        </main>
      </div>

      {showRenderModal && (
        <RenderModal
          renderData={lastRender}
          locationTitle={plaqueTitle}
          onClose={() => setShowRenderModal(false)}
          onDownloadPng={handleDownloadPng}
          onGoToEmail={() => {
            setShowRenderModal(false);
            setActiveTab('render');
          }}
        />
      )}
    </div>
  );
}
