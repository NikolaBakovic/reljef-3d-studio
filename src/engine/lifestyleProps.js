import * as THREE from 'three';

/**
 * Calm, low-contrast matte warm architectural studio desk texture so focus stays 100% on the colored 3D model.
 */
export function createOakDeskTexture() {
  if (typeof document === 'undefined') return null;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#dfd8cc';
  ctx.fillRect(0, 0, size, size);

  const plankCount = 5;
  const plankH = size / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    const toneShift = ((p * 19) % 8) - 4;
    ctx.fillStyle = `rgb(${223 + toneShift}, ${216 + toneShift}, ${204 + toneShift})`;
    ctx.fillRect(0, y0, size, plankH);

    for (let s = 0; s < 35; s++) {
      const sy = y0 + ((s * 29.3 + p * 13) % plankH);
      const alpha = 0.014 + ((s * 5) % 4) * 0.006;
      ctx.strokeStyle = s % 2 === 0 ? `rgba(155, 138, 118, ${alpha})` : `rgba(244, 238, 228, ${alpha})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(
        size * 0.3,
        sy + Math.sin(s + p) * 4,
        size * 0.7,
        sy - Math.cos(s * 1.3) * 4,
        size,
        sy + Math.sin(s * 0.7) * 2
      );
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(130, 118, 102, 0.08)';
    ctx.fillRect(0, y0, size, 1.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Subtle warm architectural plaster wall texture for Gallery Wall staging mode.
 */
export function createPlasterWallTexture() {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#e7e1d7';
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 7 - 3.5;
    d[i] = Math.min(255, Math.max(0, d[i] + n));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/**
 * Create realistic 3D lifestyle staging props on the studio desk strictly OUTSIDE the framed city model
 * (NEVER exported into the print-ready STL!).
 * Includes:
 * 1) Ceramic coffee mug with espresso crema on a cork coaster
 * 2) Minimalist sage-linen notebook + brushed brass pen
 * 3) Small terracotta planter with sculpted succulent rosette
 */
export function createLifestylePropsGroup(outerWidthMm = 200, outerDepthMm = 220) {
  const group = new THREE.Group();
  group.name = 'LifestyleStudioProps';

  const enableShadows = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // --- 1. Ceramic Coffee Mug on Cork Coaster (Far right side of desk, well outside city frame) ---
  const mugGroup = new THREE.Group();
  mugGroup.position.set(outerWidthMm * 0.96, 0, -outerDepthMm * 0.22);
  mugGroup.scale.setScalar(0.8);

  const coaster = enableShadows(
    new THREE.Mesh(
      new THREE.CylinderGeometry(36, 36, 3.2, 36),
      new THREE.MeshStandardMaterial({ color: '#b58c63', roughness: 0.9, metalness: 0.0 })
    )
  );
  coaster.position.y = 1.6;
  mugGroup.add(coaster);

  // Turned ceramic mug profile (LatheGeometry)
  const mugProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(27, 0),
    new THREE.Vector2(29.5, 4),
    new THREE.Vector2(30, 56),
    new THREE.Vector2(29.2, 65),
    new THREE.Vector2(27.2, 66),
    new THREE.Vector2(25.2, 64),
    new THREE.Vector2(25, 10),
    new THREE.Vector2(0.01, 10),
  ];
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: '#f3eee6',
    roughness: 0.42,
    metalness: 0.02,
  });
  const mugBody = enableShadows(new THREE.Mesh(new THREE.LatheGeometry(mugProfile, 40), ceramicMat));
  mugBody.position.y = 3.2;
  mugGroup.add(mugBody);

  // Ceramic handle
  const handle = enableShadows(
    new THREE.Mesh(new THREE.TorusGeometry(15, 3.8, 14, 28, Math.PI), ceramicMat)
  );
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(28.5, 36, 0);
  mugGroup.add(handle);

  // Espresso + golden-brown crema inside mug
  const coffeeSurface = new THREE.Mesh(
    new THREE.CylinderGeometry(25.2, 25.2, 1.0, 32),
    new THREE.MeshStandardMaterial({ color: '#4a2f1d', roughness: 0.2, metalness: 0.05 })
  );
  coffeeSurface.position.y = 58.5;
  coffeeSurface.receiveShadow = true;
  mugGroup.add(coffeeSurface);

  const cremaRing = new THREE.Mesh(
    new THREE.RingGeometry(15, 24.8, 32),
    new THREE.MeshStandardMaterial({ color: '#8f6038', roughness: 0.35, metalness: 0.0 })
  );
  cremaRing.rotation.x = -Math.PI / 2;
  cremaRing.position.y = 59.1;
  mugGroup.add(cremaRing);

  mugGroup.rotation.y = -0.35;
  group.add(mugGroup);

  // --- 2. Minimalist Linen Notebook & Brass Pen (Far left of desk, never overlapping map) ---
  const nbGroup = new THREE.Group();
  nbGroup.position.set(-outerWidthMm * 1.08, 0, outerDepthMm * 0.16);
  nbGroup.rotation.y = -0.22;
  nbGroup.scale.setScalar(0.78);

  const coverMat = new THREE.MeshStandardMaterial({
    color: '#9ca396',
    roughness: 0.85,
    metalness: 0.0,
  });
  const pagesMat = new THREE.MeshStandardMaterial({
    color: '#f5f1e8',
    roughness: 0.88,
    metalness: 0.0,
  });

  // Bottom cover, page block, top cover
  const botCover = enableShadows(new THREE.Mesh(new THREE.BoxGeometry(95, 2.0, 135), coverMat));
  botCover.position.y = 1.0;
  nbGroup.add(botCover);

  const pageBlock = enableShadows(new THREE.Mesh(new THREE.BoxGeometry(91, 7.5, 131), pagesMat));
  pageBlock.position.set(1.0, 5.75, 0);
  nbGroup.add(pageBlock);

  const topCover = enableShadows(new THREE.Mesh(new THREE.BoxGeometry(95, 2.0, 135), coverMat));
  topCover.position.y = 10.5;
  nbGroup.add(topCover);

  // Sleek brass architectural pen resting diagonally on notebook
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c6a15b',
    roughness: 0.28,
    metalness: 0.75,
  });
  const penGroup = new THREE.Group();
  const penBarrel = enableShadows(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 118, 16), brassMat));
  penBarrel.rotation.z = Math.PI / 2;
  penGroup.add(penBarrel);

  const penTip = enableShadows(new THREE.Mesh(new THREE.ConeGeometry(3.4, 14, 16), brassMat));
  penTip.rotation.z = -Math.PI / 2;
  penTip.position.x = 66;
  penGroup.add(penTip);

  penGroup.position.set(4, 14.9, 6);
  penGroup.rotation.y = 0.42;
  nbGroup.add(penGroup);

  group.add(nbGroup);

  // --- 3. Small Ceramic Planter & Sculptural Succulent (Far rear left corner) ---
  const plantGroup = new THREE.Group();
  plantGroup.position.set(-outerWidthMm * 0.96, 0, -outerDepthMm * 0.68);
  plantGroup.scale.setScalar(0.78);

  const potMat = new THREE.MeshStandardMaterial({
    color: '#cfa082',
    roughness: 0.82,
    metalness: 0.02,
  });
  const pot = enableShadows(new THREE.Mesh(new THREE.CylinderGeometry(28, 22, 42, 28), potMat));
  pot.position.y = 21;
  plantGroup.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 26, 2, 24),
    new THREE.MeshStandardMaterial({ color: '#3b3028', roughness: 0.96, metalness: 0.0 })
  );
  soil.position.y = 40.5;
  soil.receiveShadow = true;
  plantGroup.add(soil);

  const leafMat = new THREE.MeshStandardMaterial({
    color: '#58825b',
    roughness: 0.68,
    metalness: 0.02,
  });
  const leafCount = 12;
  for (let i = 0; i < leafCount; i++) {
    const ring = i < 7 ? 0 : 1;
    const angle = (i / (ring === 0 ? 7 : 5)) * Math.PI * 2 + ring * 0.4;
    const tilt = ring === 0 ? 0.82 : 0.44;
    const scale = ring === 0 ? 1.0 : 0.72;

    const petal = enableShadows(new THREE.Mesh(new THREE.SphereGeometry(6.5 * scale, 10, 8), leafMat));
    petal.scale.set(0.85, 2.2, 0.45);
    const pivot = new THREE.Group();
    petal.position.y = 10 * scale;
    pivot.add(petal);
    pivot.position.set(
      Math.cos(angle) * (ring === 0 ? 9 : 4),
      41,
      Math.sin(angle) * (ring === 0 ? 9 : 4)
    );
    pivot.rotation.y = -angle + Math.PI / 2;
    pivot.rotation.x = tilt;
    plantGroup.add(pivot);
  }

  group.add(plantGroup);

  return group;
}
