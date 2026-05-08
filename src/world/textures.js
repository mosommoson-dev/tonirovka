// Procedurally generated textures (canvas → CanvasTexture). All cached.
import * as THREE from 'three';

const CACHE = new Map();
function cache(key, build) {
  if (CACHE.has(key)) return CACHE.get(key);
  const v = build();
  CACHE.set(key, v);
  return v;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// ─── ASPHALT (wet, with cracks) ───
export function asphaltTexture() {
  return cache('asphalt', () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1a1c22';
    ctx.fillRect(0, 0, 512, 512);
    // pebbles
    for (let i = 0; i < 4500; i++) {
      const g = 18 + Math.random() * 30;
      ctx.fillStyle = `rgba(${g},${g},${g + 6},${0.3 + Math.random() * 0.4})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.2, 1.2);
    }
    // wet patches
    for (let i = 0; i < 8; i++) {
      const x = Math.random() * 512, y = Math.random() * 512, r = 30 + Math.random() * 80;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(40,55,80,0.4)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // cracks
    ctx.strokeStyle = '#0c0d12';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      let x = Math.random() * 512, y = Math.random() * 512;
      ctx.moveTo(x, y);
      for (let j = 0; j < 8; j++) {
        x += (Math.random() - 0.5) * 60;
        y += (Math.random() - 0.5) * 60;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

// ─── ROAD with double-yellow & dashed white ───
export function roadTexture() {
  return cache('road', () => {
    const w = 256, h = 1024;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#15171c';
    ctx.fillRect(0, 0, w, h);
    // pebbles
    for (let i = 0; i < 3500; i++) {
      const g = 18 + Math.random() * 26;
      ctx.fillStyle = `rgba(${g},${g},${g + 4},${0.25 + Math.random() * 0.3})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
    }
    // double yellow center
    ctx.fillStyle = '#e9c849';
    ctx.fillRect(w / 2 - 6, 0, 3, h);
    ctx.fillRect(w / 2 + 3, 0, 3, h);
    // edge solid white
    ctx.fillStyle = '#dadce0';
    ctx.fillRect(8, 0, 3, h);
    ctx.fillRect(w - 11, 0, 3, h);
    // dashed lane lines
    ctx.fillStyle = '#dadce0';
    for (let y = 0; y < h; y += 80) {
      ctx.fillRect(w / 4 - 1.5, y, 3, 38);
      ctx.fillRect(3 * w / 4 - 1.5, y, 3, 38);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

// ─── SIDEWALK panels ───
export function sidewalkTexture() {
  return cache('sidewalk', () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3d3f44';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#2a2c30';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= 256; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
    for (let y = 0; y <= 256; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    // grime
    for (let i = 0; i < 1500; i++) {
      const g = 50 + Math.random() * 30;
      ctx.fillStyle = `rgba(${g},${g},${g - 5},0.3)`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.2, 1.2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });
}

// ─── PANELKA façade with windows (some lit, some dark) ───
export function panelkaTexture(seed = 0, floors = 9, wide = false) {
  return cache(`panelka-${seed}-${floors}-${wide ? 'w' : 'n'}`, () => {
    const cols = wide ? 14 : 10;
    const w = cols * 32;
    const h = floors * 48 + 40;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    // wall base color (one of: beige, panel-grey, soviet-yellow, faded-white)
    const wallColors = ['#b9a98a', '#a09682', '#9e8e6c', '#bfb59a', '#c9bba0'];
    const base = wallColors[seed % wallColors.length];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // panel seams
    ctx.fillStyle = 'rgba(40,30,20,0.25)';
    for (let x = 0; x < w; x += 32) ctx.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 24) ctx.fillRect(0, y, w, 1);
    // grime streaks
    for (let i = 0; i < 24; i++) {
      const x = Math.random() * w;
      ctx.fillStyle = `rgba(40,30,20,${0.06 + Math.random() * 0.1})`;
      ctx.fillRect(x, Math.random() * 30, 1.5, h);
    }
    // ground floor (commercial / podyezd)
    ctx.fillStyle = '#5a5042';
    ctx.fillRect(0, h - 40, w, 40);
    // windows
    for (let f = 0; f < floors; f++) {
      const yTop = h - 40 - (f + 1) * 48 + 6;
      for (let col = 0; col < cols; col++) {
        const xLeft = col * 32 + 6;
        const lit = Math.random() < 0.45;
        const tv = lit && Math.random() < 0.18;
        const balcony = Math.random() < 0.35;
        if (lit) {
          ctx.fillStyle = tv ? '#5a8aff' : ['#e8c84a', '#f0d062', '#ffd866', '#e0a838'][f % 4];
        } else {
          ctx.fillStyle = '#16140e';
        }
        ctx.fillRect(xLeft, yTop, 20, 30);
        // frame
        ctx.fillStyle = '#3a352c';
        ctx.fillRect(xLeft, yTop + 14, 20, 1);
        ctx.fillRect(xLeft + 9, yTop, 1, 30);
        if (balcony) {
          ctx.fillStyle = 'rgba(30,25,15,0.6)';
          ctx.fillRect(xLeft - 1, yTop + 30, 22, 4);
        }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.minFilter = THREE.LinearMipMapLinearFilter;
    return t;
  });
}

// ─── NEON SIGN with cyrillic text ───
export function neonSignTexture(text, color = '#ff2da0') {
  return cache(`neon-${text}-${color}`, () => {
    const w = 512, h = 128;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.font = 'bold 64px "Russo One", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // glow halo
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, h / 2);
    ctx.shadowBlur = 8;
    ctx.fillText(text, w / 2, h / 2);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.fillText(text, w / 2, h / 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// ─── LICENSE PLATE (RUS style) ───
export function plateTexture(text = 'А777АА') {
  return cache(`plate-${text}`, () => {
    const w = 512, h = 110;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 78px "Russo One", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 24, h / 2);
    // RUS region box
    ctx.strokeRect(w - 88, 2, 86, h - 4);
    ctx.font = 'bold 38px "Russo One", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('77', w - 45, 38);
    ctx.font = 'bold 26px "Russo One", monospace';
    ctx.fillText('RUS', w - 45, 72);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// ─── HEADLIGHTS texture (radial soft white) for fog beams ───
export function softGlowTexture() {
  return cache('softglow', () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// ─── camo pattern for paint ───
export function camoTexture() {
  return cache('camo', () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3a4a2a';
    ctx.fillRect(0, 0, 256, 256);
    const blots = ['#2a3520', '#1f2818', '#4a5a3a', '#544a30'];
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = blots[i % blots.length];
      ctx.beginPath();
      const x = Math.random() * 256, y = Math.random() * 256;
      const r = 20 + Math.random() * 40;
      ctx.ellipse(x, y, r, r * (0.6 + Math.random() * 0.5), Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}
