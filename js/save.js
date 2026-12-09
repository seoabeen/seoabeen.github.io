// 저장: 브라우저(localStorage)에 바로 저장하고, START_GAME 서버가 켜져 있으면 PC의 saves 폴더에도 저장.
// 그래서 PC와 아이패드가 같은 저장을 씁니다. 게임은 언제 꺼도 자동 저장됩니다.
import { RULES, DEFAULT_PROMISES, PROFILES, VILLAGES, SNACKS } from './config.js?v=12100123';

const LS_KEY = 'spa_save_v1';
const KEYS = ['seoah', 'seobin', 'guest', 'family'];

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000);
}

export function newProfile(id) {
  return {
    _t: 0, id, dex: {}, eggs: [], dust: 0, partner: null, team: [],
    snacks: (() => { const ks = Object.keys(SNACKS).filter(k => !SNACKS[k].special), pick = ks[Math.floor(Math.random() * ks.length)]; return Object.fromEntries(Object.keys(SNACKS).map(k => [k, k === pick ? 1 : 0])); })(), // 처음엔 아무 간식 1개만 (간식마을에서 모아요)
    acc: { owned: [], wear: {} },
    sinceLegend: 0, lastLogin: null, lastSeen: null,
    villages: Object.fromEntries(VILLAGES.map(v => [v.id, { found: [], refillDay: null, traces: 0 }])),
    mapPieces: [], mapVillage: null, delivery: null, photoReq: null,
    babyDay: {}, rainbowDay: null, album: [], trades: [],
    house: { design: 'default', designs: ['default'], floor: 'wood', wall: 'stripe', floors: ['wood', 'stripe'], walls: ['wood', 'stripe'], color: 'original', effect: 'none', colors: ['original', 'pink', 'sky'], effects: ['none'], items: [], furniture: { f4: 1, f3: 1, f12: 1 } }, stats: { hatched: 0 },
  };
}
export function newFamily() {
  return {
    _t: 0, pin: RULES.defaultPin, promises: [...DEFAULT_PROMISES], limit: RULES.moreDrawDailyLimit,
    draws: { day: null, count: {} }, coopN: 0, coopEp: 1, coopStarDay: null, // 협동 별 (옛 coopStars 값은 안 씀: 옛 기기가 5개로 되살려서)
    bigEgg: null, lastBigEggDay: null, dream: { pending: [], pets: [] },
    settings: { petYaw: 0, charYaw: 0, music: 0.5, sfx: 0.7 },
  };
}

// 가족 저장(PC·아이패드가 같이 고침)을 항목별로 안전하게 합치기: 진행도는 절대 줄어들지 않음
const uniq = arr => { const seen = new Set(); return arr.filter(x => { const k = typeof x === 'object' ? JSON.stringify(x) : String(x); if (seen.has(k)) return false; seen.add(k); return true; }); };
const maxDay = (a, b) => (!a ? b : !b ? a : (a > b ? a : b));
export function mergeFamily(local, remote) {
  if (!remote) return local; if (!local) return remote;
  // '모두 초기화'를 한 쪽이 이김: 초기화 전 진행(협동 별·상상의 알)이 다른 기기에서 되살아나지 않게
  if ((local.resetAt || 0) !== (remote.resetAt || 0)) { const w = (local.resetAt || 0) > (remote.resetAt || 0) ? local : remote; return { ...w, settings: { ...(remote.settings || {}), ...(local.settings || {}) } }; }
  const newer = (remote._t || 0) >= (local._t || 0) ? remote : local;
  const out = { ...local, ...remote, ...newer }; // 비밀번호·약속·제한 같은 설정은 더 최근 것
  out._t = Math.max(local._t || 0, remote._t || 0);
  if (out.pin === '1234') out.pin = '4173'; // 예전 비밀번호가 다른 기기에서 되살아나지 않게
  { const le = local.coopEp || 0, re = remote.coopEp || 0; // 큰 알을 깰 때마다 회차가 올라감: 새 회차가 이김 (이전 회차 별이 되살아나지 않게)
    if (le !== re) { const w = le > re ? local : remote; out.coopEp = w.coopEp; out.coopN = w.coopN || 0; out.coopStarDay = w.coopStarDay; }
    else { out.coopEp = le; out.coopN = Math.max(local.coopN || 0, remote.coopN || 0); out.coopStarDay = maxDay(local.coopStarDay, remote.coopStarDay); } }
  delete out.coopStars;
  out.lastBigEggDay = maxDay(local.lastBigEggDay, remote.lastBigEggDay);
  out.bigEgg = local.bigEgg && remote.bigEgg ? ((remote.bigEgg.taps || 0) >= (local.bigEgg.taps || 0) ? remote.bigEgg : local.bigEgg) : newer.bigEgg; // 큰 알: 둘 다 있으면 더 많이 두드린 쪽
  const ld = local.dream || {}, rd = remote.dream || {};
  out.dream = { ...ld, ...rd, pets: uniq([...(ld.pets || []), ...(rd.pets || [])]), pending: uniq([...(ld.pending || []), ...(rd.pending || [])]).filter(x => !uniq([...(ld.pets || []), ...(rd.pets || [])]).some(p => JSON.stringify(p) === JSON.stringify(x))) };
  const ldr = local.draws || {}, rdr = remote.draws || {};
  if (ldr.day === rdr.day) { const c = { ...(ldr.count || {}) }; for (const [k, v] of Object.entries(rdr.count || {})) c[k] = Math.max(c[k] || 0, v); out.draws = { day: ldr.day, count: c }; }
  else out.draws = (ldr.day || '') > (rdr.day || '') ? ldr : rdr;
  out.settings = { ...(remote.settings || {}), ...(local.settings || {}) }; // 음량·언어는 이 기기 설정 유지
  if (local.fun || remote.fun) { // 남매 편지는 양쪽 것을 합침 (읽음 표시는 한 번 읽으면 읽음)
    const lf = local.fun || {}, rf = remote.fun || {}, byId = new Map();
    for (const m of [...(lf.mail || []), ...(rf.mail || [])]) { const o = byId.get(m.id); byId.set(m.id, o ? { ...o, read: o.read || m.read } : m); }
    const twin = { ...(lf.twin || {}) }; for (const [k, v] of Object.entries(rf.twin || {})) twin[k] = maxDay(twin[k], v);
    const nf = newer === remote ? rf : lf;
    const db = lf.dadBox && rf.dadBox && lf.dadBox.id === rf.dadBox.id ? { ...nf.dadBox, found: lf.dadBox.found || rf.dadBox.found } : nf.dadBox;
    // 함께하는 놀이(보물지도·케이크·축제): 같은 날이면 양쪽 진행을 합침, 날이 다르면 새 날 것
    const day = (a, b) => { if (!a) return b || null; if (!b) return a; if (a.day !== b.day) return a.day > b.day ? a : b;
      const o = { ...a, ...b }; for (const k of Object.keys(o)) { if (Array.isArray(a[k]) || Array.isArray(b[k])) o[k] = [...new Set([...(a[k] || []), ...(b[k] || [])])]; else if (typeof a[k] !== 'object') o[k] = a[k] || b[k]; } return o; };
    out.fun = { ...lf, ...rf, ...nf, mail: [...byId.values()].sort((a, b) => a.t - b.t).slice(-60), twin, dadBox: db ?? null, tmap: day(lf.tmap, rf.tmap), cake: day(lf.cake, rf.cake), fest: day(lf.fest, rf.fest) };
  }
  for (const k of Object.keys(local)) if (out[k] === undefined) out[k] = local[k];
  return out;
}

class Store {
  constructor() {
    this.data = { seoah: newProfile('seoah'), seobin: newProfile('seobin'), guest: newProfile('guest'), family: newFamily() };
    this.dirty = new Set();
    this.server = false;
    this.timer = null;
    this.listeners = [];
  }

  async init() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) this.merge(JSON.parse(raw));
    } catch (e) { console.warn('local load failed', e); }
    if (await this.initCloud()) { for (const k of KEYS) this.fix(k); return; } // 온라인(클로드 페이지): 클라우드 저장
    try {
      const ping = await fetch('api/ping', { cache: 'no-store' });
      this.server = ping.ok;
    } catch { this.server = false; }
    if (this.server) {
      await this.pull();
      setInterval(() => this.pull(), 15000);
    }
    for (const k of KEYS) this.fix(k);
  }

  fix(k) { // 예전 저장에 새 항목이 없을 때 채워 넣기
    const base = k === 'family' ? newFamily() : newProfile(k);
    const cur = this.data[k] || base;
    for (const [key, val] of Object.entries(base)) if (cur[key] === undefined) cur[key] = val;
    if (k === 'family' && cur.pin === '1234') { cur.pin = '4173'; cur._t = Date.now(); } // 예전 쉬운 비밀번호 → 새 비밀번호 (모든 기기에 퍼짐)
    if (k !== 'family') {
      for (const v of VILLAGES) cur.villages[v.id] ??= { found: [], refillDay: null, traces: 0 };
      for (const [hk, hv] of Object.entries(base.house)) if (cur.house[hk] === undefined) cur.house[hk] = hv;
      // 예전 네모 가구(p0~p6) → 같은 종류의 3D 가구(f번호)
      const OLD = { p0: 'f4', p1: 'f3', p2: 'f21', p3: 'f15', p4: 'f12', p5: 'f16', p6: 'f19' }, fu = cur.house.furniture;
      for (const [o, n] of Object.entries(OLD)) if (fu[o] !== undefined) { fu[n] = (fu[n] || 0) + fu[o]; delete fu[o]; }
      for (const it of cur.house.items) if (OLD[it.f]) it.f = OLD[it.f];
    }
    this.data[k] = cur;
  }

  merge(obj) {
    let changed = false;
    for (const k of KEYS) {
      if (!obj?.[k]) continue;
      if (k === 'family') { // 가족 저장은 덮어쓰지 않고 항목별로 합침
        if (JSON.stringify(obj.family) === JSON.stringify(this.data.family)) continue;
        const before = JSON.stringify(this.data.family);
        this.data.family = mergeFamily(this.data.family, obj.family);
        if (JSON.stringify(this.data.family) !== before) changed = true;
        if (JSON.stringify(this.data.family) !== JSON.stringify(obj.family) && (this.server || this.db)) this.dirty.add('family'); // 합친 결과를 서버에도 다시 올림
        continue;
      }
      if ((obj[k]._t || 0) > (this.data[k]._t || 0) && !this.dirty.has(k)) {
        this.data[k] = obj[k];
        changed = true;
      }
    }
    return changed;
  }

  async pull() {
    try {
      const r = await fetch('api/load', { cache: 'no-store' });
      if (r.ok && this.merge(await r.json())) {
        for (const k of KEYS) this.fix(k);
        this.writeLocal();
        this.listeners.forEach(f => f());
        if (this.dirty.has('family')) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 700); }
      }
    } catch { /* 서버가 꺼져도 게임은 계속 */ }
  }

  // ---------- 온라인 저장 (클로드 페이지의 db) : PC·아이패드·회사 어디서든 같은 진행 ----------
  async initCloud() {
    if (!window.claude?.use) return false;
    const db = await Promise.race([Promise.resolve(window.claude.use('db')).catch(() => null), new Promise(r => setTimeout(() => r(null), 10000))]);
    if (!db) return false;
    this.db = db; this.cloudQ = {};
    const ref = k => db.doc('saves/' + k);
    const read = s => { try { return s?.exists ? JSON.parse(s.data().json) : null; } catch { return null; } };
    const got = {};
    await Promise.all(KEYS.map(async k => { try { const v = read(await ref(k).get()); if (v) got[k] = v; } catch { /* 처음엔 비어 있음 */ } }));
    this.applyRemote(got);
    for (const k of KEYS) { // 다른 기기에서 바뀌면 바로 반영
      ref(k).onSnapshot(s => {
        if (s.metadata?.hasPendingWrites) return;
        const v = read(s); if (!v) return;
        if (this.applyRemote({ [k]: v })) { this.fix(k); this.writeLocal(); this.listeners.forEach(f => f()); if (this.dirty.size) this.schedulePush(); }
      }, () => {});
    }
    for (const k of KEYS) if (!got[k] || (this.data[k]._t || 0) > (got[k]._t || 0)) this.dirty.add(k); // 이 기기 진행이 더 최신이면 올림
    this.schedulePush();
    return true;
  }
  applyRemote(obj) { // 사진(앨범)은 용량이 커서 기기에만 보관 → 받아온 것에 이 기기 앨범을 붙임
    for (const k of KEYS) if (obj[k] && k !== 'family') obj[k] = { ...obj[k], album: this.data[k]?.album || [] };
    return this.merge(obj);
  }
  async pushCloud(keys) {
    for (const k of keys) {
      this.cloudQ[k] = (this.cloudQ[k] || Promise.resolve()).then(async () => { // 같은 문서는 한 번에 하나씩
        const ref = this.db.doc('saves/' + k);
        if (k === 'family') { try { const s = await ref.get(); if (s.exists) this.data.family = mergeFamily(this.data.family, JSON.parse(s.data().json)); } catch { /* 무시 */ } }
        const body = k === 'family' ? this.data[k] : { ...this.data[k], album: [] };
        await ref.set({ json: JSON.stringify(body), t: this.data[k]._t || 0 });
      }).catch(e => { console.warn('cloud save failed', k, e?.code || e); this.dirty.add(k); });
    }
  }
  schedulePush() { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 700); }

  onRemoteChange(f) { this.listeners.push(f); }

  touch(...keys) {
    const now = Date.now();
    for (const k of keys) { this.data[k]._t = now; this.dirty.add(k); }
    this.writeLocal();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), 700);
  }

  writeLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(this.data)); }
    catch (e) { // 사진이 너무 많으면 오래된 사진부터 정리
      for (const k of ['seoah', 'seobin', 'guest']) this.data[k].album = this.data[k].album.slice(-8);
      try { localStorage.setItem(LS_KEY, JSON.stringify(this.data)); } catch { console.warn('save full'); }
    }
  }

  async push() {
    if (this.db) { const keys = [...this.dirty]; this.dirty.clear(); return this.pushCloud(keys); }
    if (!this.server) { this.dirty.clear(); return; }
    const keys = [...this.dirty];
    this.dirty.clear();
    if (keys.includes('family')) { // 올리기 직전에 서버 쪽 가족 저장을 한 번 더 합침 (다른 기기가 방금 바꿨을 수 있음)
      try { const r = await fetch('api/load', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j?.family) this.data.family = mergeFamily(this.data.family, j.family); } } catch { /* 무시 */ }
    }
    for (const k of keys) {
      try {
        const body = JSON.stringify(this.data[k]);
        await fetch('api/save/' + k, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60000 });
      } catch { this.dirty.add(k); }
    }
  }

  flush() { clearTimeout(this.timer); this.push(); }

  /** 전체 초기화: 서아·서빈·게스트 진행과 가족 진행을 지움 (아빠 비밀번호·소리·언어 같은 설정은 남김) */
  resetAll() {
    const keep = { pin: this.data.family.pin, settings: { ...this.data.family.settings }, promises: this.data.family.promises, limit: this.data.family.limit };
    for (const k of KEYS) this.data[k] = k === 'family' ? Object.assign(newFamily(), keep, { resetAt: Date.now() }) : newProfile(k);
    this.touch(...KEYS);
  }
  reset(k) { this.data[k] = k === 'family' ? newFamily() : newProfile(k); this.touch(k); }
}

export const store = new Store();
export const P = id => store.data[id];
export const F = () => store.data.family;
export const PROFILE_IDS = PROFILES.map(p => p.id);

window.addEventListener('pagehide', () => store.flush());
document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); });
