// Lantern Vale renderer: terrain, river, roads, landmarks, people, HUD, maps.
import { WORLD, LANDMARKS, RIVER, LAKE, ROADS, HOUSES, TREES, ROCKS, FLOWERS, LAMPS, hash2 } from './world.js';

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function path(c, pts, cam) {
  c.beginPath();
  pts.forEach(([x, y], i) => i ? c.lineTo(x - cam.x, y - cam.y) : c.moveTo(x - cam.x, y - cam.y));
}
const inView = (x, y, cam, W, H, m = 140) => x > cam.x - m && x < cam.x + W + m && y > cam.y - m && y < cam.y + H + m;

export function drawTerrain(c, cam, W, H, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#79b657'); g.addColorStop(0.55, '#5da24e'); g.addColorStop(1, '#4c8f46');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // Mown meadow patches on a coarse deterministic grid.
  const cell = 240;
  for (let gy = Math.floor(cam.y / cell); gy * cell < cam.y + H; gy++)
    for (let gx = Math.floor(cam.x / cell); gx * cell < cam.x + W; gx++) {
      const h = hash2(gx, gy);
      if (h < 0.45) continue;
      c.fillStyle = h > 0.8 ? 'rgba(214,196,110,0.20)' : 'rgba(255,255,255,0.06)';
      c.beginPath();
      c.ellipse(gx * cell - cam.x + 120, gy * cell - cam.y + 120, 150, 95, h * 3, 0, 6.29);
      c.fill();
    }
  // Golden wheat fields near the market and windmill.
  for (const [fx, fy] of [[1450, 3050], [3950, 2650], [900, 2550]]) {
    if (!inView(fx, fy, cam, W, H, 420)) continue;
    c.fillStyle = '#d9b45c'; roundRect(c, fx - cam.x - 260, fy - cam.y - 130, 520, 260, 26); c.fill();
    c.strokeStyle = 'rgba(150,105,30,0.45)'; c.lineWidth = 3;
    for (let i = -5; i <= 5; i++) {
      c.beginPath(); c.moveTo(fx - cam.x - 250, fy - cam.y + i * 24);
      c.lineTo(fx - cam.x + 250, fy - cam.y + i * 24); c.stroke();
    }
  }
  drawRiver(c, cam, W, H, t);
  drawRoads(c, cam);
  drawBridge(c, cam, W, H);
  // Flowers, rocks.
  for (const f of FLOWERS) {
    if (!inView(f.x, f.y, cam, W, H, 20)) continue;
    c.fillStyle = f.c; c.beginPath(); c.arc(f.x - cam.x, f.y - cam.y, 3.2, 0, 6.29); c.fill();
  }
  for (const r of ROCKS) {
    if (!inView(r.x, r.y, cam, W, H)) continue;
    // Rounded, moss-capped boulder clusters in warm stone tones: they sit
    // in the grass instead of reading as stray grey polygons.
    c.save(); c.translate(r.x - cam.x, r.y - cam.y); c.rotate(r.r); c.scale(r.s, r.s);
    c.fillStyle = 'rgba(0,0,0,0.20)'; c.beginPath(); c.ellipse(3, 10, 24, 8, 0, 0, 6.29); c.fill();
    const boulder = (bx, by, rx, ry, base, top) => {
      c.fillStyle = base; c.beginPath(); c.ellipse(bx, by, rx, ry, 0, 0, 6.29); c.fill();
      c.fillStyle = top; c.beginPath(); c.ellipse(bx - rx * 0.18, by - ry * 0.38, rx * 0.72, ry * 0.55, -0.25, 0, 6.29); c.fill();
      c.strokeStyle = 'rgba(84,74,58,0.45)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(bx, by, rx, ry, 0, 0.15, 2.9); c.stroke();
    };
    boulder(-13, 5, 13, 9, '#93876f', '#b3a68c');
    boulder(12, 6, 11, 8, '#8a7c66', '#aa9c80');
    boulder(0, -3, 17, 13, '#9c8f76', '#c0b198');
    c.fillStyle = 'rgba(96,140,74,0.85)';
    c.beginPath(); c.ellipse(-5, -13, 9, 4.5, -0.3, 0, 6.29); c.fill();
    c.beginPath(); c.ellipse(7, -10, 6, 3.5, 0.4, 0, 6.29); c.fill();
    c.strokeStyle = 'rgba(70,120,58,0.9)'; c.lineWidth = 2; c.lineCap = 'round';
    for (const gx of [-20, -16, 17, 21]) {
      c.beginPath(); c.moveTo(gx, 11); c.quadraticCurveTo(gx + 2, 4, gx + 5, 1); c.stroke();
    }
    c.restore();
  }
}

function drawRiver(c, cam, W, H, t) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  // Sandy banks, then layered water.
  for (const [wdt, col] of [[196, '#e3d29b'], [168, '#3f8fb5'], [138, '#4fa8c9'], [92, '#6fc3dd']]) {
    c.strokeStyle = col; c.lineWidth = wdt; path(c, RIVER, cam); c.stroke();
    c.fillStyle = col; c.beginPath();
    c.ellipse(LAKE.x - cam.x, LAKE.y - cam.y, LAKE.rx * wdt / 168, LAKE.ry * wdt / 168, 0, 0, 6.29); c.fill();
  }
  // Moving sparkles on the current.
  c.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 90; i++) {
    const seg = Math.floor(hash2(i, 7) * (RIVER.length - 1));
    const f = (hash2(i, 13) + t * 0.018) % 1;
    const x = RIVER[seg][0] + (RIVER[seg + 1][0] - RIVER[seg][0]) * f + (hash2(i, 3) - 0.5) * 90;
    const y = RIVER[seg][1] + (RIVER[seg + 1][1] - RIVER[seg][1]) * f + (hash2(i, 5) - 0.5) * 90;
    if (!inView(x, y, cam, W, H, 10)) continue;
    c.beginPath(); c.ellipse(x - cam.x, y - cam.y, 12, 3, 0.6, 0, 6.29); c.fill();
  }

}

function drawBridge(c, cam, W, H) {
  // Mistfall Bridge: stone arch over the Sera.
  const bx = 3050 - cam.x, by = 1750 - cam.y;
  if (bx > -320 && bx < W + 320 && by > -200 && by < H + 200) {
    c.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(c, bx - 190, by - 30, 380, 86, 16); c.fill();
    // Warm timber deck with plank seams, side rails and lantern posts, so
    // the crossing reads as a built bridge rather than a grey slab.
    c.fillStyle = '#9a6b42'; roundRect(c, bx - 190, by - 46, 380, 92, 16); c.fill();
    c.fillStyle = '#b38152'; roundRect(c, bx - 190, by - 46, 380, 30, 14); c.fill();
    c.strokeStyle = 'rgba(90,58,32,0.65)'; c.lineWidth = 3;
    for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(bx + i * 42, by - 46); c.lineTo(bx + i * 42, by + 46); c.stroke(); }
    c.strokeStyle = 'rgba(90,58,32,0.4)'; c.lineWidth = 2;
    for (const ry of [-16, 14]) { c.beginPath(); c.moveTo(bx - 186, by + ry); c.lineTo(bx + 186, by + ry); c.stroke(); }
    c.fillStyle = '#6d4a2f';
    roundRect(c, bx - 196, by - 58, 392, 14, 7); c.fill();
    roundRect(c, bx - 196, by + 44, 392, 14, 7); c.fill();
    for (const sx of [-178, -90, 0, 90, 178]) for (const sy of [-51, 51]) {
      c.fillStyle = '#5a3d24'; c.beginPath(); c.arc(bx + sx, by + sy, 9, 0, 6.29); c.fill();
      const glow = c.createRadialGradient(bx + sx, by + sy, 1, bx + sx, by + sy, 30);
      glow.addColorStop(0, 'rgba(255,214,120,0.85)'); glow.addColorStop(1, 'rgba(255,190,80,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(bx + sx, by + sy, 30, 0, 6.29); c.fill();
      c.fillStyle = '#ffe1a0'; c.beginPath(); c.arc(bx + sx, by + sy, 4.5, 0, 6.29); c.fill();
    }
  }
}

function drawRoads(c, cam) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [wdt, col] of [[64, '#c9a86a'], [50, '#dcbd82'], [40, '#e8cd97']]) {
    c.strokeStyle = col; c.lineWidth = wdt;
    for (const road of ROADS) { path(c, road, cam); c.stroke(); }
  }
  // Cobbled village square.
  c.fillStyle = '#d8c49a'; c.beginPath();
  c.ellipse(1200 - cam.x, 2100 - cam.y, 300, 215, 0, 0, 6.29); c.fill();
  c.strokeStyle = 'rgba(140,115,70,0.35)'; c.lineWidth = 3;
  for (let r = 60; r < 300; r += 55) { c.beginPath(); c.ellipse(1200 - cam.x, 2100 - cam.y, r, r * 0.72, 0, 0, 6.29); c.stroke(); }
}

export function drawTree(c, x, y, s, hue, t) {
  const sway = Math.sin(t * 0.9 + x * 0.01) * 2;
  c.fillStyle = 'rgba(0,0,0,0.20)'; c.beginPath(); c.ellipse(x + 8 * s, y + 6 * s, 30 * s, 11 * s, 0, 0, 6.29); c.fill();
  c.fillStyle = '#6d4a2f'; c.fillRect(x - 4 * s, y - 16 * s, 8 * s, 22 * s);
  const greens = hue > 0.86 ? ['#d98a4b', '#e8a558', '#c97336'] : hue > 0.72 ? ['#7fb069', '#95c47d', '#679c52'] : ['#2f7d3e', '#3f9a4e', '#57b25e'];
  greens.forEach((col, i) => {
    c.fillStyle = col; c.beginPath();
    c.arc(x + sway + (i - 1) * 17 * s, y - (30 + (i === 1 ? 16 : 0)) * s, (27 - i * 3) * s, 0, 6.29); c.fill();
  });
  c.fillStyle = 'rgba(255,255,220,0.35)'; c.beginPath();
  c.arc(x + sway - 9 * s, y - 52 * s, 10 * s, 0, 6.29); c.fill();
}

export function drawHouse(c, h, cam, t, night) {
  const x = h.x - cam.x, y = h.y - cam.y;
  c.fillStyle = 'rgba(0,0,0,0.22)'; roundRect(c, x - h.w / 2 + 8, y - h.h / 2 + 14, h.w, h.h, 10); c.fill();
  c.fillStyle = '#f3e5c8'; roundRect(c, x - h.w / 2, y - h.h / 2, h.w, h.h, 8); c.fill();
  c.strokeStyle = '#8a6d4f'; c.lineWidth = 5; roundRect(c, x - h.w / 2, y - h.h / 2, h.w, h.h, 8); c.stroke();
  // Roof with ridge shading.
  c.fillStyle = h.roof; c.beginPath();
  c.moveTo(x - h.w / 2 - 14, y - h.h / 2 + 6); c.lineTo(x, y - h.h / 2 - 52);
  c.lineTo(x + h.w / 2 + 14, y - h.h / 2 + 6); c.lineTo(x + h.w / 2 - 8, y - h.h / 2 + 26);
  c.lineTo(x - h.w / 2 + 8, y - h.h / 2 + 26); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.20)'; c.beginPath();
  c.moveTo(x - h.w / 2 - 14, y - h.h / 2 + 6); c.lineTo(x, y - h.h / 2 - 52);
  c.lineTo(x, y - h.h / 2 + 26); c.lineTo(x - h.w / 2 + 8, y - h.h / 2 + 26); c.closePath(); c.fill();
  c.fillStyle = '#7a5a3a'; roundRect(c, x - 15, y + 4, 30, 44, 12); c.fill();
  c.fillStyle = '#ffd166'; c.beginPath(); c.arc(x + 8, y + 26, 3, 0, 6.29); c.fill();
  c.fillStyle = night > 0.35 ? '#ffd166' : '#bfe3ef';
  for (const wx of [-h.w / 2 + 20, h.w / 2 - 42]) {
    roundRect(c, x + wx, y - 16, 22, 24, 4); c.fill();
    c.strokeStyle = '#8a6d4f'; c.lineWidth = 2.5; roundRect(c, x + wx, y - 16, 22, 24, 4); c.stroke();
    c.beginPath(); c.moveTo(x + wx + 11, y - 16); c.lineTo(x + wx + 11, y + 8); c.stroke();
    // Flower box under every window.
    c.fillStyle = '#6d4a2f'; roundRect(c, x + wx - 2, y + 9, 26, 8, 3); c.fill();
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ['#ff8fab', '#ffd166', '#c3a6ff', '#ffffff'][i];
      c.beginPath(); c.arc(x + wx + 3 + i * 6, y + 8, 3.2, 0, 6.29); c.fill();
    }
    c.fillStyle = night > 0.35 ? '#ffd166' : '#bfe3ef';
  }
  // Chimney with a lazy curl of smoke.
  c.fillStyle = '#9c8f76'; roundRect(c, x + h.w / 2 - 34, y - h.h / 2 - 44, 18, 34, 3); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(x + h.w / 2 - 25 + Math.sin(t * 1.4 + i * 1.7 + x * 0.01) * 5, y - h.h / 2 - 54 - i * 15, 6 + i * 3, 0, 6.29);
    c.fill();
  }
  if (night > 0.3) {
    const gl = c.createRadialGradient(x, y, 4, x, y, 95);
    gl.addColorStop(0, `rgba(255,190,90,${0.34 * night})`); gl.addColorStop(1, 'rgba(255,190,90,0)');
    c.fillStyle = gl; c.beginPath(); c.arc(x, y, 95, 0, 6.29); c.fill();
  }
}

export function drawLandmark(c, l, cam, t, state) {
  const x = l.x - cam.x, y = l.y - cam.y;
  c.save(); c.translate(x, y);
  if (l.id === 'tower') {
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(10, 66, 78, 20, 0, 0, 6.29); c.fill();
    const g = c.createLinearGradient(-46, 0, 46, 0);
    g.addColorStop(0, '#8d8577'); g.addColorStop(0.5, '#cfc6b2'); g.addColorStop(1, '#7c7466');
    c.fillStyle = g; c.beginPath();
    c.moveTo(-46, 66); c.lineTo(-30, -150); c.lineTo(30, -150); c.lineTo(46, 66); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(90,80,60,0.5)'; c.lineWidth = 3;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-42 + i * 3, 30 - i * 34); c.lineTo(42 - i * 3, 30 - i * 34); c.stroke(); }
    c.fillStyle = '#5a4a6e'; c.beginPath();
    c.moveTo(-52, -148); c.lineTo(0, -232); c.lineTo(52, -148); c.closePath(); c.fill();
    const lit = state.towerLit;
    const glow = c.createRadialGradient(0, -168, 4, 0, -168, lit ? 210 : 70);
    glow.addColorStop(0, lit ? 'rgba(255,225,140,0.95)' : 'rgba(200,200,210,0.35)');
    glow.addColorStop(1, 'rgba(255,210,100,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(0, -168, lit ? 210 : 70, 0, 6.29); c.fill();
    c.fillStyle = lit ? '#ffe9a8' : '#6b7280'; roundRect(c, -24, -196, 48, 56, 20); c.fill();
    c.strokeStyle = '#4a3f2a'; c.lineWidth = 5; roundRect(c, -24, -196, 48, 56, 20); c.stroke();
    if (lit) { // rotating light beams
      c.fillStyle = 'rgba(255,230,160,0.13)';
      for (const a of [t * 0.25, t * 0.25 + Math.PI]) {
        c.beginPath(); c.moveTo(0, -168);
        c.lineTo(Math.cos(a - 0.09) * 560, -168 + Math.sin(a - 0.09) * 560);
        c.lineTo(Math.cos(a + 0.09) * 560, -168 + Math.sin(a + 0.09) * 560);
        c.closePath(); c.fill();
      }
    }
  } else if (l.id === 'windmill') {
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(8, 72, 70, 18, 0, 0, 6.29); c.fill();
    c.fillStyle = '#e8dcc0'; c.beginPath();
    c.moveTo(-40, 72); c.lineTo(-24, -110); c.lineTo(24, -110); c.lineTo(40, 72); c.closePath(); c.fill();
    c.fillStyle = '#a8483f'; c.beginPath();
    c.moveTo(-36, -108); c.lineTo(0, -168); c.lineTo(36, -108); c.closePath(); c.fill();
    c.save(); c.translate(0, -118); c.rotate(t * 0.35);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.fillStyle = '#f7f0dc'; c.beginPath();
      c.moveTo(0, 0); c.lineTo(16, -128); c.lineTo(44, -118); c.lineTo(10, 0); c.closePath(); c.fill();
      c.strokeStyle = '#8a6d4f'; c.lineWidth = 3; c.stroke();
    }
    c.restore();
    c.fillStyle = '#5a4632'; c.beginPath(); c.arc(0, -118, 11, 0, 6.29); c.fill();
  } else if (l.id === 'ruins') {
    for (const [px, ph] of [[-110, 120], [-40, 175], [40, 140], [115, 90]]) {
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(px - 14, 46, 40, 12);
      const g = c.createLinearGradient(px - 16, 0, px + 16, 0);
      g.addColorStop(0, '#b8a888'); g.addColorStop(0.5, '#e6dcc0'); g.addColorStop(1, '#a39474');
      c.fillStyle = g; c.fillRect(px - 16, 50 - ph, 32, ph);
      c.fillStyle = '#8a7c5f'; c.fillRect(px - 21, 44 - ph, 42, 12);
    }
    c.fillStyle = '#e6dcc0'; c.fillRect(-128, -138, 256, 20);
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(0, -168, 24, 0, 6.29); c.fill();
    c.strokeStyle = '#d9a441'; c.lineWidth = 5;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.283 + t * 0.1;
      c.beginPath(); c.moveTo(Math.cos(a) * 32, -168 + Math.sin(a) * 32);
      c.lineTo(Math.cos(a) * 46, -168 + Math.sin(a) * 46); c.stroke();
    }
  } else if (l.id === 'cave') {
    c.fillStyle = '#6e6a7d'; c.beginPath();
    c.moveTo(-150, 70); c.lineTo(-90, -90); c.lineTo(0, -150); c.lineTo(100, -80); c.lineTo(150, 70);
    c.closePath(); c.fill();
    c.fillStyle = '#8b86a0'; c.beginPath();
    c.moveTo(-90, -90); c.lineTo(0, -150); c.lineTo(30, 70); c.lineTo(-60, 70); c.closePath(); c.fill();
    c.fillStyle = '#241f33'; c.beginPath();
    c.ellipse(0, 26, 52, 62, 0, Math.PI, 0); c.lineTo(52, 70); c.lineTo(-52, 70); c.closePath(); c.fill();
    for (const [cx, cy, s] of [[-95, 30, 1], [95, 42, 0.8], [-70, -30, 0.6], [72, -18, 0.7]]) {
      c.fillStyle = '#b79cff'; c.beginPath();
      c.moveTo(cx, cy - 44 * s); c.lineTo(cx + 15 * s, cy + 8 * s); c.lineTo(cx - 15 * s, cy + 8 * s);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath();
      c.moveTo(cx, cy - 44 * s); c.lineTo(cx + 6 * s, cy); c.lineTo(cx - 4 * s, cy); c.closePath(); c.fill();
    }
  } else if (l.id === 'market') {
    for (const [sx, col] of [[-120, '#c0392b'], [0, '#2e7d6b'], [120, '#7d5ba6']]) {
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(sx - 52, 34, 116, 14);
      c.fillStyle = '#8a6d4f'; c.fillRect(sx - 52, -6, 104, 44);
      for (let i = 0; i < 5; i++) {
        c.fillStyle = i % 2 ? '#f7f0dc' : col;
        c.beginPath(); c.moveTo(sx - 62 + i * 25, -6); c.lineTo(sx - 50 + i * 25, -58);
        c.lineTo(sx - 37 + i * 25, -6); c.closePath(); c.fill();
      }
      c.fillStyle = '#e8a558';
      for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(sx - 34 + i * 23, 12, 9, 0, 6.29); c.fill(); }
    }
  } else if (l.id === 'harbor') {
    c.fillStyle = '#8a6d4f'; c.fillRect(-170, -16, 250, 30);
    c.strokeStyle = '#6d5236'; c.lineWidth = 4;
    for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(-160 + i * 34, -16); c.lineTo(-160 + i * 34, 14); c.stroke(); }
    for (const [px, py] of [[-150, 60], [-40, 84], [70, 58]]) {
      c.fillStyle = '#7a4a3a'; c.beginPath();
      c.moveTo(px - 46, py); c.lineTo(px + 46, py); c.lineTo(px + 30, py + 24); c.lineTo(px - 30, py + 24);
      c.closePath(); c.fill();
      c.strokeStyle = '#5a4632'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 62); c.stroke();
      c.fillStyle = '#f7f0dc'; c.beginPath();
      c.moveTo(px, py - 62); c.lineTo(px + 34, py - 6); c.lineTo(px, py - 6); c.closePath(); c.fill();
    }
  } else if (l.id === 'village') {
    // Fountain at the square's heart.
    c.fillStyle = '#b8ab90'; c.beginPath(); c.ellipse(0, 8, 74, 40, 0, 0, 6.29); c.fill();
    c.fillStyle = '#5fb6d9'; c.beginPath(); c.ellipse(0, 2, 60, 31, 0, 0, 6.29); c.fill();
    c.fillStyle = '#cfc2a4'; c.fillRect(-8, -58, 16, 58);
    c.fillStyle = '#b8ab90'; c.beginPath(); c.ellipse(0, -52, 30, 13, 0, 0, 6.29); c.fill();
    c.fillStyle = '#7fd0ea'; c.beginPath(); c.ellipse(0, -55, 24, 10, 0, 0, 6.29); c.fill();
    const fglow = c.createRadialGradient(0, -72, 2, 0, -72, 54);
    fglow.addColorStop(0, 'rgba(255,225,150,0.9)'); fglow.addColorStop(1, 'rgba(255,200,90,0)');
    c.fillStyle = fglow; c.beginPath(); c.arc(0, -72, 54, 0, 6.29); c.fill();
    c.fillStyle = '#ffe9a8'; roundRect(c, -10, -88, 20, 26, 7); c.fill();
    c.strokeStyle = '#6d5236'; c.lineWidth = 3; roundRect(c, -10, -88, 20, 26, 7); c.stroke();
    c.fillStyle = 'rgba(190,235,255,0.9)';
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.283, r = 34 + Math.sin(t * 4 + i) * 7;
      c.beginPath(); c.arc(Math.cos(a) * r, -30 + Math.abs(Math.sin(a)) * 28, 4, 0, 6.29); c.fill();
    }
    // Festival bunting strung across the square.
    for (const [ax, ay, bx2, by2] of [[-300, -190, 300, -170], [-290, 170, 310, 190]]) {
      c.strokeStyle = 'rgba(90,70,45,0.8)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(ax, ay);
      c.quadraticCurveTo(0, Math.max(ay, by2) + 74, bx2, by2); c.stroke();
      for (let i = 1; i < 14; i++) {
        const f = i / 14, px = ax + (bx2 - ax) * f;
        const py = ay + (by2 - ay) * f + Math.sin(f * Math.PI) * 62;
        c.fillStyle = ['#ff8fab', '#ffd166', '#7fd0ea', '#95c47d', '#c3a6ff'][i % 5];
        c.beginPath(); c.moveTo(px - 10, py); c.lineTo(px + 10, py); c.lineTo(px, py + 20);
        c.closePath(); c.fill();
      }
    }
  }
  c.restore();
}

export function drawPerson(c, x, y, color, dir, walk, name, isPlayer, t) {
  const bob = Math.abs(Math.sin(walk)) * 4;
  c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(x, y + 16, 17, 7, 0, 0, 6.29); c.fill();
  // Legs and boots.
  c.strokeStyle = '#4a3b2c'; c.lineWidth = 7; c.lineCap = 'round';
  const swing = Math.sin(walk) * 10;
  c.beginPath(); c.moveTo(x - 5, y + 2 - bob); c.lineTo(x - 5 + swing, y + 16); c.stroke();
  c.beginPath(); c.moveTo(x + 5, y + 2 - bob); c.lineTo(x + 5 - swing, y + 16); c.stroke();
  // Cloak / tunic.
  const g = c.createLinearGradient(x, y - 34, x, y + 8);
  g.addColorStop(0, color); g.addColorStop(1, shade(color, -42));
  c.fillStyle = g; c.beginPath();
  c.moveTo(x - 15, y + 6 - bob); c.quadraticCurveTo(x - 17, y - 26 - bob, x, y - 30 - bob);
  c.quadraticCurveTo(x + 17, y - 26 - bob, x + 15, y + 6 - bob);
  c.quadraticCurveTo(x, y + 13 - bob, x - 15, y + 6 - bob); c.fill();
  c.fillStyle = '#f2c894'; c.beginPath(); c.arc(x, y - 40 - bob, 11, 0, 6.29); c.fill();
  // Hair / hood.
  c.fillStyle = isPlayer ? '#2e6b5e' : shade(color, -60);
  c.beginPath(); c.arc(x, y - 44 - bob, 12, Math.PI * 0.95, Math.PI * 2.05); c.fill();
  c.fillRect(x - 12, y - 46 - bob, 24, 6);
  // Eyes toward facing.
  c.fillStyle = '#2b2118';
  c.beginPath(); c.arc(x + dir.x * 4 - 4, y - 39 - bob + dir.y * 2, 1.8, 0, 6.29); c.fill();
  c.beginPath(); c.arc(x + dir.x * 4 + 4, y - 39 - bob + dir.y * 2, 1.8, 0, 6.29); c.fill();
  if (isPlayer) {
    // The traveller's lantern, always lit.
    const lx = x + 20 + dir.x * 6, ly = y - 12 - bob + Math.sin(t * 3) * 2;
    const glow = c.createRadialGradient(lx, ly, 2, lx, ly, 66);
    glow.addColorStop(0, 'rgba(255,214,120,0.75)'); glow.addColorStop(1, 'rgba(255,190,80,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(lx, ly, 66, 0, 6.29); c.fill();
    c.strokeStyle = '#4a3b2c'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x + 12, y - 22 - bob); c.lineTo(lx, ly - 10); c.stroke();
    c.fillStyle = '#ffe1a0'; roundRect(c, lx - 7, ly - 10, 14, 18, 4); c.fill();
    c.strokeStyle = '#6d5236'; c.lineWidth = 2.5; roundRect(c, lx - 7, ly - 10, 14, 18, 4); c.stroke();
  }
  if (name) {
    c.font = 'bold 15px Georgia, serif'; c.textAlign = 'center';
    c.fillStyle = 'rgba(20,16,8,0.55)';
    const w = c.measureText(name).width + 16;
    roundRect(c, x - w / 2, y - 82 - bob, w, 22, 11); c.fill();
    c.fillStyle = '#ffeec4'; c.fillText(name, x, y - 66 - bob);
  }
}
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export function drawBoat(c, x, y, angle, t, occupied) {
  c.save(); c.translate(x, y); c.rotate(angle);
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.beginPath(); c.ellipse(-30, 0, 42 + Math.sin(t * 5) * 5, 13, 0, 0, 6.29); c.fill();
  c.fillStyle = '#8a5a3a'; c.beginPath();
  c.moveTo(-44, -16); c.quadraticCurveTo(30, -20, 52, 0); c.quadraticCurveTo(30, 20, -44, 16);
  c.quadraticCurveTo(-54, 0, -44, -16); c.fill();
  c.fillStyle = '#a8744c'; c.beginPath();
  c.moveTo(-36, -11); c.quadraticCurveTo(26, -14, 42, 0); c.quadraticCurveTo(26, 14, -36, 11);
  c.quadraticCurveTo(-44, 0, -36, -11); c.fill();
  c.fillStyle = '#6d4a2f'; c.fillRect(-14, -13, 10, 26); c.fillRect(14, -12, 9, 24);
  c.strokeStyle = '#5a4632'; c.lineWidth = 4; c.lineCap = 'round';
  const row = occupied ? Math.sin(t * 6) * 14 : 0;
  c.beginPath(); c.moveTo(-8, -10); c.lineTo(-22 + row, -38); c.stroke();
  c.beginPath(); c.moveTo(-8, 10); c.lineTo(-22 - row, 38); c.stroke();
  // Bow lantern.
  const glow = c.createRadialGradient(46, 0, 2, 46, 0, 52);
  glow.addColorStop(0, 'rgba(255,214,120,0.8)'); glow.addColorStop(1, 'rgba(255,190,80,0)');
  c.fillStyle = glow; c.beginPath(); c.arc(46, 0, 52, 0, 6.29); c.fill();
  c.fillStyle = '#ffe1a0'; c.beginPath(); c.arc(46, 0, 6, 0, 6.29); c.fill();
  c.restore();
}

export function drawLamp(c, x, y, night, t) {
  c.strokeStyle = '#4a3b2c'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(x, y + 16); c.lineTo(x, y - 34); c.stroke();
  const glow = c.createRadialGradient(x, y - 40, 2, x, y - 40, 58);
  glow.addColorStop(0, `rgba(255,214,120,${0.25 + night * 0.6})`); glow.addColorStop(1, 'rgba(255,190,80,0)');
  c.fillStyle = glow; c.beginPath(); c.arc(x, y - 40, 58, 0, 6.29); c.fill();
  c.fillStyle = '#ffe1a0'; roundRect(c, x - 7, y - 50, 14, 19, 4); c.fill();
  c.strokeStyle = '#6d5236'; c.lineWidth = 2.5; roundRect(c, x - 7, y - 50, 14, 19, 4); c.stroke();
}

export function drawWorldObjects(c, cam, W, H, t, state) {
  const drawables = [];
  for (const h of HOUSES) if (inView(h.x, h.y, cam, W, H, 260)) drawables.push({ y: h.y + 50, f: () => drawHouse(c, h, cam, t, state.night) });
  for (const l of LANDMARKS) if (inView(l.x, l.y, cam, W, H, 640)) drawables.push({ y: l.y + 70, f: () => drawLandmark(c, l, cam, t, state) });
  for (const tr of TREES) if (inView(tr.x, tr.y, cam, W, H, 90)) drawables.push({ y: tr.y, f: () => drawTree(c, tr.x - cam.x, tr.y - cam.y, tr.s, tr.hue, t) });
  for (const lamp of LAMPS) if (inView(lamp.x, lamp.y, cam, W, H, 80)) drawables.push({ y: lamp.y, f: () => drawLamp(c, lamp.x - cam.x, lamp.y - cam.y, state.night, t) });
  return drawables;
}
export { LANDMARKS, ROADS, RIVER, LAKE, WORLD };
