// Lantern Vale — game state, input, quests, combat, HUD, maps and screens.
import { WORLD, LANDMARKS, QUESTS, NPCS, SHARDS, BUOYS, BRAZIERS, COINS, BOAT_START, isWater, isBridge, distToRoads } from './world.js';
import { drawTerrain, drawWorldObjects, drawPerson, drawBoat, roundRect } from './render.js';
import { initAudio, toggleMute, isMuted, sfx, updateMusic } from './audio.js';

const canvas = document.getElementById('game');
const c = canvas.getContext('2d');
let W = 0, H = 0;
function resize() { W = canvas.width = innerWidth; H = canvas.height = innerHeight; }
addEventListener('resize', resize); resize();

const SAVE_KEY = 'lantern-vale-save-v1';
const freshState = () => ({
  mode: 'title', t: 0, dayT: 0.32, night: 0, rain: 0, rainTarget: 0,
  player: { x: 1200, y: 2240, vx: 0, vy: 0, dir: { x: 0, y: -1 }, walk: 0, hp: 5, maxHp: 5, hurtT: 0 },
  cam: { x: 0, y: 0 }, quest: 0, questCount: 0, shardsHeld: 0, coins: 0,
  towerLit: false, won: false, dialog: null, dialogIdx: 0, toast: '', toastT: 0,
  inBoat: false, boat: { x: BOAT_START.x, y: BOAT_START.y, angle: -1.2 },
  shards: SHARDS.map(s => ({ ...s, taken: false })),
  buoys: BUOYS.map(b => ({ ...b, touched: false })),
  braziers: BRAZIERS.map(b => ({ ...b, lit: false })),
  coinsList: COINS.map(k => ({ ...k })),
  npcs: NPCS.map(n => ({ ...n, tx: n.x, ty: n.y, walk: Math.random() * 6, wait: Math.random() * 4 })),
  wisps: [], particles: [], swingT: 0, stepT: 0, splashT: 0, discovered: { village: true },
  mapOpen: false, paused: false, clickTarget: null, startedAt: Date.now(),
});
let S = freshState();
const keys = {};
let mouse = { x: 0, y: 0 };

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      quest: S.quest, questCount: S.questCount, shardsHeld: S.shardsHeld, coins: S.coins,
      towerLit: S.towerLit, won: S.won, px: S.player.x, py: S.player.y,
      shards: S.shards.map(s => s.taken), buoys: S.buoys.map(b => b.touched),
      braziers: S.braziers.map(b => b.lit), discovered: S.discovered,
    }));
  } catch (e) { /* storage unavailable: play on */ }
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!d) return false;
    Object.assign(S, { quest: d.quest, questCount: d.questCount, shardsHeld: d.shardsHeld, coins: d.coins, towerLit: d.towerLit, won: d.won, discovered: d.discovered || {} });
    S.player.x = d.px; S.player.y = d.py;
    d.shards.forEach((v, i) => S.shards[i].taken = v);
    d.buoys.forEach((v, i) => S.buoys[i].touched = v);
    d.braziers.forEach((v, i) => S.braziers[i].lit = v);
    return true;
  } catch (e) { return false; }
}
const hasSave = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } })();

function toast(msg) { S.toast = msg; S.toastT = 4.2; }
function burst(x, y, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = speed * (0.3 + Math.random());
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.9, max: 0.9, color, r: 2 + Math.random() * 3.5 });
  }
}
function questTarget() {
  const q = QUESTS[S.quest];
  if (!q || S.won) return null;
  if (q.collect === 'shard') { const s = S.shards.find(s => !s.taken); return s && { x: s.x, y: s.y }; }
  if (q.collect === 'buoy') { const b = S.buoys.find(b => !b.touched); return b && { x: b.x, y: b.y }; }
  if (q.collect === 'brazier') { const b = S.braziers.find(b => !b.lit); return b && { x: b.x, y: b.y }; }
  return q.target;
}
function startDialog(lines, onDone) { S.dialog = { lines, onDone }; S.dialogIdx = 0; sfx.talk(); }
function advanceQuest() {
  const q = QUESTS[S.quest];
  sfx.quest(); burst(S.player.x, S.player.y - 30, '#ffd166', 30, 190);
  toast('Quest complete: ' + q.title);
  S.quest++; S.questCount = 0;
  if (S.quest >= QUESTS.length) { S.won = true; sfx.win(); }
  save();
}

// ---- input ---------------------------------------------------------------
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  initAudio();
  if (S.mode === 'title' && (e.key === 'Enter' || e.key === ' ')) startGame(false);
  else if (S.dialog && (e.key === 'e' || e.key === 'E' || e.key === 'Enter' || e.key === ' ')) advanceDialog();
  else if (e.key === 'm' || e.key === 'M') S.mapOpen = !S.mapOpen;
  else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (S.mapOpen) S.mapOpen = false; else S.paused = !S.paused; }
  else if (e.key === 'n' || e.key === 'N') toast(toggleMute() ? 'Sound off' : 'Sound on');
  else if ((e.key === 'e' || e.key === 'E') && S.mode === 'play') interact();
  else if (e.key === ' ' && S.mode === 'play') swing();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
});
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
canvas.addEventListener('mousemove', e => mouse = { x: e.clientX, y: e.clientY });
canvas.addEventListener('click', e => {
  initAudio();
  if (S.mode === 'title') { startGame(e.clientY > H * 0.72 && hasSave); return; }
  if (S.dialog) { advanceDialog(); return; }
  if (S.mapOpen) { S.mapOpen = false; return; }
  if (S.paused) { S.paused = false; return; }
  // Click near the traveller swings the lantern; click far sets a walk-to marker.
  const px = S.player.x - S.cam.x, py = S.player.y - S.cam.y;
  if (Math.hypot(e.clientX - px, e.clientY - py) < 150) swing();
  else S.clickTarget = { x: e.clientX + S.cam.x, y: e.clientY + S.cam.y };
});
function startGame(continueSave) {
  S = freshState(); S.mode = 'play';
  if (continueSave && load()) toast('Welcome back to Lantern Vale');
  else toast('Quest: ' + QUESTS[0].text);
  initAudio();
}
function advanceDialog() {
  S.dialogIdx++;
  if (S.dialogIdx >= S.dialog.lines.length) {
    const done = S.dialog.onDone; S.dialog = null;
    if (done) done();
  } else sfx.talk();
}
function swing() {
  if (S.swingT > 0 || S.inBoat) return;
  S.swingT = 0.38; sfx.swing();
  for (const w of S.wisps) {
    if (Math.hypot(w.x - S.player.x, w.y - S.player.y) < 120) {
      w.hp--; w.vx = (w.x - S.player.x) * 4; w.vy = (w.y - S.player.y) * 4;
      burst(w.x, w.y, '#b79cff', 12);
      if (w.hp <= 0) { burst(w.x, w.y, '#e6dcff', 26, 200); S.coins += 3; toast('Wisp scattered! +3 coins'); }
    }
  }
  S.wisps = S.wisps.filter(w => w.hp > 0);
}
function interact() {
  const p = S.player;
  // Boat boarding / leaving.
  if (S.inBoat) {
    const spots = [[-70, 0], [70, 0], [0, -70], [0, 70], [-110, -60], [110, 60]];
    for (const [dx, dy] of spots) {
      const x = p.x + dx, y = p.y + dy;
      if (!isWater(x, y) || isBridge(x, y)) {
        S.inBoat = false; p.x = x; p.y = y; toast('You step ashore.'); sfx.splash(); return;
      }
    }
    toast('Row closer to a bank to step ashore.'); return;
  }
  if (Math.hypot(S.boat.x - p.x, S.boat.y - p.y) < 95) {
    S.inBoat = true; p.x = S.boat.x; p.y = S.boat.y;
    toast('You push off in the rowboat. WASD to row, E to step ashore.'); sfx.splash(); return;
  }
  // Braziers.
  for (const b of S.braziers) {
    if (!b.lit && Math.hypot(b.x - p.x, b.y - p.y) < 85) {
      b.lit = true; sfx.fire(); burst(b.x, b.y - 30, '#ffb454', 34, 170);
      if (QUESTS[S.quest]?.collect === 'brazier') {
        S.questCount++;
        if (S.questCount >= QUESTS[S.quest].need) startDialog(QUESTS[S.quest].dialog, advanceQuest);
        else toast(`${b.name} lit (${S.questCount}/${QUESTS[S.quest].need})`);
      } else toast(b.name + ' lit');
      save(); return;
    }
  }
  // People.
  const npc = S.npcs.find(n => Math.hypot(n.x - p.x, n.y - p.y) < 85);
  if (npc) talkTo(npc);
}
function talkTo(npc) {
  const q = QUESTS[S.quest];
  if (q && npc.quest === S.quest && q.dialog && !q.collect) {
    startDialog(q.dialog, () => {
      if (S.quest === 2) { S.towerLit = true; burst(2350, 730, '#ffe28a', 60, 260); }
      advanceQuest();
    });
  } else startDialog(npc.lines);
}

// ---- update --------------------------------------------------------------
function update(dt) {
  S.t += dt;
  S.dayT = (S.dayT + dt / 240) % 1;                       // a full day in four minutes
  S.night = Math.max(0, Math.min(1, (Math.cos(S.dayT * 6.283) + 0.25) * 1.5));
  if (Math.random() < dt / 55) S.rainTarget = S.rainTarget ? 0 : 0.75;
  S.rain += (S.rainTarget - S.rain) * dt * 0.4;
  if (S.toastT > 0) S.toastT -= dt;
  updateMusic(dt, S.mode === 'play' && !S.paused);
  // NPCs amble around their homes.
  for (const n of S.npcs) {
    n.wait -= dt;
    if (n.wait <= 0) { n.tx = n.home[0] + (Math.random() - 0.5) * 340; n.ty = n.home[1] + (Math.random() - 0.5) * 260; n.wait = 3 + Math.random() * 5; }
    const dx = n.tx - n.x, dy = n.ty - n.y, d = Math.hypot(dx, dy);
    if (d > 8) { n.x += dx / d * 42 * dt; n.y += dy / d * 42 * dt; n.walk += dt * 7; }
  }
  // Particles and fireflies.
  for (const pt of S.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 60 * dt; pt.life -= dt; }
  S.particles = S.particles.filter(p => p.life > 0);
  if (S.night > 0.4 && Math.random() < dt * 6)
    S.particles.push({ x: S.cam.x + Math.random() * W, y: S.cam.y + Math.random() * H, vx: (Math.random() - 0.5) * 30, vy: -12, life: 2.4, max: 2.4, color: '#ffe28a', r: 2.2 });
  if (S.mode !== 'play' || S.paused || S.mapOpen) return;

  const p = S.player;
  let mx = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  let my = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
  if (mx || my) S.clickTarget = null;
  else if (S.clickTarget && !S.dialog) {
    const dx = S.clickTarget.x - p.x, dy = S.clickTarget.y - p.y, d = Math.hypot(dx, dy);
    if (d < 16) S.clickTarget = null; else { mx = dx / d; my = dy / d; }
  }
  const len = Math.hypot(mx, my) || 1; mx /= len; my /= len;
  const onRoad = distToRoads(p.x, p.y) < 34;
  const speed = S.inBoat ? 330 : (keys['shift'] ? 335 : 225) * (onRoad ? 1.22 : 1);
  const accel = S.inBoat ? 2.2 : 10;
  p.vx += (mx * speed - p.vx) * Math.min(1, accel * dt);
  p.vy += (my * speed - p.vy) * Math.min(1, accel * dt);
  if (S.dialog) { p.vx = p.vy = 0; }
  const nx = Math.max(50, Math.min(WORLD.w - 50, p.x + p.vx * dt));
  const ny = Math.max(50, Math.min(WORLD.h - 50, p.y + p.vy * dt));
  const blocked = (x, y) => S.inBoat ? !isWater(x, y) : (isWater(x, y) && !isBridge(x, y));
  if (!blocked(nx, p.y)) p.x = nx;
  if (!blocked(p.x, ny)) p.y = ny;
  const moving = Math.hypot(p.vx, p.vy);
  if (moving > 24) {
    p.dir = { x: p.vx / moving, y: p.vy / moving };
    p.walk += dt * moving * 0.045;
    S.stepT -= dt;
    if (S.stepT <= 0) { S.stepT = S.inBoat ? 0.55 : 0.34; S.inBoat ? sfx.splash() : sfx.step(); }
    if (S.inBoat && Math.random() < dt * 14)
      S.particles.push({ x: p.x - p.dir.x * 40, y: p.y - p.dir.y * 40, vx: -p.vx * 0.25, vy: -p.vy * 0.25, life: 0.8, max: 0.8, color: '#dff4ff', r: 3 });
  }
  if (S.inBoat) { S.boat.x = p.x; S.boat.y = p.y; if (moving > 24) S.boat.angle = Math.atan2(p.vy, p.vx); }
  if (S.swingT > 0) S.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;

  // Discovery.
  for (const l of LANDMARKS) {
    if (!S.discovered[l.id] && Math.hypot(l.x - p.x, l.y - p.y) < 330) {
      S.discovered[l.id] = true; toast('Discovered: ' + l.name); sfx.shard(); save();
    }
  }
  // Pickups.
  for (const s of S.shards) if (!s.taken && Math.hypot(s.x - p.x, s.y - p.y) < 58) {
    s.taken = true; S.shardsHeld++; sfx.shard(); burst(s.x, s.y - 16, '#ffe28a', 26, 180);
    if (QUESTS[S.quest]?.collect === 'shard') {
      S.questCount++;
      if (S.questCount >= QUESTS[S.quest].need) startDialog(QUESTS[S.quest].dialog, advanceQuest);
      else toast(`Glowshard ${S.questCount}/${QUESTS[S.quest].need}`);
    } else toast('Glowshard found');
    save();
  }
  for (const b of S.buoys) if (!b.touched && Math.hypot(b.x - p.x, b.y - p.y) < 80) {
    b.touched = true; sfx.coin(); burst(b.x, b.y - 14, '#7fe0d4', 22, 160);
    if (QUESTS[S.quest]?.collect === 'buoy') {
      S.questCount++;
      if (S.questCount >= QUESTS[S.quest].need) startDialog(QUESTS[S.quest].dialog, advanceQuest);
      else toast(`Buoy marked ${S.questCount}/${QUESTS[S.quest].need}`);
    }
    save();
  }
  for (const k of S.coinsList) if (!k.taken && Math.hypot(k.x - p.x, k.y - p.y) < 46) {
    k.taken = true; S.coins++; sfx.coin(); burst(k.x, k.y - 10, '#ffd166', 8, 90);
  }
  // Reaching a quest destination on foot.
  const q = QUESTS[S.quest];
  if (q && q.target && S.quest !== 0 && S.quest !== 2 && !S.dialog &&
      Math.hypot(q.target.x - p.x, q.target.y - p.y) < 120) {
    startDialog(q.dialog, advanceQuest);
  }
  // Wisps drift in at dusk and beyond the village.
  if (S.wisps.length < 4 && Math.random() < dt * (0.05 + S.night * 0.16) &&
      Math.hypot(p.x - 1200, p.y - 2100) > 520) {
    const a = Math.random() * 6.283;
    S.wisps.push({ x: p.x + Math.cos(a) * 620, y: p.y + Math.sin(a) * 620, vx: 0, vy: 0, hp: 2, ph: Math.random() * 6 });
  }
  for (const w of S.wisps) {
    const dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy) || 1;
    w.vx += (dx / d * 96 - w.vx) * dt * 1.4; w.vy += (dy / d * 96 - w.vy) * dt * 1.4;
    w.x += w.vx * dt; w.y += w.vy * dt;
    if (d < 44 && p.hurtT <= 0 && !S.inBoat) {
      p.hp--; p.hurtT = 1.1; sfx.hurt(); burst(p.x, p.y - 24, '#ff8fab', 14);
      if (p.hp <= 0) {
        p.hp = p.maxHp; p.x = 1200; p.y = 2240; S.inBoat = false;
        toast('You wake at Emberlight Village, lantern still lit.');
      } else toast('A wisp stings! Swing your lantern (click / Space).');
    }
  }
  // Camera eases after the traveller, looking a little ahead.
  const tx = Math.max(0, Math.min(WORLD.w - W, p.x - W / 2 + p.vx * 0.35));
  const ty = Math.max(0, Math.min(WORLD.h - H, p.y - H / 2 + p.vy * 0.35));
  S.cam.x += (tx - S.cam.x) * Math.min(1, dt * 4.5);
  S.cam.y += (ty - S.cam.y) * Math.min(1, dt * 4.5);
}

// ---- drawing -------------------------------------------------------------
function drawPickups() {
  const t = S.t;
  for (const k of S.coinsList) {
    if (k.taken) continue;
    const x = k.x - S.cam.x, y = k.y - S.cam.y;
    if (x < -30 || y < -30 || x > W + 30 || y > H + 30) continue;
    c.fillStyle = '#ffd166'; c.beginPath(); c.ellipse(x, y + Math.sin(t * 3 + k.x) * 3, 8, 10, 0, 0, 6.29); c.fill();
    c.strokeStyle = '#c9932b'; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#c9932b'; c.font = 'bold 11px Georgia'; c.textAlign = 'center'; c.fillText('c', x, y + 4);
  }
  for (const s of S.shards) {
    if (s.taken) continue;
    const x = s.x - S.cam.x, y = s.y - S.cam.y + Math.sin(t * 2.4 + s.x) * 6;
    const glow = c.createRadialGradient(x, y, 2, x, y, 58);
    glow.addColorStop(0, 'rgba(255,226,138,0.9)'); glow.addColorStop(1, 'rgba(255,210,100,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(x, y, 58, 0, 6.29); c.fill();
    c.fillStyle = '#ffe9a8'; c.beginPath();
    c.moveTo(x, y - 26); c.lineTo(x + 13, y + 6); c.lineTo(x, y + 20); c.lineTo(x - 13, y + 6);
    c.closePath(); c.fill();
    c.strokeStyle = '#d9a441'; c.lineWidth = 2.5; c.stroke();
  }
  for (const b of S.buoys) {
    const x = b.x - S.cam.x, y = b.y - S.cam.y + Math.sin(t * 2 + b.x) * 4;
    c.fillStyle = b.touched ? '#2e9e7b' : '#c0392b';
    c.beginPath(); c.moveTo(x - 16, y + 12); c.lineTo(x + 16, y + 12); c.lineTo(x + 8, y - 20); c.lineTo(x - 8, y - 20);
    c.closePath(); c.fill();
    c.fillStyle = '#f7f0dc'; c.fillRect(x - 12, y - 4, 24, 7);
    if (!b.touched) { c.fillStyle = '#ffe1a0'; c.beginPath(); c.arc(x, y - 27, 5 + Math.sin(t * 5) * 1.6, 0, 6.29); c.fill(); }
  }
  for (const b of S.braziers) {
    const x = b.x - S.cam.x, y = b.y - S.cam.y;
    c.fillStyle = '#5a4632'; c.fillRect(x - 5, y - 6, 10, 34);
    c.fillStyle = '#7a6a4f'; c.beginPath(); c.ellipse(x, y - 12, 30, 13, 0, 0, 6.29); c.fill();
    if (b.lit) {
      const glow = c.createRadialGradient(x, y - 34, 2, x, y - 34, 110);
      glow.addColorStop(0, 'rgba(255,190,90,0.85)'); glow.addColorStop(1, 'rgba(255,150,60,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(x, y - 34, 110, 0, 6.29); c.fill();
      for (let i = 0; i < 3; i++) {
        c.fillStyle = ['#e86a2a', '#f59e42', '#ffd166'][i];
        c.beginPath();
        c.ellipse(x + Math.sin(t * 7 + i * 2) * 5, y - 34 - i * 9, 15 - i * 4, 26 - i * 6, Math.sin(t * 6 + i) * 0.24, 0, 6.29);
        c.fill();
      }
    }
  }
}
function drawQuestMarker() {
  const target = questTarget();
  if (!target || S.mode !== 'play') return;
  const x = target.x - S.cam.x, y = target.y - S.cam.y;
  const bob = Math.sin(S.t * 3.2) * 8;
  if (x > 40 && x < W - 40 && y > 40 && y < H - 40) {
    const glow = c.createRadialGradient(x, y - 70 + bob, 2, x, y - 70 + bob, 54);
    glow.addColorStop(0, 'rgba(255,209,102,0.85)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(x, y - 70 + bob, 54, 0, 6.29); c.fill();
    c.fillStyle = '#ffd166'; c.beginPath();
    c.moveTo(x, y - 34 + bob); c.lineTo(x - 15, y - 66 + bob); c.lineTo(x + 15, y - 66 + bob);
    c.closePath(); c.fill();
    c.strokeStyle = '#8a5a10'; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#5a3d08'; c.font = 'bold 21px Georgia'; c.textAlign = 'center';
    c.fillText('!', x, y - 48 + bob);
  } else {
    // Edge arrow pointing the way, with the distance.
    const cx = Math.max(56, Math.min(W - 56, x)), cy = Math.max(96, Math.min(H - 56, y));
    const a = Math.atan2(y - H / 2, x - W / 2);
    c.save(); c.translate(cx, cy); c.rotate(a);
    c.fillStyle = '#ffd166'; c.beginPath();
    c.moveTo(24, 0); c.lineTo(-14, -15); c.lineTo(-6, 0); c.lineTo(-14, 15); c.closePath(); c.fill();
    c.strokeStyle = '#8a5a10'; c.lineWidth = 2.5; c.stroke(); c.restore();
    const dist = Math.round(Math.hypot(target.x - S.player.x, target.y - S.player.y) / 10);
    c.font = 'bold 15px Georgia'; c.textAlign = 'center';
    c.fillStyle = 'rgba(20,16,8,0.6)'; roundRect(c, cx - 34, cy + 20, 68, 22, 11); c.fill();
    c.fillStyle = '#ffeec4'; c.fillText(dist + ' m', cx, cy + 36);
  }
}
function panel(x, y, w, h, alpha = 0.78) {
  c.fillStyle = `rgba(24,20,14,${alpha})`; roundRect(c, x, y, w, h, 14); c.fill();
  c.strokeStyle = 'rgba(255,209,102,0.55)'; c.lineWidth = 2; roundRect(c, x, y, w, h, 14); c.stroke();
}
function drawHUD() {
  const p = S.player;
  panel(16, 16, 252, 86);
  c.textAlign = 'left'; c.fillStyle = '#ffeec4'; c.font = 'bold 19px Georgia';
  c.fillText('Lantern Vale', 32, 44);
  for (let i = 0; i < p.maxHp; i++) {
    c.fillStyle = i < p.hp ? '#ff6b81' : 'rgba(255,255,255,0.22)';
    c.font = '19px Georgia'; c.fillText('♥', 32 + i * 24, 74);
  }
  c.fillStyle = '#ffd166'; c.font = 'bold 16px Georgia';
  c.fillText(`◆ ${S.shardsHeld}   ● ${S.coins}`, 164, 74);
  // Clock and weather.
  const hour = Math.floor(((S.dayT + 0.25) % 1) * 24);
  panel(W - 196, 16, 180, 52);
  c.fillStyle = '#ffeec4'; c.font = 'bold 16px Georgia'; c.textAlign = 'center';
  c.fillText(`${S.night > 0.55 ? 'Night' : 'Day'} ${String(hour).padStart(2, '0')}:00${S.rain > 0.25 ? ' rain' : ''}${isMuted() ? ' muted' : ''}`, W - 106, 49);
  // Quest tracker.
  const q = QUESTS[S.quest];
  if (q && !S.won) {
    panel(16, 114, 330, 78);
    c.textAlign = 'left'; c.fillStyle = '#ffd166'; c.font = 'bold 16px Georgia';
    c.fillText('Quest ' + (S.quest + 1) + '/6 — ' + q.title, 32, 140);
    c.fillStyle = '#f3e9d2'; c.font = '15px Georgia';
    const suffix = q.collect ? `  (${S.questCount}/${q.need})` : '';
    wrapText(q.text + suffix, 32, 164, 300, 19);
  }
  drawMinimap();
  // Controls hint.
  c.font = '14px Georgia'; c.textAlign = 'center';
  c.fillStyle = 'rgba(20,16,8,0.55)'; roundRect(c, W / 2 - 330, H - 42, 660, 30, 15); c.fill();
  c.fillStyle = '#f3e9d2';
  c.fillText('WASD / arrows move · Shift run · E talk / boat / light · Click walk or swing · M map · Esc pause · N sound', W / 2, H - 22);
  if (S.toastT > 0) {
    c.globalAlpha = Math.min(1, S.toastT);
    c.font = 'bold 19px Georgia';
    const w = c.measureText(S.toast).width + 44;
    panel(W / 2 - w / 2, 76, w, 42, 0.85);
    c.fillStyle = '#ffeec4'; c.textAlign = 'center'; c.fillText(S.toast, W / 2, 104);
    c.globalAlpha = 1;
  }
  // Nearby interact prompt.
  if (!S.dialog) {
    let hint = null;
    if (S.inBoat) hint = 'E — step ashore';
    else if (Math.hypot(S.boat.x - p.x, S.boat.y - p.y) < 95) hint = 'E — take the rowboat';
    else {
      const npc = S.npcs.find(n => Math.hypot(n.x - p.x, n.y - p.y) < 85);
      const br = S.braziers.find(b => !b.lit && Math.hypot(b.x - p.x, b.y - p.y) < 85);
      if (br) hint = 'E — light the ' + br.name;
      else if (npc) hint = `E — talk to ${npc.name}, ${npc.role}`;
    }
    if (hint) {
      c.font = 'bold 17px Georgia';
      const w = c.measureText(hint).width + 40;
      panel(W / 2 - w / 2, H - 96, w, 38, 0.88);
      c.fillStyle = '#ffeec4'; c.textAlign = 'center'; c.fillText(hint, W / 2, H - 71);
    }
  }
}
function wrapText(text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (c.measureText(line + word).width > maxW && line) { c.fillText(line, x, yy); line = ''; yy += lh; }
    line += word + ' ';
  }
  c.fillText(line.trim(), x, yy);
  return yy;
}
function drawMinimap() {
  const mw = 218, mh = 164, x0 = W - mw - 16, y0 = 80;
  panel(x0 - 6, y0 - 6, mw + 12, mh + 12, 0.82);
  drawMapInto(x0, y0, mw, mh, false);
  c.fillStyle = '#ffeec4'; c.font = 'bold 13px Georgia'; c.textAlign = 'left';
  c.fillText('M — map', x0 + 4, y0 + mh - 6);
}
function drawMapInto(x0, y0, mw, mh, big) {
  const sx = mw / WORLD.w, sy = mh / WORLD.h;
  const g = c.createLinearGradient(x0, y0, x0, y0 + mh);
  g.addColorStop(0, '#7fae5c'); g.addColorStop(1, '#57894b');
  c.fillStyle = g; roundRect(c, x0, y0, mw, mh, 10); c.fill();
  c.save(); roundRect(c, x0, y0, mw, mh, 10); c.clip();
  if (big) {
    // Painted regions so the map matches the vale it describes: crystal
    // highlands west, sunspire desert east, market meadows south.
    for (const [rx, ry, rw, rh, col] of [
      [800, 700, 1150, 900, 'rgba(150,130,200,0.30)'],
      [3900, 800, 1150, 950, 'rgba(232,190,110,0.38)'],
      [1750, 2750, 1500, 850, 'rgba(240,220,130,0.28)'],
      [4200, 2300, 1000, 900, 'rgba(120,180,110,0.30)'],
      [1200, 2100, 1100, 900, 'rgba(255,190,150,0.24)'],
    ]) {
      c.fillStyle = col; c.beginPath();
      c.ellipse(x0 + rx * sx, y0 + ry * sy, rw * sx * 0.62, rh * sy * 0.62, 0.4, 0, 6.29); c.fill();
    }
    // Forest stipple away from the roads.
    c.fillStyle = 'rgba(38,92,52,0.55)';
    for (let i = 0; i < 130; i++) {
      const fx = x0 + ((i * 733) % 4600 + 100) * sx, fy = y0 + ((i * 1049) % 3300 + 120) * sy;
      c.beginPath(); c.arc(fx, fy, 5.5, 0, 6.29); c.fill();
      c.beginPath(); c.arc(fx + 7, fy + 3, 4, 0, 6.29); c.fill();
    }
  }
  // River and lake.
  c.strokeStyle = '#4fa8c9'; c.lineWidth = big ? 15 : 7; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath();
  const riverPts = [[2980, -80], [2920, 420], [3120, 900], [2980, 1350], [3050, 1750], [3220, 2150], [3120, 2550], [3350, 2950], [3300, 3400]];
  riverPts.forEach(([x, y], i) => i ? c.lineTo(x0 + x * sx, y0 + y * sy) : c.moveTo(x0 + x * sx, y0 + y * sy));
  c.stroke();
  c.fillStyle = '#4fa8c9'; c.beginPath();
  c.ellipse(x0 + 3350 * sx, y0 + 3120 * sy, 620 * sx, 330 * sy, 0, 0, 6.29); c.fill();
  // Roads — the route across the vale.
  c.strokeStyle = '#e8cd97'; c.lineWidth = big ? 6 : 3;
  for (const road of [[ [1200,2100],[1750,2750],[2600,2900],[3350,2950] ],
                      [ [1200,2100],[1700,1600],[2350,900],[3150,850],[3900,800] ],
                      [ [1200,2100],[900,1400],[800,700] ],
                      [ [2350,900],[2700,1350],[3050,1750],[3600,2050],[4200,2300] ],
                      [ [3350,2950],[3900,2650],[4200,2300] ]]) {
    c.beginPath();
    road.forEach(([x, y], i) => i ? c.lineTo(x0 + x * sx, y0 + y * sy) : c.moveTo(x0 + x * sx, y0 + y * sy));
    c.stroke();
  }
  // Dashed golden route to the quest target.
  const target = questTarget();
  if (target) {
    c.strokeStyle = '#ffd166'; c.lineWidth = big ? 4 : 2.5; c.setLineDash([8, 7]);
    c.beginPath();
    c.moveTo(x0 + S.player.x * sx, y0 + S.player.y * sy);
    c.lineTo(x0 + target.x * sx, y0 + target.y * sy); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ffd166'; c.beginPath();
    c.arc(x0 + target.x * sx, y0 + target.y * sy, big ? 10 : 6, 0, 6.29); c.fill();
    c.fillStyle = '#5a3d08'; c.font = `bold ${big ? 14 : 10}px Georgia`; c.textAlign = 'center';
    c.fillText('!', x0 + target.x * sx, y0 + target.y * sy + (big ? 5 : 3.5));
  }
  for (const l of LANDMARKS) {
    const known = S.discovered[l.id] || big;
    const x = x0 + l.x * sx, y = y0 + l.y * sy;
    c.fillStyle = known ? l.color : 'rgba(255,255,255,0.4)';
    c.beginPath(); c.arc(x, y, big ? 9 : 5, 0, 6.29); c.fill();
    c.strokeStyle = 'rgba(40,30,10,0.7)'; c.lineWidth = 1.6; c.stroke();
    if (big) {
      c.font = 'bold 16px Georgia'; c.textAlign = 'center';
      c.fillStyle = 'rgba(20,16,8,0.65)';
      const w = c.measureText(l.name).width + 14;
      roundRect(c, x - w / 2, y + 12, w, 23, 11); c.fill();
      c.fillStyle = '#ffeec4'; c.fillText(l.name, x, y + 29);
      c.fillStyle = '#2b2118'; c.font = '13px Georgia'; c.fillText(l.icon, x, y + 4.5);
    }
  }
  // The traveller.
  const px = x0 + S.player.x * sx, py = y0 + S.player.y * sy;
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(px, py, big ? 8 : 5, 0, 6.29); c.fill();
  c.strokeStyle = '#2e6b5e'; c.lineWidth = 2.5; c.stroke();
  if (big) {
    // Compass rose, top right.
    const cx = x0 + mw - 46, cy = y0 + 46;
    c.fillStyle = 'rgba(20,16,8,0.55)'; c.beginPath(); c.arc(cx, cy, 30, 0, 6.29); c.fill();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 - Math.PI / 2;
      c.fillStyle = i === 0 ? '#ffd166' : '#f3e9d2';
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
      c.lineTo(cx + Math.cos(a + 2.55) * 8, cy + Math.sin(a + 2.55) * 8);
      c.lineTo(cx + Math.cos(a - 2.55) * 8, cy + Math.sin(a - 2.55) * 8);
      c.closePath(); c.fill();
    }
    c.fillStyle = '#ffeec4'; c.font = 'bold 14px Georgia'; c.textAlign = 'center';
    c.fillText('N', cx, cy - 34);
  }
  c.restore();
}
function drawBigMap() {
  c.fillStyle = 'rgba(14,18,12,0.72)'; c.fillRect(0, 0, W, H);
  const mh = Math.min(H - 150, 780), mw = mh * WORLD.w / WORLD.h;
  const x0 = (W - mw) / 2, y0 = (H - mh) / 2 + 16;
  panel(x0 - 14, y0 - 58, mw + 28, mh + 84, 0.92);
  c.fillStyle = '#ffeec4'; c.font = 'bold 27px Georgia'; c.textAlign = 'center';
  c.fillText('Map of Lantern Vale', W / 2, y0 - 22);
  drawMapInto(x0, y0, mw, mh, true);
  c.fillStyle = '#f3e9d2'; c.font = '15px Georgia';
  c.fillText('Golden dashes: your route · ! quest · white dot: you · M or click to close', W / 2, y0 + mh + 24);
}
function drawDialog() {
  if (!S.dialog) return;
  const w = Math.min(860, W - 80), h = 132, x = (W - w) / 2, y = H - h - 58;
  panel(x, y, w, h, 0.92);
  c.fillStyle = '#ffd166'; c.font = 'bold 15px Georgia'; c.textAlign = 'left';
  c.fillText(QUESTS[S.quest] ? QUESTS[S.quest].title : 'Lantern Vale', x + 26, y + 32);
  c.fillStyle = '#fbf3df'; c.font = '20px Georgia';
  wrapText(S.dialog.lines[S.dialogIdx], x + 26, y + 64, w - 52, 26);
  c.fillStyle = '#ffd166'; c.font = 'bold 14px Georgia'; c.textAlign = 'right';
  c.fillText(`E / click ▸  ${S.dialogIdx + 1}/${S.dialog.lines.length}`, x + w - 24, y + h - 16);
}
function drawTitle() {
  // The vale itself behind the title, camera drifting over the village.
  S.cam.x = 1200 - W / 2 + Math.sin(S.t * 0.05) * 260;
  S.cam.y = 1950 - H / 2 + Math.cos(S.t * 0.04) * 130;
  drawScene();
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(18,24,38,0.42)'); g.addColorStop(0.55, 'rgba(18,24,38,0.08)'); g.addColorStop(1, 'rgba(18,24,38,0.55)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.textAlign = 'center';
  c.font = 'bold 84px Georgia, serif';
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillText('LANTERN VALE', W / 2 + 3, H * 0.30 + 3);
  const tg = c.createLinearGradient(0, H * 0.30 - 80, 0, H * 0.30);
  tg.addColorStop(0, '#fff3cf'); tg.addColorStop(1, '#ffb454');
  c.fillStyle = tg; c.fillText('LANTERN VALE', W / 2, H * 0.30);
  c.font = 'italic 23px Georgia'; c.fillStyle = '#fbf3df';
  c.fillText('The great lantern has gone dark. Cross the vale — on foot and by boat — and relight it.', W / 2, H * 0.30 + 44);
  const pulse = 1 + Math.sin(S.t * 3) * 0.03;
  c.save(); c.translate(W / 2, H * 0.58); c.scale(pulse, pulse);
  panel(-190, -34, 380, 68, 0.88);
  c.fillStyle = '#ffeec4'; c.font = 'bold 26px Georgia';
  c.fillText('▶  Begin the journey', 0, 9);
  c.restore();
  if (hasSave) {
    c.font = 'bold 19px Georgia'; c.fillStyle = '#ffd166';
    c.fillText('Click lower half / press Enter after loading to continue your saved journey', W / 2, H * 0.58 + 74);
  }
  c.font = '16px Georgia'; c.fillStyle = 'rgba(251,243,223,0.92)';
  c.fillText('WASD move · Shift run · E talk, row, light · Click walk / swing lantern · M map · Esc pause · N sound', W / 2, H - 44);
  c.fillText('Six quests · eight landmarks · one river to row · day, night and rain', W / 2, H - 20);
}
function drawScene() {
  drawTerrain(c, S.cam, W, H, S.t);
  drawPickups();
  const drawables = drawWorldObjects(c, S.cam, W, H, S.t, S);
  // Boat, people, wisps join the depth sort.
  drawables.push({ y: S.boat.y + 10, f: () => drawBoat(c, S.boat.x - S.cam.x, S.boat.y - S.cam.y, S.boat.angle, S.t, S.inBoat) });
  for (const n of S.npcs) {
    const x = n.x - S.cam.x, y = n.y - S.cam.y;
    if (x < -90 || y < -120 || x > W + 90 || y > H + 90) continue;
    const questMark = QUESTS[S.quest] && n.quest === S.quest && !QUESTS[S.quest].collect;
    drawables.push({ y: n.y, f: () => {
      drawPerson(c, x, y, n.color, { x: 0, y: 1 }, n.walk, n.name, false, S.t);
      if (questMark) {
        c.fillStyle = '#ffd166'; c.font = 'bold 30px Georgia'; c.textAlign = 'center';
        c.fillText('!', x, y - 92 + Math.sin(S.t * 3.4) * 5);
      }
    } });
  }
  const p = S.player;
  drawables.push({ y: p.y + 4, f: () => {
    if (S.clickTarget) {
      const x = S.clickTarget.x - S.cam.x, y = S.clickTarget.y - S.cam.y;
      c.strokeStyle = 'rgba(255,209,102,0.9)'; c.lineWidth = 3;
      c.beginPath(); c.arc(x, y, 13 + Math.sin(S.t * 6) * 3, 0, 6.29); c.stroke();
      c.beginPath(); c.arc(x, y, 3.5, 0, 6.29); c.fillStyle = '#ffd166'; c.fill();
    }
    if (!(p.hurtT > 0 && Math.floor(S.t * 14) % 2)) {
      if (S.inBoat) drawPerson(c, p.x - S.cam.x, p.y - S.cam.y - 8, '#2e8b74', p.dir, 0, null, true, S.t);
      else drawPerson(c, p.x - S.cam.x, p.y - S.cam.y, '#2e8b74', p.dir, p.walk, null, true, S.t);
    }
    if (S.swingT > 0) {
      const a = Math.atan2(p.dir.y, p.dir.x) + (0.38 - S.swingT) / 0.38 * 2.4 - 1.2;
      c.strokeStyle = 'rgba(255,225,160,0.85)'; c.lineWidth = 9; c.lineCap = 'round';
      c.beginPath();
      c.arc(p.x - S.cam.x, p.y - S.cam.y - 14, 74, a - 0.7, a + 0.25);
      c.stroke();
    }
  } });
  for (const w of S.wisps) {
    drawables.push({ y: w.y, f: () => {
      const x = w.x - S.cam.x, y = w.y - S.cam.y + Math.sin(S.t * 3 + w.ph) * 8;
      const glow = c.createRadialGradient(x, y, 2, x, y, 52);
      glow.addColorStop(0, 'rgba(183,156,255,0.9)'); glow.addColorStop(1, 'rgba(140,100,255,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(x, y, 52, 0, 6.29); c.fill();
      c.fillStyle = '#d9c8ff'; c.beginPath(); c.arc(x, y, 15, 0, 6.29); c.fill();
      c.fillStyle = '#3a2a5e';
      c.beginPath(); c.arc(x - 5, y - 2, 2.6, 0, 6.29); c.fill();
      c.beginPath(); c.arc(x + 5, y - 2, 2.6, 0, 6.29); c.fill();
      c.beginPath(); c.arc(x, y + 6, 3.4, 0, 3.14); c.fill();
    } });
  }
  drawables.sort((a, b) => a.y - b.y).forEach(d => d.f());
  // Particles.
  for (const pt of S.particles) {
    c.globalAlpha = Math.max(0, pt.life / pt.max);
    c.fillStyle = pt.color; c.beginPath();
    c.arc(pt.x - S.cam.x, pt.y - S.cam.y, pt.r, 0, 6.29); c.fill();
  }
  c.globalAlpha = 1;
  // Dusk and night wash, then lantern light punched back in.
  if (S.night > 0.03) {
    c.fillStyle = `rgba(16,22,54,${S.night * 0.52})`; c.fillRect(0, 0, W, H);
    c.save(); c.globalCompositeOperation = 'lighter';
    const lights = [[p.x, p.y, 190], ...LANDMARKS.filter(l => l.id === 'tower' && S.towerLit).map(l => [l.x, l.y - 168, 420])];
    for (const [lx, ly, r] of lights) {
      const x = lx - S.cam.x, y = ly - S.cam.y;
      if (x < -r || y < -r || x > W + r || y > H + r) continue;
      const glow = c.createRadialGradient(x, y, 4, x, y, r);
      glow.addColorStop(0, `rgba(255,196,100,${0.34 * S.night})`); glow.addColorStop(1, 'rgba(255,180,80,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(x, y, r, 0, 6.29); c.fill();
    }
    c.restore();
  }
  // Rain.
  if (S.rain > 0.03) {
    c.strokeStyle = `rgba(190,220,245,${S.rain * 0.55})`; c.lineWidth = 1.6;
    c.beginPath();
    for (let i = 0; i < 150 * S.rain; i++) {
      const x = (i * 173 + S.t * 420) % (W + 60) - 30;
      const y = (i * 271 + S.t * 760) % (H + 40) - 20;
      c.moveTo(x, y); c.lineTo(x - 5, y + 17);
    }
    c.stroke();
    c.fillStyle = `rgba(70,90,110,${S.rain * 0.16})`; c.fillRect(0, 0, W, H);
  }
  // Soft vignette.
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,14,8,0.34)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
}
function drawWin() {
  c.fillStyle = 'rgba(14,18,12,0.55)'; c.fillRect(0, 0, W, H);
  panel(W / 2 - 360, H / 2 - 170, 720, 340, 0.94);
  c.textAlign = 'center';
  c.fillStyle = '#ffd166'; c.font = 'bold 44px Georgia';
  c.fillText('The Vale Glows Again', W / 2, H / 2 - 96);
  c.fillStyle = '#fbf3df'; c.font = '20px Georgia';
  const mins = Math.max(1, Math.round((Date.now() - S.startedAt) / 60000));
  wrapText(`All six quests complete. The Lantern Tower burns bright, the braziers are lit, and the festival sails turn above a vale that remembers your name.`, W / 2 - 310, H / 2 - 52, 620, 28);
  c.font = 'bold 19px Georgia'; c.fillStyle = '#ffeec4';
  c.fillText(`Coins gathered: ${S.coins} · Landmarks discovered: ${Object.keys(S.discovered).length}/8 · Journey: ${mins} min`, W / 2, H / 2 + 62);
  c.font = '17px Georgia'; c.fillStyle = '#f3e9d2';
  c.fillText('Keep exploring freely — or press R for a brand-new journey.', W / 2, H / 2 + 104);
}
addEventListener('keydown', e => {
  if ((e.key === 'r' || e.key === 'R') && S.won) {
    try { localStorage.removeItem(SAVE_KEY); } catch (err) {}
    startGame(false);
  }
});

// Screenshot staging: ?shot=1..4 places the traveller for a real render.
function stageShot(n) {
  S.mode = 'play';
  const place = (x, y, quest, dayT) => {
    S.player.x = x; S.player.y = y; S.quest = quest; S.dayT = dayT;
    S.cam.x = Math.max(0, Math.min(WORLD.w - W, x - W / 2));
    S.cam.y = Math.max(0, Math.min(WORLD.h - H, y - H / 2));
  };
  if (n === 1) {
    place(1200, 2240, 0, 0.30); S.discovered = { village: true, market: true, bridge: true };
    S.cam.x -= 90; S.cam.y -= 70;
  }
  if (n === 2) {
    place(2100, 1850, 1, 0.36); S.mapOpen = true; S.questCount = 2; S.shardsHeld = 2;
    S.shards[0].taken = S.shards[1].taken = true;
    LANDMARKS.forEach(l => S.discovered[l.id] = true);
  }
  if (n === 3) {
    place(1210, 2080, 0, 0.70);
    S.dialog = { lines: QUESTS[0].dialog, onDone: null }; S.dialogIdx = 1;
  }
  if (n === 4) {
    place(3120, 1980, 3, 0.94); S.inBoat = true; S.towerLit = true;
    S.boat = { x: 3120, y: 1980, angle: -1.35 }; S.questCount = 1; S.shardsHeld = 5;
    S.shards.forEach(s => s.taken = true);
    S.discovered = { village: true, tower: true, bridge: true, market: true };
  }
  S.night = Math.max(0, Math.min(1, (Math.cos(S.dayT * 6.283) + 0.25) * 1.5));
}
const shot = Number(new URLSearchParams(location.search).get('shot'));
if (shot >= 1 && shot <= 4) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) update(dt); else { S.t += dt; }
  if (S.mode === 'title') drawTitle();
  else {
    drawScene();
    drawQuestMarker();
    drawHUD();
    drawDialog();
    if (S.mapOpen) drawBigMap();
    if (S.paused) {
      c.fillStyle = 'rgba(14,18,12,0.6)'; c.fillRect(0, 0, W, H);
      panel(W / 2 - 230, H / 2 - 110, 460, 220, 0.94);
      c.textAlign = 'center'; c.fillStyle = '#ffeec4'; c.font = 'bold 36px Georgia';
      c.fillText('Paused', W / 2, H / 2 - 40);
      c.font = '17px Georgia'; c.fillStyle = '#f3e9d2';
      c.fillText('Esc / click to keep exploring', W / 2, H / 2 + 4);
      c.fillText('Progress saves automatically in your browser.', W / 2, H / 2 + 36);
    }
    if (S.won && !S.dialog) drawWin();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
