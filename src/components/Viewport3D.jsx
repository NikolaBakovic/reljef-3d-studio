import React, { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { Camera, ChevronDown, ChevronUp, Play, Square } from 'lucide-react';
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
    assemblyState = null,
    onToggleAssembly,
    isLoading,
    loadingMessage,
    className = '',
    isVisible = true,
  },
  ref
) {
  const hostRef = useRef(null);
  const studioRef = useRef(null);
  const [statsExpanded, setStatsExpanded] = useState(false);

  useEffect(() => {
    if (isVisible && studioRef.current) {
      studioRef.current.handleResize();
    }
  }, [isVisible]);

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
    startAssemblyAnimation(opts) {
      return studioRef.current ? studioRef.current.startAssemblyAnimation(opts) : false;
    },
    stopAssemblyAnimation() {
      studioRef.current?.stopAssemblyAnimation();
    },
  }));

  return (
    <div className={`stage-pane ${className}`.trim()}>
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

        <div className="viewport-actions">
          {onToggleAssembly && (
            <button
              className={`btn btn-sm hide-on-mobile ${assemblyState?.playing ? 'btn-accent' : 'btn-secondary'}`}
              onClick={onToggleAssembly}
              title="Pusti 360° animaciju sastavljanja slojeva"
            >
              {assemblyState?.playing ? <Square size={13} /> : <Play size={13} />}
              {assemblyState?.playing ? 'Zaustavi' : 'Animiraj Sastavljanje'}
            </button>
          )}
          <button
            className="btn btn-primary btn-sm viewport-render-btn"
            onClick={onQuickRender}
            aria-label="Napravi Studio Render"
            title="Napravi Studio Render"
          >
            <Camera size={15} />
            <span className="hide-on-mobile">Napravi Studio Render</span>
          </button>
        </div>
      </div>

      {assemblyState?.playing && (
        <div className="assembly-hud">
          <div className="assembly-hud-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {assemblyState.recording && (
                <span className="rec-badge">
                  <span className="rec-dot" />
                  REC
                </span>
              )}
              <span>
                Faza {assemblyState.stageIndex}/{assemblyState.totalStages} ·{' '}
                <strong>{assemblyState.stageLabel}</strong>
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 11, opacity: 0.78 }}>
                {Math.round((assemblyState.progress || 0) * 100)}%
              </span>
              {onToggleAssembly && (
                <button
                  type="button"
                  className="cam-btn"
                  style={{ padding: '3px 9px', background: 'rgba(24,23,21,0.08)' }}
                  onClick={onToggleAssembly}
                >
                  Zaustavi
                </button>
              )}
            </div>
          </div>
          <div className="assembly-progress-track">
            <div
              className="assembly-progress-fill"
              style={{ width: `${Math.round((assemblyState.progress || 0) * 100)}%` }}
            />
          </div>
        </div>
      )}

      <div ref={hostRef} className="viewport-container" />

      {metrics && (
        <div className="floating-bottom-stats">
          <div className={`stats-card ${statsExpanded ? 'mobile-open' : ''}`}>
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
                  ? `Otvoren izrez Z = 0 (${metrics.waterCutoutPercent}% papir)`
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
          <button
            type="button"
            className="mobile-stats-pill"
            onClick={() => setStatsExpanded((v) => !v)}
            aria-expanded={statsExpanded}
          >
            <span>
              {metrics.dimensionsMm.x}×{metrics.dimensionsMm.y} mm · {metrics.scaleText} · ~{metrics.estimatedFilamentGrams}g
            </span>
            {statsExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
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
