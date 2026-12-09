// 배경음악(파일) + 효과음(코드로 합성, 파일 필요 없음)
import { manifest } from './assets.js?v=12100123';
import { F } from './save.js?v=12100123';

let ctx = null, cur = null, curName = null;
const vol = () => ({ music: F().settings?.music ?? 0.5, sfx: F().settings?.sfx ?? 0.7 });

export function unlockAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx?.state === 'suspended') ctx.resume();
  if (cur && cur.paused) cur.play().catch(() => {});
}

export function playBgm(name, force = false) {
  if (curName === name && !force) return;
  curName = name;
  const en = document.documentElement.lang === 'en' && manifest.bgm[name + '_en']; // 영어 모드: 영어 노래가 있으면 그걸로
  const url = en || manifest.bgm[name] || (name !== 'title' && /^(fire|water|grass|electric|ice|earth|sky|light|night|snack)$/.test(name) ? null : null);
  const old = cur;
  if (old) fade(old, old.volume, 0, 600, () => old.pause());
  cur = null;
  if (!url) return;
  const a = new Audio(encodeURI(url)); a.loop = true; a.volume = 0;
  cur = a;
  a.play().then(() => fade(a, 0, vol().music, 900)).catch(() => {});
}
function fade(a, from, to, ms, done) {
  const t0 = performance.now();
  const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k < 1) requestAnimationFrame(step); else done?.(); };
  step();
}
export function setMusicVolume(v) { F().settings.music = v; if (cur) cur.volume = v; }

function tone(freq, dur, { type = 'sine', gain = 0.25, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const g = ctx.createGain(), o = ctx.createOscillator();
  const t = ctx.currentTime + delay, v = gain * vol().sfx;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, gain = 0.15, delay = 0, hp = 1200) {
  if (!ctx) return;
  const n = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(); s.buffer = n;
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = ctx.createGain(); g.gain.value = gain * vol().sfx;
  s.connect(f).connect(g).connect(ctx.destination); s.start(ctx.currentTime + delay);
}

export const sfx = {
  button: () => tone(660, 0.08, { type: 'triangle', gain: 0.15 }),
  tap: (n = 0) => { tone(420 + n * 90, 0.12, { type: 'triangle', gain: 0.3, slide: 0.8 }); noise(0.05, 0.08, 0, 2500); },
  crack: () => { noise(0.18, 0.3, 0, 1500); tone(300, 0.1, { type: 'square', gain: 0.06, slide: 0.5 }); },
  hatch: (grade = 'common') => {
    const base = { common: 523, rare: 587, legend: 659, mythic: 440, celestial: 698 }[grade] || 523;
    [0, 4, 7, 12].forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.35, { type: 'triangle', gain: 0.22, delay: i * 0.09 }));
    if (grade === 'mythic') noise(0.5, 0.25, 0, 300);
    if (grade === 'legend' || grade === 'celestial') [12, 16, 19, 24].forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.5, { gain: 0.12, delay: 0.4 + i * 0.07 }));
  },
  heart: () => { tone(880, 0.1, { gain: 0.15 }); tone(1320, 0.15, { gain: 0.12, delay: 0.08 }); },
  munch: () => { for (let i = 0; i < 3; i++) noise(0.06, 0.18, i * 0.14, 900); },
  sparkle: () => [0, 1, 2, 3].forEach(i => tone(1200 + i * 220, 0.12, { gain: 0.08, delay: i * 0.05 })),
  coin: () => { tone(988, 0.08, { type: 'square', gain: 0.07 }); tone(1319, 0.2, { type: 'square', gain: 0.07, delay: 0.07 }); },
  pop: () => tone(500, 0.12, { type: 'sine', gain: 0.25, slide: 2 }),
  step: () => noise(0.04, 0.03, 0, 3000),
  whoosh: () => noise(0.35, 0.15, 0, 600),
  error: () => tone(200, 0.2, { type: 'square', gain: 0.06, slide: 0.7 }),
};

export function replayBgm() { if (curName) playBgm(curName, true); } // 언어를 바꿨을 때
