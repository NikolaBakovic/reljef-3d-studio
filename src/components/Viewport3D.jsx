import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { Camera } from 'lucide-react';
import { StudioViewport } from '../engine/studioRenderer.js';

const Viewport3D = forwardRef(function Viewport3D(
  {
    visualGroup,
    metrics,
    filamentId,
    eveningMood,
    ledEnabled,
    ledColor,
    sceneStyle,
    lightingId,
    sunAzimuth,
    sunElevation,
    staging,
    onChangeCameraView,
    onQuickRender,
    isLoading,
    loadingMessage,
  },
  ref
) {
  const hostRef = useRef(null);
  const studioRef = useRef(null);

  useEffect(() => {
    if (!hostRef.current) return;
    const studio = new StudioViewport(hostRef.current);
    studioRef.current = studio;
    return () => {
      studio.dispose();
      studioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (studioRef.current && visualGroup) {
      studioRef.current.setModel(
        visualGroup,
        metrics?.outerWidthMm || 200,
        metrics?.outerDepthMm || 220
      );
    }
  }, [visualGroup, metrics?.outerWidthMm, metrics?.outerDepthMm]);

  useEffect(() => {
    if (studioRef.current) {
      studioRef.current.applySceneStyle(sceneStyle);
    }
  }, [sceneStyle]);

  useEffect(() => {
    if (studioRef.current) {
      studioRef.current.applyStudioEnvironment({ filamentId, eveningMood, ledEnabled, ledColor });
    }
  }, [filamentId, eveningMood, ledEnabled, ledColor]);

  useEffect(() => {
    if (studioRef.current) {
      studioRef.current.applyLighting(lightingId, sunAzimuth, sunElevation);
    }
  }, [lightingId, sunAzimuth, sunElevation]);

  useEffect(() => {
    if (studioRef.current) {
      studioRef.current.applyStaging(staging, true);
    }
  }, [staging]);

  useImperativeHandle(ref, () => ({
    setCameraView(view) {
      studioRef.current?.setCameraView(view);
    },
    captureStudioRender(opts) {
      if (!studioRef.current) return Promise.reject(new Error('3D viewport nije spreman'));
      return studioRef.current.captureStudioRender(opts);
    },
  }));

  return (
    <div className="stage-pane">
      <div className="floating-top-bar">
        <div className="camera-bar">
          <button
            className={`cam-btn ${staging === 'tabletop' ? 'active' : ''}`}
            onClick={() => onChangeCameraView('hero')}
          >
            Hero 3/4
          </button>
          <button
            className={`cam-btn ${staging === 'wall' ? 'active' : ''}`}
            onClick={() => onChangeCameraView('wall')}
          >
            Na Zidu
          </button>
          <button className="cam-btn" onClick={() => onChangeCameraView('low')}>
            Nizak Ugao
          </button>
          <button
            className={`cam-btn ${staging === 'topdown' ? 'active' : ''}`}
            onClick={() => onChangeCameraView('top')}
          >
            Odozgo
          </button>
        </div>

        <button className="btn btn-primary btn-sm" style={{ pointerEvents: 'auto' }} onClick={onQuickRender}>
          <Camera size={14} />
          Napravi Studio Render
        </button>
      </div>

      <div ref={hostRef} className="viewport-container" />

      {metrics && (
        <div className="floating-bottom-stats">
          <div className="stats-card">
            <div className="stat-item">
              <span className="stat-label">Dimenzije za štampu</span>
              <span className="stat-val">
                {metrics.dimensionsMm.x} × {metrics.dimensionsMm.y} × {metrics.dimensionsMm.z} mm
              </span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Razmera</span>
              <span className="stat-val">{metrics.scaleText}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Objekti / Drveće / Trouglovi</span>
              <span className="stat-val">
                {metrics.renderedBuildings} · {metrics.renderedTrees || 0} drveća · {metrics.triangleCount.toLocaleString('sr-RS')}
              </span>
            </div>
            {metrics.landmarks?.length > 0 && (
              <div className="stat-item">
                <span className="stat-label">HD Znamenitost</span>
                <span className="stat-val" style={{ color: '#e6c589' }}>
                  {metrics.landmarks.join(', ')}
                </span>
              </div>
            )}
            <div className="stat-item">
              <span className="stat-label">Korito reke</span>
              <span className="stat-val">
                {metrics.hasWaterCutout
                  ? `Glatko spušteno -1.6 mm (${metrics.waterCutoutPercent}%)`
                  : 'Nema reke u kadru'}
              </span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Procena PLA štampe</span>
              <span className="stat-val">
                ~{metrics.estimatedFilamentGrams} g · ~{metrics.estimatedPrintHours} h
              </span>
            </div>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="loading-overlay">
          <div className="spinner" />
          <div style={{ fontWeight: 600, fontSize: 15 }}>{loadingMessage || 'Generisanje 3D modela...'}</div>
          <div style={{ fontSize: 12.5, color: '#6b655c', maxWidth: 340 }}>
            Preuzimamo realne konture zgrada, ulica, reka i nadmorsku visinu terena sa OpenStreetMap i Open-Meteo servisa.
          </div>
        </div>
      )}
    </div>
  );
});

export default Viewport3D;
