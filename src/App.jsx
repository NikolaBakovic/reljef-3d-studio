import React, { useEffect, useRef, useState } from 'react';
import Navbar from './shop/Navbar.jsx';
import Footer from './shop/Footer.jsx';
import HomePage from './shop/HomePage.jsx';
import ConfiguratorPage from './shop/ConfiguratorPage.jsx';
import CartDrawer from './shop/CartDrawer.jsx';
import StudioApp from './shop/StudioApp.jsx';
import {
  AboutPage,
  ContactPage,
  OrderSuccessPage,
  ShippingPage,
  TermsPage,
} from './shop/InfoPages.jsx';
import { LED_PRESETS } from './engine/themes.js';
import { computeOptimalSettings } from './engine/shopConfig.js';
import { buildCityModel } from './engine/modelBuilder.js';
import { findLandmarksInBounds } from './engine/landmarks.js';
import { loadLandmarkGeometries } from './engine/stlLandmarkLoader.js';
import { StudioViewport } from './engine/studioRenderer.js';

function CaptureStage() {
  const hostRef = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lat = Number(params.get('lat') || 44.8215);
    const lon = Number(params.get('lon') || 20.4515);
    const sizeMeters = Number(params.get('size') || 850);
    const renderStyle = params.get('style') || 'studioColor';
    const colorPaletteId = params.get('palette') || 'alpineClassic';
    const filamentId = params.get('filament') || 'matteWhite';
    const frameId = params.get('frame') || 'black';
    const ledEnabled = params.get('led') === '1';
    const ledPresetId = params.get('ledPreset') || 'warm';
    const detailTier = params.get('detail') === 'standard' ? 'standard' : 'hd';
    const view = params.get('view') || 'hero';
    const rt = params.get('rt') === '1';
    const windowsOverride = params.get('windows');
    const title = params.get('title') || '';
    const subtitle = params.get('subtitle') || '';

    let studio = null;
    (async () => {
      try {
        const res = await fetch('/api/map-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat, lon, sizeMeters, mode: 'city' }),
        });
        const mapData = await res.json();
        if (!res.ok || !mapData?.center) throw new Error(mapData?.error || `HTTP ${res.status}`);
        const lms = findLandmarksInBounds(mapData.center.lat, mapData.center.lon, sizeMeters);
        if (lms.some((l) => l.stlUrl)) await loadLandmarkGeometries(lms);

        const tuned = computeOptimalSettings(mapData, { sizeMeters, printSizeMm: 240, detailTier });
        const ledHex = LED_PRESETS[ledPresetId]?.color || '#ffbe6b';
        const built = buildCityModel(mapData, {
          printSizeMm: 200,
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
          includePitchLines: false,
          cutoutRivers: true,
          riverDepthMm: tuned.riverDepthMm,
          includeParkTrees: true,
          includeBoulevardTrees: true,
          treeDensity: tuned.treeDensity,
          treeScale: tuned.treeScale,
          includeWindows: windowsOverride !== null ? windowsOverride === '1' : tuned.includeWindows,
          includeWindowsInStl: windowsOverride !== null ? windowsOverride === '1' : tuned.includeWindowsInStl,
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
          ledEnabled,
          ledPresetId,
          ledIntensity: 1.3,
        });

        studio = new StudioViewport(hostRef.current, { staticOnly: true });
        studio.setModel(built.visualGroup, built.metrics.outerWidthMm, built.metrics.outerDepthMm);
        studio.applyStudioEnvironment({
          filamentId,
          eveningMood: ledEnabled,
          ledEnabled,
          ledColor: ledHex,
        });

        if (view === 'ledWall') {
          studio.applySceneStyle('galleryWall');
          studio.applyStaging('wall', false);
          studio.camera.position.set(86, 136, 365);
          studio.controls.target.set(0, 125, 0);
        } else if (view === 'detail') {
          studio.applySceneStyle('cleanDesk');
          studio.applyStaging('tabletop', false);
          if (studio.lifestyleProps) studio.lifestyleProps.visible = false;
          studio.camera.position.set(96, 56, 114);
          studio.controls.target.set(0, 11, -2);
        } else {
          studio.applySceneStyle('cleanDesk');
          studio.applyStaging('tabletop', false);
          if (studio.lifestyleProps) studio.lifestyleProps.visible = false;
          studio.camera.position.set(174, 158, 226);
          studio.controls.target.set(0, 8, 0);
        }
        studio.controls.update();
        await new Promise((r) => setTimeout(r, 20));
        const cap = await studio.captureStudioRender({
          width: 960,
          height: 720,
          supersample: 1.25,
          useRayTracing: rt,
          rtSamples: 20,
          caption: title,
          subtitle,
        });
        window.__CAPTURE_DATA_URL = cap.dataUrl;
      } catch (err) {
        window.__CAPTURE_ERROR = err.message || String(err);
      }
    })();

    return () => {
      if (studio) studio.dispose();
    };
  }, []);

  return <div ref={hostRef} style={{ width: 1200, height: 900 }} />;
}

export default function App() {
  const isCaptureMode = new URLSearchParams(window.location.search).get('capture') === '1';
  const [route, setRoute] = useState(() => window.location.pathname || '/');
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderInfo, setOrderInfo] = useState(null);
  const [cartItems, setCartItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('reljef_cart_v1') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('reljef_cart_v1', JSON.stringify(cartItems));
    } catch {
      // ignore storage quota errors on large thumbnails
    }
  }, [cartItems]);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (isCaptureMode) {
    return <CaptureStage />;
  }

  function navigate(nextPath) {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectLocation(loc) {
    setSelectedLocation(loc);
    navigate('/konfigurator');
  }

  function handleAddToCart(item) {
    setCartItems((prev) => [...prev, item]);
    setCartOpen(true);
  }

  function handleRemoveItem(id) {
    setCartItems((prev) => prev.filter((it) => it.id !== id));
  }

  function handleClearCart() {
    setCartItems([]);
  }

  function handleOrderComplete(data) {
    setOrderInfo(data);
    navigate('/porudzbina-uspesna');
  }

  if (route === '/studio') {
    return <StudioApp onNavigate={navigate} />;
  }

  return (
    <div className="shop-root">
      <Navbar
        route={route}
        onNavigate={navigate}
        cartCount={cartItems.length}
        onOpenCart={() => setCartOpen(true)}
      />

      {route === '/konfigurator' ? (
        <ConfiguratorPage initialLocation={selectedLocation} onAddToCart={handleAddToCart} />
      ) : route === '/o-nama' ? (
        <AboutPage onNavigate={navigate} />
      ) : route === '/dostava' ? (
        <ShippingPage onNavigate={navigate} />
      ) : route === '/uslovi' ? (
        <TermsPage onNavigate={navigate} />
      ) : route === '/kontakt' ? (
        <ContactPage onNavigate={navigate} />
      ) : route === '/porudzbina-uspesna' ? (
        <OrderSuccessPage orderInfo={orderInfo} onNavigate={navigate} />
      ) : (
        <HomePage onNavigate={navigate} onSelectLocation={handleSelectLocation} />
      )}

      <Footer onNavigate={navigate} />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onOrderComplete={handleOrderComplete}
      />
    </div>
  );
}
