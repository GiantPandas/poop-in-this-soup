// textures.js — procedural canvas textures so the scene needs zero external image assets.
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function texFromCanvas(canvas, repeat = 1, aniso = 8) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = aniso;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Classic black & white diner checkerboard floor.
export function checkerFloorTexture(repeat = 8) {
  const [c, g] = makeCanvas(512, 512);
  const n = 4;                 // 4x4 tiles per texture tile
  const cell = 512 / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const dark = (i + j) % 2 === 0;
      g.fillStyle = dark ? '#1b1b1f' : '#e8e4da';
      g.fillRect(i * cell, j * cell, cell, cell);
      // subtle speckle / wear
      g.globalAlpha = 0.06;
      for (let s = 0; s < 40; s++) {
        const x = i * cell + Math.random() * cell;
        const y = j * cell + Math.random() * cell;
        g.fillStyle = Math.random() > 0.5 ? '#000' : '#fff';
        g.fillRect(x, y, 2, 2);
      }
      g.globalAlpha = 1;
    }
  }
  // grout lines
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i * cell); g.lineTo(512, i * cell); g.stroke();
  }
  return texFromCanvas(c, repeat);
}

// Warm wood grain for the table / counter top.
export function woodTexture(repeat = 1, base = '#7a4a2b') {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  // grain streaks
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 512;
    const h = 1 + Math.random() * 3;
    const alpha = 0.05 + Math.random() * 0.12;
    g.fillStyle = `rgba(${40 + Math.random() * 40},${20 + Math.random() * 25},${10 + Math.random() * 15},${alpha})`;
    g.fillRect(0, y, 512, h);
  }
  // a few knots
  for (let k = 0; k < 5; k++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const r = 6 + Math.random() * 10;
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, 'rgba(45,25,12,0.8)');
    grad.addColorStop(1, 'rgba(45,25,12,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return texFromCanvas(c, repeat);
}

// Red/white gingham-ish diner tablecloth or placemat.
export function placematTexture() {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#b3202a';
  g.fillRect(0, 0, 256, 256);
  g.globalAlpha = 0.25;
  g.fillStyle = '#7d1220';
  for (let i = 0; i < 256; i += 32) g.fillRect(i, 0, 16, 256);
  for (let j = 0; j < 256; j += 32) g.fillRect(0, j, 256, 16);
  g.globalAlpha = 1;
  return texFromCanvas(c, 1);
}

// Night sky with stars + a moon, seen through the diner windows.
export function nightSkyTexture() {
  const [c, g] = makeCanvas(512, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#05070f');
  grad.addColorStop(0.6, '#0b1230');
  grad.addColorStop(1, '#1a2450');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  // stars
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 512, y = Math.random() * 400;
    const r = Math.random() * 1.6;
    g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.7})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // moon
  const mg = g.createRadialGradient(400, 110, 8, 400, 110, 60);
  mg.addColorStop(0, '#fdf6d8');
  mg.addColorStop(0.5, '#f5e9b0');
  mg.addColorStop(1, 'rgba(245,233,176,0)');
  g.fillStyle = mg;
  g.beginPath(); g.arc(400, 110, 60, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f7edc0';
  g.beginPath(); g.arc(400, 110, 34, 0, Math.PI * 2); g.fill();
  // city silhouette
  g.fillStyle = '#04050a';
  let x = 0;
  while (x < 512) {
    const w = 20 + Math.random() * 40;
    const h = 40 + Math.random() * 120;
    g.fillRect(x, 512 - h, w, h);
    // lit windows
    g.fillStyle = 'rgba(255,210,120,0.8)';
    for (let wy = 512 - h + 8; wy < 500; wy += 14) {
      for (let wx = x + 5; wx < x + w - 5; wx += 10) {
        if (Math.random() > 0.6) g.fillRect(wx, wy, 4, 6);
      }
    }
    g.fillStyle = '#04050a';
    x += w + 4;
  }
  return texFromCanvas(c, 1);
}

// Soft round smoke/steam sprite.
export function steamSprite() {
  const [c, g] = makeCanvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Neon sign glow text rendered to a canvas (used as emissive map).
export function neonTextTexture(text, color = '#ff3d6e', glow = '#ff8ab0') {
  const [c, g] = makeCanvas(512, 160);
  g.clearRect(0, 0, 512, 160);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '84px Bungee, "Arial Black", Arial, sans-serif';
  // outer glow passes
  g.shadowColor = glow;
  g.shadowBlur = 30;
  g.fillStyle = color;
  g.fillText(text, 256, 84);
  g.shadowBlur = 14;
  g.fillText(text, 256, 84);
  // hot core
  g.shadowBlur = 0;
  g.fillStyle = '#fff';
  g.globalAlpha = 0.85;
  g.fillText(text, 256, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Checker tile for the counter front / booth base accents.
export function tileTexture(repeat = 4, a = '#dfe7ee', b = '#9fb4c4') {
  const [c, g] = makeCanvas(256, 256);
  const n = 4, cell = 256 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = (i + j) % 2 === 0 ? a : b;
    g.fillRect(i * cell, j * cell, cell, cell);
  }
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i * cell); g.lineTo(256, i * cell); g.stroke();
  }
  return texFromCanvas(c, repeat);
}