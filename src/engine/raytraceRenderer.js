import * as THREE from 'three';
import { WebGLPathTracer } from 'three-gpu-pathtracer';

/**
 * Checks whether the current browser WebGL context runs on a real hardware GPU
 * suitable for Monte Carlo GPU Path Tracing (rejects SwiftShader / llvmpipe / software fallback).
 */
export function isHardwareGpuForPathTracing(renderer) {
  try {
    if (!renderer || !renderer.capabilities?.isWebGL2) return false;
    const gl = renderer.getContext();
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const gpuName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|software|microsoft basic render|apple software|vmware/i.test(gpuName)) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Generates an HDR Float32 equirectangular studio softbox environment map:
 * - overhead diffused museum softbox for smooth tonal gradation across rooftops
 * - crisp warm directional gallery key sun for long sculptural relief shadows
 * - subtle cool sky fill to lift dark street canyons without flattening them
 */
export function createStudioSoftboxEquirectTexture() {
  const width = 512;
  const height = 256;
  const data = new Float32Array(width * height * 4);

  const keyDir = new THREE.Vector3(-0.68, 0.56, 0.48).normalize();
  const softboxDir = new THREE.Vector3(0.08, 0.96, 0.25).normalize();
  const rimDir = new THREE.Vector3(0.62, 0.42, -0.66).normalize();
  const dir = new THREE.Vector3();

  for (let y = 0; y < height; y++) {
    const v = 1 - (y + 0.5) / height; // 0 = -Y nadir, 1 = +Y zenith
    const theta = (1 - v) * Math.PI;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const phi = (u - 0.5) * Math.PI * 2;
      dir.set(sinTheta * Math.cos(phi), cosTheta, sinTheta * Math.sin(phi));

      // Neutral studio sky + warm tabletop bounce gradient
      const upMix = Math.max(0, Math.min(1, dir.y * 0.5 + 0.5));
      let r = 0.24 + upMix * 0.52;
      let g = 0.24 + upMix * 0.53;
      let b = 0.27 + upMix * 0.56;

      // Overhead diffused rectangular softbox
      const sbDot = Math.max(0, dir.dot(softboxDir));
      const sbGlow = Math.pow(sbDot, 10) * 2.4;
      r += sbGlow * 1.02;
      g += sbGlow * 1.0;
      b += sbGlow * 0.96;

      // Directional gallery key spotlight (creates crisp diagonal city shadows)
      const keyDot = Math.max(0, dir.dot(keyDir));
      const keyPeak = Math.pow(keyDot, 160) * 14.5 + Math.pow(keyDot, 20) * 1.6;
      r += keyPeak * 1.05;
      g += keyPeak * 0.98;
      b += keyPeak * 0.88;

      // Subtle cool architectural rim fill
      const rimDot = Math.max(0, dir.dot(rimDir));
      const rimGlow = Math.pow(rimDot, 14) * 1.1;
      r += rimGlow * 0.9;
      g += rimGlow * 0.96;
      b += rimGlow * 1.08;

      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1.0;
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders the provided Three.js scene with Monte Carlo GPU Path Tracing (`three-gpu-pathtracer`)
 * and returns a 2D canvas containing the converged image.
 */
export async function renderPathTracedCanvas({
  renderer,
  scene,
  camera,
  width = 1280,
  height = 960,
  samples = 24,
  bounces = 4,
  onSample = null,
}) {
  const prevWidth = renderer.domElement.width / renderer.getPixelRatio();
  const prevHeight = renderer.domElement.height / renderer.getPixelRatio();
  const prevPixelRatio = renderer.getPixelRatio();
  const prevAspect = camera.aspect;
  const prevEnv = scene.environment;
  const prevEnvIntensity = scene.environmentIntensity;

  const envTex = createStudioSoftboxEquirectTexture();
  let pathTracer = null;

  const yieldFrame = () => new Promise((r) => requestAnimationFrame(r));

  try {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    scene.environment = envTex;
    scene.environmentIntensity = 1.0;

    pathTracer = new WebGLPathTracer(renderer);
    pathTracer.renderDelay = 0;
    pathTracer.fadeDuration = 0;
    pathTracer.minSamples = 1;
    pathTracer.rasterizeScene = false;
    pathTracer.dynamicLowRes = false;
    pathTracer.bounces = bounces;
    pathTracer.tiles.set(1, 1);
    pathTracer.textureSize.set(1536, 1536);

    await pathTracer.setSceneAsync(scene, camera);

    const compileStart = performance.now();
    while (pathTracer.isCompiling && performance.now() - compileStart < 15000) {
      await yieldFrame();
    }

    pathTracer.reset();

    let guard = 0;
    const maxIters = Math.max(samples * 3, 24);
    while (pathTracer.samples < samples && guard < maxIters) {
      pathTracer.renderSample();
      guard++;
      const s = Math.min(samples, Math.floor(pathTracer.samples));
      onSample?.(s, samples);
      if (guard % 2 === 0 || s >= samples) {
        await yieldFrame();
      }
    }

    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    ctx.drawImage(renderer.domElement, 0, 0, width, height);
    return out;
  } finally {
    if (pathTracer) {
      try {
        pathTracer._quad?.dispose?.();
        pathTracer._quad?.material?.dispose?.();
        pathTracer._pathTracer?.dispose?.();
        pathTracer._lowResPathTracer?.dispose?.();
      } catch {
        // Safe cleanup around three-gpu-pathtracer 0.0.23 _renderQuad typo
      }
    }
    envTex.dispose();
    scene.environment = prevEnv;
    scene.environmentIntensity = prevEnvIntensity;
    renderer.setPixelRatio(prevPixelRatio);
    renderer.setSize(prevWidth, prevHeight, false);
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
  }
}
