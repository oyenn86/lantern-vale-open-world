// Procedural WebAudio: soft plucked melody, chimes and splashes. No audio files.
let ctx = null, master = null, muted = false, melodyTimer = 0, step = 0;
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const TUNE = [0, 2, 4, 5, 4, 2, 1, 2, 0, 2, 4, 7, 5, 4, 2, 1];

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch (e) { ctx = null; }
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export const isMuted = () => muted;

function tone(freq, dur, vol, type = 'sine', slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  step: () => tone(90 + Math.random() * 30, 0.07, 0.015, 'triangle'),
  splash: () => tone(320, 0.22, 0.05, 'sine', -180),
  coin: () => { tone(1318, 0.12, 0.07); setTimeout(() => tone(1760, 0.18, 0.06), 60); },
  shard: () => [880, 1174, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.35, 0.08), i * 90)),
  quest: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 0.09, 'triangle'), i * 120)),
  swing: () => tone(700, 0.14, 0.04, 'sawtooth', -450),
  hurt: () => tone(160, 0.25, 0.1, 'square', -60),
  talk: () => tone(660, 0.08, 0.04, 'triangle'),
  fire: () => tone(220, 0.5, 0.06, 'sawtooth', 160),
  win: () => [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.7, 0.1, 'triangle'), i * 160)),
};
// A gentle looping lute line while exploring.
export function updateMusic(dt, playing) {
  if (!ctx || muted || !playing) return;
  melodyTimer -= dt;
  if (melodyTimer <= 0) {
    melodyTimer = 0.46;
    tone(SCALE[TUNE[step % TUNE.length]], 0.5, 0.035, 'triangle');
    if (step % 8 === 0) tone(SCALE[0] / 2, 1.6, 0.045, 'sine');
    step++;
  }
}
