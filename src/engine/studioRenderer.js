import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FILAMENT_COLORS, LIGHTING_PRESETS } from './themes.js';
import { isHardwareGpuForPathTracing, renderPathTracedCanvas } from './raytraceRenderer.js';
import {
  createLifestylePropsGroup,
  createOakDeskTexture,
  createPlasterWallTexture,
} from './lifestyleProps.js';
import { AssemblyAnimator } from './assemblyAnimator.js';

export class StudioViewport {
  constructor(container, { staticOnly = false } = {}) {
    this.container = container;
    this.staticOnly = staticOnly;
    this.isMobile =
      typeof window !== 'undefined' &&
      (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ||
        window.innerWidth <= 980 ||
        Boolean(window.matchMedia?.('(pointer: coarse)').matches));
    this.maxDpr = this.isMobile ? 1.5 : 2;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e2ddd4');

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    this.camera = new THREE.PerspectiveCamera(34, width / height, 2, 3600);
    this.camera.position.set(195, 178, 245);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.16;
    pmrem.dispose();

    // Crisp architectural gallery sunlight with rich contact shadows & minimal flat fill
    this.ambientLight = new THREE.AmbientLight('#fffcf5', 0.10);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#ddeaff', '#b8a48c', 0.24);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6e8', 2.65);
    this.sunLight.position.set(-220, 175, 195);
    this.sunLight.castShadow = true;
    const shadowSize = staticOnly
      ? 2048
      : this.isMobile
        ? 1536
        : Math.min(4096, this.renderer.capabilities.maxTextureSize || 2048);
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 40;
    this.sunLight.shadow.camera.far = 1800;
    this.sunLight.shadow.radius = 2.0;
    const d = 165;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00018;
    this.sunLight.shadow.normalBias = 0.018;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight('#dce9ff', 0.24);
    this.fillLight.position.set(190, 140, -130);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#ffeed9', 0.22);
    this.rimLight.position.set(80, 105, -240);
    this.scene.add(this.rimLight);

    // Preload procedural oak desk & plaster wall textures
    this.oakDeskTex = createOakDeskTexture();
    this.plasterWallTex = createPlasterWallTexture();

    // Studio tabletop surface (switches cleanly between Oak Wood Desk and Clean Travertine Studio)
    const floorGeom = new THREE.PlaneGeometry(2400, 2400);
    floorGeom.rotateX(-Math.PI / 2);
    this.studioFloor = new THREE.Mesh(
      floorGeom,
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: this.oakDeskTex || null,
        roughness: 0.72,
        metalness: 0.02,
      })
    );
    this.studioFloor.position.y = -0.35;
    this.studioFloor.receiveShadow = true;
    this.scene.add(this.studioFloor);

    // Gallery wall plane (used in galleryWall staging)
    const wallGeom = new THREE.PlaneGeometry(2200, 1500);
    this.galleryWall = new THREE.Mesh(
      wallGeom,
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: this.plasterWallTex || null,
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    this.galleryWall.position.set(0, 125, -4);
    this.galleryWall.receiveShadow = true;
    this.galleryWall.visible = false;
    this.scene.add(this.galleryWall);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.rotateSpeed = this.isMobile ? 0.72 : 1.0;
    this.controls.zoomSpeed = this.isMobile ? 0.85 : 1.0;
    this.controls.panSpeed = this.isMobile ? 0.75 : 1.0;
    this.controls.screenSpacePanning = true;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.minDistance = 75;
    this.controls.maxDistance = 1650;
    this.controls.target.set(0, 8, 0);

    this.modelPivot = new THREE.Group();
    this.scene.add(this.modelPivot);

    // Realistic lifestyle staging props group (coffee mug, linen notebook, brass pen, succulent)
    this.outerWidthMm = 200;
    this.outerDepthMm = 220;
    this.lifestyleProps = createLifestylePropsGroup(this.outerWidthMm, this.outerDepthMm);
    this.scene.add(this.lifestyleProps);

    // Gently tuned GTAO Ambient Occlusion — crisp architectural contact shadows with ZERO dirty halos!
    this.composer = null;
    this.gtaoPass = null;
    try {
      const composer = new EffectComposer(this.renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr));
      composer.setSize(width, height);

      const renderPass = new RenderPass(this.scene, this.camera);
      composer.addPass(renderPass);

      const gtaoPass = new GTAOPass(this.scene, this.camera, width, height);
      gtaoPass.output = GTAOPass.OUTPUT.Default;
      gtaoPass.updateGtaoMaterial({
        radius: 3.6,
        distanceExponent: 1.5,
        thickness: 1.6,
        scale: 1.0,
        samples: this.isMobile ? 8 : 16,
        distanceFallOff: 1.0,
      });
      gtaoPass.updatePdMaterial({
        lumaPhi: 10,
        depthPhi: 2,
        normalPhi: 3,
        radius: 2.5,
        radiusExponent: 1,
        rings: 2,
        samples: this.isMobile ? 6 : 12,
      });
      gtaoPass.blendIntensity = 0.68;
      composer.addPass(gtaoPass);

      const outputPass = new OutputPass();
      composer.addPass(outputPass);

      this.composer = composer;
      this.gtaoPass = gtaoPass;
    } catch (err) {
      console.warn('GTAO composer unavailable, using direct WebGL renderer:', err.message);
      this.composer = null;
    }

    this.currentModel = null;
    this.staging = 'tabletop';
    this.sceneStyle = 'deskCoffee';
    this.sunAzimuthDeg = -48;
    this.sunElevationDeg = 31;
    this.lightingPresetId = 'gallery';
    this.filamentId = 'matteWhite';
    this.eveningMood = false;
    this.ledEnabled = false;
    this.ledColor = '#ffb65c';
    this.disposed = false;

    this.applySceneStyle('cleanDesk');
    this.assemblyAnimator = new AssemblyAnimator(this);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate = this.animate.bind(this);
    if (!staticOnly) {
      this.animate();
    }
  }

  handleResize() {
    if (this.disposed || !this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 10 || h < 10) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr));
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr));
      this.composer.setSize(w, h);
    }
  }

  setModel(visualGroup, outerWidthMm = 200, outerDepthMm = 220) {
    this.assemblyAnimator?.stop();
    if (this.currentModel) {
      this.modelPivot.remove(this.currentModel);
      this.disposeObject(this.currentModel);
    }
    this.currentModel = visualGroup;
    this.modelPivot.add(visualGroup);

    const prevWidth = this.outerWidthMm;
    // Reposition lifestyle props neatly outside larger/smaller frames so they never overlap
    if (
      Math.abs(outerWidthMm - this.outerWidthMm) > 2 ||
      Math.abs(outerDepthMm - this.outerDepthMm) > 2
    ) {
      this.outerWidthMm = outerWidthMm;
      this.outerDepthMm = outerDepthMm;
      if (this.lifestyleProps) {
        this.scene.remove(this.lifestyleProps);
        this.disposeObject(this.lifestyleProps);
      }
      this.lifestyleProps = createLifestylePropsGroup(outerWidthMm, outerDepthMm);
      this.lifestyleProps.visible = this.sceneStyle === 'deskCoffee' && this.staging !== 'wall';
      this.scene.add(this.lifestyleProps);
    }

    const d = Math.max(155, outerWidthMm * 0.82);
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.updateProjectionMatrix();

    this.applyStaging(this.staging, Math.abs(outerWidthMm - prevWidth) > 10);
  }

  applySceneStyle(style = 'deskCoffee') {
    this.sceneStyle = style;
    const fil = FILAMENT_COLORS[this.filamentId] || FILAMENT_COLORS.matteWhite;

    if (style === 'deskCoffee') {
      this.studioFloor.material.map = this.oakDeskTex || null;
      this.studioFloor.material.color.set(this.eveningMood ? '#6a6258' : '#ffffff');
      this.studioFloor.material.roughness = 0.72;
      this.studioFloor.material.needsUpdate = true;
      if (this.lifestyleProps) this.lifestyleProps.visible = true;
      this.applyStaging('tabletop', true);
    } else if (style === 'cleanDesk') {
      this.studioFloor.material.map = null;
      this.studioFloor.material.color.set(this.eveningMood ? '#1e2026' : '#ebe7df');
      this.studioFloor.material.roughness = 0.88;
      this.studioFloor.material.needsUpdate = true;
      if (this.lifestyleProps) this.lifestyleProps.visible = false;
      if (this.staging === 'wall') this.applyStaging('tabletop', true);
    } else if (style === 'galleryWall') {
      this.galleryWall.material.map = this.plasterWallTex || null;
      this.galleryWall.material.color.set(this.eveningMood ? '#23252b' : '#ffffff');
      this.galleryWall.material.needsUpdate = true;
      if (this.lifestyleProps) this.lifestyleProps.visible = false;
      this.applyStaging('wall', true);
    } else {
      // cleanStudio
      const bgHex = this.eveningMood ? fil.backdropEvening : fil.backdropDay;
      this.studioFloor.material.map = null;
      this.studioFloor.material.color.set(this.eveningMood ? '#1b1c20' : bgHex);
      this.studioFloor.material.roughness = 0.92;
      this.studioFloor.material.needsUpdate = true;
      if (this.lifestyleProps) this.lifestyleProps.visible = false;
      if (this.staging === 'wall') this.applyStaging('tabletop', true);
    }
  }

  applyStudioEnvironment({
    filamentId = this.filamentId,
    eveningMood = this.eveningMood,
    ledEnabled = this.ledEnabled,
    ledColor = this.ledColor,
  }) {
    this.filamentId = filamentId;
    this.eveningMood = eveningMood;
    this.ledEnabled = ledEnabled;
    if (ledColor) this.ledColor = ledColor;

    const fil = FILAMENT_COLORS[filamentId] || FILAMENT_COLORS.matteWhite;
    const bgHex = eveningMood ? fil.backdropEvening : '#e2ddd4';
    this.scene.background = new THREE.Color(bgHex);

    if (this.sceneStyle === 'deskCoffee') {
      this.studioFloor.material.map = this.oakDeskTex || null;
      this.studioFloor.material.color.set(eveningMood ? '#5b5349' : '#ffffff');
    } else if (this.sceneStyle === 'cleanDesk') {
      this.studioFloor.material.map = null;
      this.studioFloor.material.color.set(eveningMood ? '#1e2026' : '#ebe7df');
    } else {
      this.studioFloor.material.map = null;
      this.studioFloor.material.color.set(eveningMood ? '#1b1c20' : fil.backdropDay);
    }
    this.studioFloor.material.needsUpdate = true;

    this.galleryWall.material.color.set(eveningMood ? '#23252b' : '#ffffff');
    this.galleryWall.material.needsUpdate = true;

    if (this.gtaoPass) {
      this.gtaoPass.blendIntensity = eveningMood ? 0.34 : 0.68;
    }

    this.applyLighting(this.lightingPresetId, this.sunAzimuthDeg, this.sunElevationDeg);
    this.applyStaging(this.staging, false);
  }

  applyLighting(presetId, azimuthDeg = this.sunAzimuthDeg, elevationDeg = this.sunElevationDeg) {
    this.lightingPresetId = presetId;
    this.sunAzimuthDeg = azimuthDeg;
    this.sunElevationDeg = elevationDeg;

    const p = LIGHTING_PRESETS[presetId] || LIGHTING_PRESETS.gallery;
    const dim = this.eveningMood ? 0.32 : 1.0;

    if (this.ledEnabled) {
      // Sculptural grazing uplight from the bottom frame edge casting long upward shadows across every street & spire
      this.sunLight.color.set(this.ledColor || '#ffb65c');
      this.sunLight.intensity = 3.2;
      this.fillLight.color.set('#304364');
      this.fillLight.intensity = 0.22;
      this.rimLight.color.set('#9ab8e6');
      this.rimLight.intensity = 0.20;
      this.ambientLight.intensity = 0.06;
      this.hemiLight.intensity = 0.10;
      this.scene.environmentIntensity = 0.07;
      this.renderer.toneMappingExposure = 1.08;

      const wallY = Math.max(125, (this.outerDepthMm || 220) * 0.62);
      if (this.staging === 'wall') {
        this.sunLight.position.set(45, -185, 115);
        this.sunLight.target.position.set(0, wallY, 0);
      } else {
        this.sunLight.position.set(45, 78, 310);
        this.sunLight.target.position.set(0, 0, 0);
      }
      this.sunLight.target.updateMatrixWorld();
      return;
    }

    const wallY = Math.max(125, (this.outerDepthMm || 220) * 0.62);
    this.sunLight.color.set(p.sunColor);
    this.sunLight.intensity = p.sunIntensity * dim;
    this.fillLight.color.set(p.fillColor);
    this.fillLight.intensity = p.fillIntensity * dim;
    this.rimLight.color.set(p.rimColor);
    this.rimLight.intensity = p.rimIntensity * (this.eveningMood ? 0.45 : 1.0);
    this.ambientLight.intensity = p.ambientIntensity * (this.eveningMood ? 0.45 : 1.0);
    this.hemiLight.intensity = this.eveningMood ? 0.12 : 0.24;
    this.scene.environmentIntensity = this.eveningMood ? 0.08 : 0.16;
    this.renderer.toneMappingExposure = this.eveningMood ? 1.08 : p.exposure;
    this.sunLight.target.position.set(0, this.staging === 'wall' ? wallY : 0, 0);
    this.sunLight.target.updateMatrixWorld();

    const r = 340;
    const az = (azimuthDeg * Math.PI) / 180;
    const el = (elevationDeg * Math.PI) / 180;
    this.sunLight.position.set(
      r * Math.cos(el) * Math.sin(az),
      r * Math.sin(el),
      r * Math.cos(el) * Math.cos(az)
    );
  }

  applyStaging(mode = 'tabletop', animateCamera = true) {
    this.staging = mode;
    const ledSpacer = this.ledEnabled ? 5.5 : 0;
    const s = Math.max(this.outerWidthMm || 200, this.outerDepthMm || 220) / 200;
    const wallY = Math.max(125, (this.outerDepthMm || 220) * 0.62);
    const portraitBoost =
      this.camera.aspect < 1 ? Math.min(1.52, 1 / Math.max(this.camera.aspect, 0.66)) : 1;

    if (mode === 'wall') {
      this.modelPivot.rotation.set(Math.PI / 2, 0, 0);
      this.modelPivot.position.set(0, wallY, ledSpacer);
      this.galleryWall.position.set(0, wallY, -4);
      this.studioFloor.visible = false;
      this.galleryWall.visible = true;
      if (this.lifestyleProps) this.lifestyleProps.visible = false;
      this.controls.maxPolarAngle = Math.PI * 0.85;
      if (animateCamera) {
        this.camera.position.set(
          85 * s * portraitBoost,
          wallY + 13 * s * portraitBoost,
          335 * s * portraitBoost
        );
        this.controls.target.set(0, wallY, 0);
      }
    } else if (mode === 'topdown') {
      this.modelPivot.rotation.set(0, 0, 0);
      this.modelPivot.position.set(0, ledSpacer * 0.5, 0);
      this.studioFloor.visible = true;
      this.galleryWall.visible = false;
      if (this.lifestyleProps) this.lifestyleProps.visible = this.sceneStyle === 'deskCoffee';
      this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
      if (animateCamera) {
        this.camera.position.set(0, 395 * s * portraitBoost, 22 * s * portraitBoost);
        this.controls.target.set(0, 4 * s, 0);
      }
    } else {
      this.modelPivot.rotation.set(0, 0, 0);
      this.modelPivot.position.set(0, ledSpacer * 0.5, 0);
      this.studioFloor.visible = true;
      this.galleryWall.visible = false;
      if (this.lifestyleProps) this.lifestyleProps.visible = this.sceneStyle === 'deskCoffee';
      this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
      if (animateCamera) {
        this.camera.position.set(
          195 * s * portraitBoost,
          178 * s * portraitBoost,
          250 * s * portraitBoost
        );
        this.controls.target.set(0, 8 * s, 0);
      }
    }
    this.applyLighting(this.lightingPresetId, this.sunAzimuthDeg, this.sunElevationDeg);
    this.controls.update();
  }

  setCameraView(view) {
    this.assemblyAnimator?.stop();
    const s = Math.max(this.outerWidthMm || 200, this.outerDepthMm || 220) / 200;
    const portraitBoost =
      this.camera.aspect < 1 ? Math.min(1.52, 1 / Math.max(this.camera.aspect, 0.66)) : 1;
    if (view === 'hero') {
      this.applyStaging('tabletop', true);
    } else if (view === 'wall') {
      this.applyStaging('wall', true);
    } else if (view === 'top') {
      this.applyStaging('topdown', true);
    } else if (view === 'low') {
      this.applyStaging('tabletop', false);
      this.camera.position.set(
        165 * s * portraitBoost,
        76 * s * portraitBoost,
        195 * s * portraitBoost
      );
      this.controls.target.set(0, 12 * s, 0);
      this.controls.update();
    }
  }

  renderFrame() {
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  async captureStudioRender({
    width = 1440,
    height = 1080,
    supersample = 1.5,
    useRayTracing = false,
    rtSamples = 24,
    onRtProgress = null,
    caption = '',
    subtitle = '',
  } = {}) {
    const prevWidth = this.renderer.domElement.width / this.renderer.getPixelRatio();
    const prevHeight = this.renderer.domElement.height / this.renderer.getPixelRatio();
    const prevPixelRatio = this.renderer.getPixelRatio();
    const prevAspect = this.camera.aspect;

    const renderW = Math.min(2160, Math.max(width, Math.round(width * supersample)));
    const renderH = Math.round(renderW * (height / width));

    try {
      const out = document.createElement('canvas');
      out.width = width;
      out.height = height;
      const ctx = out.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      let usedRayTracing = false;
      const canRt = Boolean(useRayTracing && !this.ledEnabled && isHardwareGpuForPathTracing(this.renderer));
      if (canRt) {
        try {
          const rtCanvas = await renderPathTracedCanvas({
            renderer: this.renderer,
            scene: this.scene,
            camera: this.camera,
            width,
            height,
            samples: rtSamples,
            bounces: 4,
            onSample: onRtProgress,
          });
          ctx.drawImage(rtCanvas, 0, 0, width, height);
          usedRayTracing = true;
        } catch (rtErr) {
          console.warn('GPU Path Tracing fallback to GTAO WebGL:', rtErr?.message || rtErr);
        }
      }

      if (!usedRayTracing) {
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(renderW, renderH, false);
        if (this.gtaoPass?.updateGtaoMaterial) {
          this.gtaoPass.updateGtaoMaterial({ samples: 24 });
        }
        if (this.composer) {
          this.composer.setPixelRatio(1);
          this.composer.setSize(renderW, renderH);
        }
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderFrame();

        ctx.drawImage(this.renderer.domElement, 0, 0, width, height);

        // Subtle photographic macro tilt-shift depth-of-field blur on far top & near bottom edges
        const blurCanvas = document.createElement('canvas');
        blurCanvas.width = Math.round(width / 2);
        blurCanvas.height = Math.round(height / 2);
        const bctx = blurCanvas.getContext('2d');
        if (bctx) {
          bctx.imageSmoothingEnabled = true;
          bctx.imageSmoothingQuality = 'high';
          bctx.filter = 'blur(4.5px)';
          bctx.drawImage(this.renderer.domElement, 0, 0, blurCanvas.width, blurCanvas.height);

          const maskCanvas = document.createElement('canvas');
          maskCanvas.width = width;
          maskCanvas.height = height;
          const mctx = maskCanvas.getContext('2d');
          mctx.drawImage(blurCanvas, 0, 0, width, height);
          mctx.globalCompositeOperation = 'destination-in';
          const dofGrad = mctx.createLinearGradient(0, 0, 0, height);
          dofGrad.addColorStop(0, 'rgba(0,0,0,0.78)');
          dofGrad.addColorStop(0.18, 'rgba(0,0,0,0)');
          dofGrad.addColorStop(0.84, 'rgba(0,0,0,0)');
          dofGrad.addColorStop(1, 'rgba(0,0,0,0.68)');
          mctx.fillStyle = dofGrad;
          mctx.fillRect(0, 0, width, height);

          ctx.drawImage(maskCanvas, 0, 0, width, height);
        }
      }

      // Soft warm studio vignette
      const grad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        width * 0.3,
        width / 2,
        height / 2,
        width * 0.74
      );
      grad.addColorStop(0, 'rgba(255,250,240,0.02)');
      grad.addColorStop(1, this.eveningMood ? 'rgba(0,0,0,0.34)' : 'rgba(24,18,12,0.14)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      if (caption) {
        ctx.save();
        ctx.fillStyle = 'rgba(20, 19, 17, 0.74)';
        const padX = 28;
        const boxH = subtitle ? 76 : 52;
        ctx.beginPath();
        ctx.roundRect(42, height - boxH - 38, Math.min(640, width - 84), boxH, 12);
        ctx.fill();

        ctx.fillStyle = '#f6f3ed';
        ctx.font = '600 24px "Inter", "Segoe UI", sans-serif';
        ctx.fillText(caption.toUpperCase(), 42 + padX, height - boxH - 38 + 34);

        if (subtitle) {
          ctx.fillStyle = 'rgba(246, 243, 237, 0.72)';
          ctx.font = '400 16px "Inter", "Segoe UI", sans-serif';
          ctx.fillText(subtitle, 42 + padX, height - boxH - 38 + 60);
        }
        ctx.restore();
      }

      const dataUrl = out.toDataURL('image/png', 0.96);
      const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png', 0.96));
      return {
        dataUrl,
        blob,
        width,
        height,
        renderEngine: usedRayTracing ? 'gpu-pathtracer' : 'webgl-gtao',
      };
    } finally {
      if (this.gtaoPass?.updateGtaoMaterial) {
        this.gtaoPass.updateGtaoMaterial({ samples: 16 });
      }
      this.renderer.setPixelRatio(prevPixelRatio);
      this.renderer.setSize(prevWidth, prevHeight, false);
      if (this.composer) {
        this.composer.setPixelRatio(prevPixelRatio);
        this.composer.setSize(prevWidth, prevHeight);
      }
      this.camera.aspect = prevAspect;
      this.camera.updateProjectionMatrix();
      this.renderFrame();
    }
  }

  async capturePreviewSet({
    caption = '',
    subtitle = '',
    ledEnabled = false,
    ledColor = '#ffb65c',
    width = 1440,
    height = 1080,
    supersample = 1.5,
    useRayTracing = true,
    rtSamples = 18,
    onProgress = null,
  } = {}) {
    const w = this.outerWidthMm || 200;
    const scale = w / 200;
    const shots = [];
    const total = 5;
    const yieldFrame = () => new Promise((r) => requestAnimationFrame(r));

    this.applyStudioEnvironment({
      filamentId: this.filamentId,
      eveningMood: ledEnabled,
      ledEnabled,
      ledColor,
    });

    const angles = [
      {
        id: 'hero',
        label: 'Glavni 3/4 ugao',
        pos: [178 * scale, 162 * scale, 232 * scale],
        target: [0, 8 * scale, 0],
        withCaption: true,
      },
      {
        id: 'opposite',
        label: 'Suprotna strana',
        pos: [-188 * scale, 154 * scale, -196 * scale],
        target: [0, 8 * scale, 0],
      },
      {
        id: 'horizon',
        label: 'Niski ugao reljefa',
        pos: [216 * scale, 96 * scale, 102 * scale],
        target: [0, 10 * scale, 0],
      },
      {
        id: 'detail',
        label: 'Detalj izbliza',
        pos: [106 * scale, 64 * scale, 126 * scale],
        target: [0, 10 * scale, -4 * scale],
      },
      {
        id: 'overhead',
        label: 'Pogled odozgo',
        pos: [14 * scale, 340 * scale, 62 * scale],
        target: [0, 4 * scale, 0],
      },
    ];

    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const step = i + 1;
      onProgress?.(step, total, a.label);
      await yieldFrame();
      this.applySceneStyle('cleanDesk');
      this.applyStaging('tabletop', false);
      if (this.lifestyleProps) this.lifestyleProps.visible = false;
      this.camera.position.set(a.pos[0], a.pos[1], a.pos[2]);
      this.controls.target.set(a.target[0], a.target[1], a.target[2]);
      this.controls.update();
      const shot = await this.captureStudioRender({
        width,
        height,
        supersample,
        useRayTracing,
        rtSamples,
        onRtProgress: (s, t) => onProgress?.(step, total, `${a.label} (${s}/${t})`),
        ...(a.withCaption ? { caption, subtitle } : {}),
      });
      shots.push({
        id: a.id,
        label: a.label,
        dataUrl: shot.dataUrl,
        renderEngine: shot.renderEngine,
      });
    }

    // Reset cleanly to studio tabletop view
    if (this.lifestyleProps) this.lifestyleProps.visible = false;
    this.applySceneStyle('cleanDesk');
    this.applyStaging('tabletop', true);
    return shots;
  }

  startAssemblyAnimation(opts = {}) {
    return this.assemblyAnimator ? this.assemblyAnimator.start(opts) : false;
  }

  stopAssemblyAnimation() {
    this.assemblyAnimator?.stop();
  }

  animate() {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    if (
      document.hidden ||
      !this.container ||
      this.container.clientWidth === 0 ||
      this.container.clientHeight === 0
    ) {
      return;
    }
    if (this.assemblyAnimator?.isPlaying()) {
      this.assemblyAnimator.tick(performance.now());
    } else {
      this.controls.update();
    }
    this.renderFrame();
  }

  disposeObject(obj) {
    obj.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
  }

  dispose() {
    this.assemblyAnimator?.stop();
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.controls.dispose();
    if (this.currentModel) this.disposeObject(this.currentModel);
    if (this.lifestyleProps) this.disposeObject(this.lifestyleProps);
    if (this.oakDeskTex) this.oakDeskTex.dispose();
    if (this.plasterWallTex) this.plasterWallTex.dispose();
    if (this.gtaoPass) this.gtaoPass.dispose();
    if (this.composer) this.composer.dispose();
    if (this.envRT) this.envRT.dispose();
    this.renderer.dispose();
  }
}
