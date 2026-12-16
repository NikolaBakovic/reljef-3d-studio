export const ASSEMBLY_STAGES = [
  { id: 'frame', label: 'Okvir i postolje', duration: 0.85, overlap: 0.25 },
  { id: 'terrain', label: 'Reljef terena', duration: 1.45, overlap: 0.35 },
  { id: 'water', label: 'Korito reke i voda', duration: 0.85, overlap: 0.25 },
  { id: 'roads', label: 'Ulice, pruge i peroni', duration: 1.15, overlap: 0.30 },
  { id: 'bridges', label: 'Mostovi i pristaništa', duration: 1.05, overlap: 0.25 },
  { id: 'buildings', label: 'Izgradnja zgrada i krovova', duration: 2.35, overlap: 0.45 },
  { id: 'walls', label: 'Zidine, fontane i silosi', duration: 1.25, overlap: 0.30 },
  { id: 'landmarks', label: '3D Znamenitosti', duration: 1.25, overlap: 0.25 },
  { id: 'trees', label: 'Drveće i šume', duration: 1.45, overlap: 0.30 },
  { id: 'finishing', label: 'Završni detalji i svetlo', duration: 0.90, overlap: 0 },
];

const FINALE_DURATION = 1.2;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function easeOutCubic(t) {
  const x = clamp(t, 0, 1);
  return 1 - (1 - x) ** 3;
}

function easeOutBack(t, s = 1.15) {
  const x = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * x ** 3 + s * x ** 2;
}

function easeInOutSine(t) {
  const x = clamp(t, 0, 1);
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

export class AssemblyAnimator {
  constructor(studio) {
    this.studio = studio;
    this.playing = false;
    this.recording = false;
    this.snapshots = [];
    this.timeline = [];
    this.totalDuration = 1;
    this.buildEnd = 1;
    this.startTime = 0;
    this.lastEmitMs = -Infinity;
    this.lastStageId = '';
    this.onUpdate = null;
    this.onComplete = null;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.shouldSaveVideo = false;
    this.videoFilename = 'reljef-sastavljanje.webm';
  }

  isPlaying() {
    return Boolean(this.playing);
  }

  start({
    onUpdate = null,
    onComplete = null,
    recordVideo = false,
    filename = 'reljef-sastavljanje.webm',
  } = {}) {
    if (this.playing) {
      this.stop();
    }

    if (!this.studio?.currentModel) {
      onComplete?.({ completed: false });
      return false;
    }

    this.onUpdate = onUpdate;
    this.onComplete = onComplete;
    this.videoFilename = filename;

    this.studio.applyStaging('tabletop', false);
    if (this.studio.controls) {
      this.studio.controls.enabled = false;
    }

    // Pass 1: Snapshot every direct visual child BEFORE mutating any shared materials or transforms
    const presentStages = new Set();
    this.snapshots = [];
    for (const obj of this.studio.currentModel.children) {
      const stage = obj.userData?.animStage || 'finishing';
      const style = obj.userData?.animStyle || 'growY';
      const subDelay = Number(obj.userData?.animSubDelay) || 0;
      const matOpacity =
        !Array.isArray(obj.material) && obj.material && typeof obj.material.opacity === 'number'
          ? obj.material.opacity
          : null;

      this.snapshots.push({
        obj,
        stage,
        style,
        subDelay,
        visible: obj.visible,
        scaleY: obj.scale.y,
        posY: obj.position.y,
        lightIntensity: obj.isLight ? obj.intensity : null,
        matOpacity,
      });
      presentStages.add(stage);
    }

    // Pass 2: Apply initial pre-assembly hidden state cleanly after all originals are saved
    for (const snap of this.snapshots) {
      const { obj, style, scaleY, posY, matOpacity } = snap;
      obj.visible = false;
      if (style === 'growY' || style === 'popY') {
        obj.scale.y = scaleY * 0.001;
      } else if (style === 'drop') {
        obj.position.y = posY + 14;
      } else if (style === 'ledFade') {
        if (obj.isLight) obj.intensity = 0;
        else if (matOpacity !== null) obj.material.opacity = 0;
      }
    }

    // Build dynamic timeline using ONLY stages actually present on this model
    this.timeline = [];
    let cursor = 0;
    const activeDefs = ASSEMBLY_STAGES.filter((st) => presentStages.has(st.id));
    const totalStages = activeDefs.length || 1;
    let maxEnd = 0;

    activeDefs.forEach((def, idx) => {
      const startSec = Math.max(0, cursor);
      const endSec = startSec + def.duration;
      if (endSec > maxEnd) maxEnd = endSec;
      this.timeline.push({
        id: def.id,
        label: def.label,
        duration: def.duration,
        startSec,
        endSec,
        index: idx + 1,
        totalStages,
      });
      cursor = endSec - Math.min(def.overlap || 0, def.duration * 0.6);
    });

    this.buildEnd = Math.max(0.5, maxEnd);
    this.totalDuration = this.buildEnd + FINALE_DURATION;

    // Optional WebM canvas video recording
    this.recording = false;
    this.shouldSaveVideo = false;
    this.recordedChunks = [];
    this.mediaRecorder = null;

    if (recordVideo && typeof MediaRecorder !== 'undefined') {
      const canvas = this.studio.renderer?.domElement;
      if (canvas && typeof canvas.captureStream === 'function') {
        try {
          const stream = canvas.captureStream(30);
          const mimeCandidates = [
            'video/webm;codecs=vp9',
            'video/webm;codecs=vp8',
            'video/webm',
          ];
          const chosenMime = mimeCandidates.find(
            (m) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)
          );
          const recorderOpts = { videoBitsPerSecond: 8_000_000 };
          if (chosenMime) recorderOpts.mimeType = chosenMime;
          const mr = new MediaRecorder(stream, recorderOpts);
          mr.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) this.recordedChunks.push(ev.data);
          };
          mr.onstop = () => {
            if (this.shouldSaveVideo && this.recordedChunks.length > 0 && typeof document !== 'undefined') {
              const blob = new Blob(this.recordedChunks, { type: chosenMime || 'video/webm' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = this.videoFilename;
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 5000);
            }
            this.recordedChunks = [];
            this.mediaRecorder = null;
          };
          mr.start(150);
          this.mediaRecorder = mr;
          this.recording = true;
        } catch (err) {
          console.warn('Video snimanje nije dostupno:', err?.message || err);
        }
      }
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.startTime = now;
    this.lastEmitMs = -Infinity;
    this.lastStageId = '';
    this.playing = true;

    this.tick(now);
    return true;
  }

  tick(nowMs) {
    if (!this.playing) return;

    const elapsed = Math.max(0, (nowMs - this.startTime) / 1000);
    const tNorm = clamp(elapsed / this.totalDuration, 0, 1);

    // Map stage progress
    const stageProgressMap = new Map();
    let currentEntry = this.timeline[0] || {
      id: 'finishing',
      label: 'Završni pregled',
      index: 1,
      totalStages: 1,
    };

    for (const entry of this.timeline) {
      const stageP =
        elapsed <= entry.startSec
          ? 0
          : elapsed >= entry.endSec
            ? 1
            : (elapsed - entry.startSec) / entry.duration;
      stageProgressMap.set(entry.id, stageP);
      if (elapsed >= entry.startSec) {
        currentEntry = entry;
      }
    }

    // Animate every snapshotted child object
    for (const snap of this.snapshots) {
      const stageP = stageProgressMap.get(snap.stage) ?? 1;
      const subDelay = Math.min(0.65, snap.subDelay || 0);
      const subDur = Math.max(0.28, 1 - subDelay);
      const p = clamp((stageP - subDelay) / subDur, 0, 1);
      const { obj, style } = snap;

      if (style === 'drop') {
        obj.visible = snap.visible && p > 0;
        const e = easeOutCubic(p);
        obj.position.y = snap.posY + (1 - e) * 14;
        obj.scale.y = snap.scaleY;
      } else if (style === 'growY') {
        obj.visible = snap.visible && p > 0.005;
        const e = easeOutCubic(p);
        obj.scale.y = snap.scaleY * Math.max(0.005, e);
        obj.position.y = snap.posY;
      } else if (style === 'popY') {
        obj.visible = snap.visible && p > 0.005;
        const e = easeOutBack(p, 1.15);
        obj.scale.y = snap.scaleY * Math.max(0.005, e);
        obj.position.y = snap.posY;
      } else if (style === 'plaqueTop') {
        obj.visible = snap.visible && p > 0.15;
        const e = easeOutCubic(p);
        obj.position.y = snap.posY * Math.max(0.05, e);
      } else if (style === 'ledFade') {
        obj.visible = snap.visible && p > 0.01;
        const e = easeOutCubic(p);
        if (obj.isLight && snap.lightIntensity !== null) {
          obj.intensity = snap.lightIntensity * e;
        } else if (!Array.isArray(obj.material) && obj.material && snap.matOpacity !== null) {
          obj.material.opacity = snap.matOpacity * e;
        }
      }
    }

    // Cinematic 360-degree camera orbit
    const scale = Math.max(this.studio.outerWidthMm || 200, this.studio.outerDepthMm || 220) / 200;
    const orbitAngle = Math.atan2(195, 250) + (0.18 * tNorm + 0.82 * easeInOutSine(tNorm)) * Math.PI * 2;
    const elevDeg = 38 - 13 * Math.sin(Math.PI * Math.min(1, tNorm * 1.15)) * (1 - 0.25 * tNorm);
    const elRad = (elevDeg * Math.PI) / 180;
    const radius = (322 - 46 * Math.sin(Math.PI * tNorm)) * scale;
    const targetY = (5 + 4 * easeInOutSine(tNorm)) * scale;

    if (this.studio.camera) {
      this.studio.camera.position.set(
        radius * Math.cos(elRad) * Math.sin(orbitAngle),
        targetY + radius * Math.sin(elRad),
        radius * Math.cos(elRad) * Math.cos(orbitAngle)
      );
      if (this.studio.controls?.target) {
        this.studio.controls.target.set(0, targetY, 0);
      }
      this.studio.camera.lookAt(0, targetY, 0);
    }

    const isFinale = elapsed >= this.buildEnd;
    const displayStageId = isFinale ? 'finale' : currentEntry.id;
    const displayStageLabel = isFinale ? 'Završni pregled' : currentEntry.label;
    const displayIndex = currentEntry.index;
    const totalStages = currentEntry.totalStages;

    if (displayStageId !== this.lastStageId || nowMs - this.lastEmitMs >= 60 || tNorm >= 1) {
      this.lastStageId = displayStageId;
      this.lastEmitMs = nowMs;
      this.onUpdate?.({
        playing: true,
        recording: this.recording,
        progress: tNorm,
        stageIndex: displayIndex,
        totalStages,
        stageId: displayStageId,
        stageLabel: displayStageLabel,
      });
    }

    if (elapsed >= this.totalDuration) {
      this.finish(true);
    }
  }

  restoreSnapshots() {
    for (const snap of this.snapshots) {
      const { obj } = snap;
      obj.visible = snap.visible;
      obj.scale.y = snap.scaleY;
      obj.position.y = snap.posY;
      if (obj.isLight && snap.lightIntensity !== null) {
        obj.intensity = snap.lightIntensity;
      }
      if (!Array.isArray(obj.material) && obj.material && snap.matOpacity !== null) {
        obj.material.opacity = snap.matOpacity;
      }
    }
    this.snapshots = [];
    if (this.studio?.controls) {
      this.studio.controls.enabled = true;
      this.studio.controls.update();
    }
  }

  finish(completed) {
    if (!this.playing) return;
    this.playing = false;
    this.shouldSaveVideo = Boolean(completed);

    this.restoreSnapshots();

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        this.mediaRecorder = null;
      }
    }

    this.recording = false;
    const cb = this.onComplete;
    this.onUpdate = null;
    this.onComplete = null;
    this.timeline = [];
    cb?.({ completed: Boolean(completed) });
  }

  stop() {
    this.finish(false);
  }
}
