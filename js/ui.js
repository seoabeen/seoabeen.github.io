// 화면(UI) — Gemini 버전의 배치(상단 알약 HUD, 좌우 독, 하단 가방·교환·사진·점프)를 기본 틀로 사용
import { VILLAGES, VILLAGE_BY_ID, GRADES, GRADE_BY_ID, SNACKS, RULES, PROFILES, HOUSE_COLORS, HOUSE_EFFECTS, HOUSE_DESIGNS, HOUSE_SURFACES, HOUSE_SIZES } from './config.js?v=12250825';
import { raceUI } from './race.js?v=12250825';
import { morphBlocks, morphOf } from './actors.js?v=12250825';
import { S, t, LANG } from './strings.js?v=12250825';
import { store, P, F, today } from './save.js?v=12250825';
import { GFX, GFX_LABEL, GFX_KEYS, setGfx, SHOW_FPS, setShowFps } from './gfx.js?v=12250825';
import * as A from './assets.js?v=12250825';
import { engine } from './engine.js?v=12250825';
import { input } from './input.js?v=12250825';
import { sfx, unlockAudio, setMusicVolume } from './audio.js?v=12250825';
import { app } from './app.js?v=12250825';
import { shopList, itemById } from './accessories.js?v=12250825';
import { furnitureCatalog, YARD_SLOTS } from './interior.js?v=12250825';
import { applyLang, otherName } from './i18n.js?v=12250825';
import { openLayoutEditor } from './editor.js?v=12250825';
import { villageMapImage, toU, toV } from './layout.js?v=12250825';
import { camMode, setCamMode, CAM_PRESETS } from './world.js?v=12250825';
import { RIDES, rideQuest, claimRide, applyRide, rideIcon, rideName, NEED } from './rides.js?v=12250825';
import { funUI, pf, ff, FISH, funImg, fishLove, SNACK_DESC, silhouette } from './fun.js?v=12250825';
import {
  PETS, PET, state, me, sibling, petInfo, owns, seen, ownedIds, dexCount, rec, giveEgg, save, setPartner, addToTeam,
  removeFromTeam, tradable, doTrade, undoableTrade, undoTrade, favSnack, trickLevel, rand, addCoopStar,
  trainers, metTrainers, acceptChance, tierOf, hooks, nick,
} from './game.js?v=12250825';

const $ = (sel, root = document) => root.querySelector(sel);
const rc = (el, ...kids) => el?.replaceChildren(...kids.flat().filter(k => k != null && k !== false));
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), ev => { if (k === 'onclick') sfx.button(); v(ev); });
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
// 가방 알 그림: images/eggs/<종류>.png → eggs/<종류>/ 안 2D 그림 → 이모지 순서로
const EGG_IMG = k => { const f = window.ASSET_MANIFEST?.files || {}, base = n => n.split('/').pop();
  return (f['images/eggs'] || []).find(n => base(n).startsWith(k + '.')) || (f[`eggs/${k}`] || []).find(n => /\.(png|webp|jpe?g)$/i.test(n)) || null; };
// 액세서리 그림: images/accessories/<아이템id>.png (없으면 이모지)
function accPic(it, emoji) {
  const src = (window.ASSET_MANIFEST?.files?.['images/accessories'] || []).find(n => n.split('/').pop().replace(/\.[^.]+$/, '') === it.id);
  if (!src) return h('div', { class: 'big-emoji' }, emoji);
  const img = h('img', { class: 'egg-pic big-emoji acc-pic', src, alt: emoji, draggable: 'false' });
  img.onerror = () => img.replaceWith(h('div', { class: 'big-emoji' }, emoji));
  return img;
}
// 간식 그림: images/snacks/<간식id>.png (없으면 이모지)
const snackSrc = k => (window.ASSET_MANIFEST?.files?.['images/snacks'] || []).find(n => n.split('/').pop().replace(/\.[^.]+$/, '') === k) || null;
function furnPic(f) { return f.img ? h('img', { class: 'egg-pic big-emoji furn-pic', src: f.img, alt: f.en, draggable: 'false' }) : h('div', { class: 'big-emoji' }, f.emoji); }
function snackPic(k, cls = 'big-emoji') {
  const src = snackSrc(k), emoji = SNACKS[k]?.emoji || '🍪';
  if (!src) return h(cls === 'inline' ? 'span' : 'div', { class: cls }, emoji);
  const img = h('img', { class: 'egg-pic ' + (cls === 'inline' ? 'snack-inline' : cls), src, alt: emoji, draggable: 'false' });
  img.onerror = () => img.replaceWith(h('span', {}, emoji));
  return img;
}
function eggPic(k, emoji, cls = 'big-emoji') {
  const src = EGG_IMG(k);
  if (!src) return h('div', { class: cls }, emoji);
  const img = h('img', { class: 'egg-pic ' + cls, src, alt: emoji, draggable: 'false' });
  img.onerror = () => img.replaceWith(h('div', { class: cls }, emoji));
  return img;
}
// 트레이너 펫 목록 + 오늘 나와 바꾼 결과 반영
function trainerWithSwaps(i) { const base = trainers()[i], sw = me().met?.swaps?.[i]; return sw ? Object.assign(Object.create(Object.getPrototypeOf(base)), base, { petIds: [...sw] }) : base; }
// 부화 화면에서 '돌아가기' 버튼 글자: 온 곳에 맞게
const backLabel = () => { const r = app.returnTo || {}; return r.village ? '🔙 ' + t(S.hatch.goVillage, { v: t(S.vname, { v: VILLAGE_BY_ID[r.village]?.en || '' }) }) : r.house ? '🔙 ' + S.hatch.goHouse : '🏡 ' + S.hatch.goPlaza; };
const ICON_EMOJI = { stardust: '⭐', dex: '📖', bag: '🎒', settings: '⚙️', house: '🏠', accessory: '🎀', pet: '🐾', food: '🍪', map: '🗺️', playground: '🎠', camera: '📸', shop: '🎁', board: '📋', trade: '🔄', nest: '🥚', lock: '🔒', fun: '🎪', ride: '🦄' };
function ico(name, cls = 'ico') { const src = A.icon(name); return src ? h('img', { class: cls, src: encodeURI(src), alt: name }) : h('span', { class: cls + ' emoji' }, ICON_EMOJI[name] || '•'); }
export const ELEMENT_EMOJI = { fire: '🔥', water: '💧', grass: '🌿', electric: '⚡', ice: '❄️', earth: '🪨', sky: '☁️', light: '✨', night: '🌙', snack: '🍰' };
const pname = id => PROFILES.find(x => x.id === id)?.en || id;

export function petThumb(pid, { silhouette = false, size = 84, profileId = state.profile, shiny = false } = {}) {
  const info = petInfo(pid); const g = GRADE_BY_ID[info?.grade] || GRADES[0];
  const src = A.petImage(pid);
  const box = h('div', { class: 'thumb' + (silhouette ? ' sil' : '') + (shiny ? ' shiny' : ''), style: `width:${size}px;height:${size}px;border-color:${g.border};${info?.grade === 'celestial' ? 'box-shadow:0 0 14px #59c2ff' : ''}` });
  if (src) box.append(h('img', { src: src.startsWith('data:') ? src : encodeURI(src), loading: 'lazy', draggable: 'false' }));
  else box.append(h('div', { class: 'ph', style: `background:radial-gradient(circle at 40% 35%, #fff, ${VILLAGE_BY_ID[info?.el]?.color || '#ccc'})` }, silhouette ? '' : ELEMENT_EMOJI[info?.el] || '🐾'));
  if (!silhouette && P(profileId)?.dex[pid]?.ribbon) box.append(h('span', { class: 'ribbon' }, '🎀'));
  if (!silhouette && P(profileId)?.dex[pid]?.bestie) box.append(h('span', { class: 'crown' }, '👑'));
  return box;
}
function funBadge() {
  try { const n = (pf().spinDay !== today() ? 1 : 0) + ff().mail.filter(m => m.to === state.profile && !m.read).length + (ff().dadBox && !ff().dadBox.found ? 1 : 0);
    return n ? h('span', { class: 'badge-num' }, String(n)) : null; } catch { return null; }
}
function gradeTag(pid) { const g = GRADE_BY_ID[petInfo(pid)?.grade] || GRADES[0]; return h('span', { class: 'gtag', style: `background:${g.border}` }, g.en); }

export const ui = {
  modalOpen: false, longAway: false, prompts: new Map(), mode: 'none',

  init() {
    hooks.tierUp = (pid, tier) => { const nm = nick(pid) || petInfo(pid).en; this.toast('💞 ' + t(S.bond.up, { pet: nm, perk: S.bond.tiers[tier - 1] }), 4000); sfx.sparkle(); this.refreshBond(pid); };
    hooks.bestie = pid => {
      const info = petInfo(pid); this.refreshBond(pid); sfx.hatch('legend'); this.refreshHud();
      this.open('👑 ' + t(S.bond.bestie, { pet: nick(pid) || info.en }), h('div', { class: 'bestie-pop' }, petThumb(pid, { size: 180 }), h('p', {}, t(S.bond.bestieGift, { v: VILLAGE_BY_ID[info.el].en })), h('button', { class: 'btn', onclick: () => this.close() }, S.common.ok)), { color: 'gold' });
    };
    this.root = $('#ui');
    this.backdrop = $('#backdrop');
    this.hud = h('div', { id: 'hud' });
    this.promptLayer = h('div', { id: 'prompts' });
    this.toastBox = h('div', { id: 'toasts' });
    this.screen = h('div', { id: 'screen' });
    this.modal = h('div', { id: 'modal' });
    this.overlay = h('div', { id: 'overlay' }); // 거래 대기, 거절 알림
    this.root.append(this.promptLayer, this.hud, this.screen, this.toastBox, this.modal, this.overlay);
    store.onRemoteChange(() => this.refreshHud());
    document.addEventListener('pointerdown', unlockAudio, { capture: true });
  },

  // ---------- 공통 ----------
  toast(msg, ms = 2400) {
    const e = h('div', { class: 'toast' }, msg); this.toastBox.append(e);
    setTimeout(() => e.classList.add('out'), ms); setTimeout(() => e.remove(), ms + 500);
  },
  setBackdrop(url, owner = null) { this.bdOwner = url ? owner : null; this.backdrop.style.backgroundImage = url ? `url("${encodeURI(url)}")` : ''; this.backdrop.classList.toggle('on', !!url); },
  clearBackdrop(owner) { if (!this.bdOwner || this.bdOwner === owner) this.setBackdrop(null); }, // 다음 장면이 이미 바꾼 배경은 지우지 않음
  flash() { const f = h('div', { class: 'flash' }); document.body.append(f); setTimeout(() => f.remove(), 500); },
  hideForPhoto(b) { document.body.classList.toggle('photo-mode', b); },

  open(title, body, { wide = false, onClose = null, color = '' } = {}) {
    this.close(true);
    this.modalOpen = true; input.clear();
    const box = h('div', { class: 'panel ' + (wide ? 'wide' : '') },
      h('div', { class: 'panel-head ' + color }, h('h2', {}, title), h('button', { class: 'x', onclick: () => this.close() }, '✕')),
      h('div', { class: 'panel-body' }, body));
    rc(this.modal, h('div', { class: 'dim', onclick: e => { if (e.target === e.currentTarget) this.close(); } }, box));
    this.onClose = onClose;
    return box;
  },
  close(silent = false) {
    if (!this.modalOpen) return;
    rc(this.modal); this.modalOpen = false;
    const f = this.onClose; this.onClose = null; if (!silent) f?.();
  },
  confirm(msg, yes) {
    this.open('❓', h('div', { class: 'center' }, h('p', { class: 'big' }, msg), h('div', { class: 'row center-row' }, h('button', { class: 'btn', onclick: () => { this.close(); yes(); } }, S.common.yes), h('button', { class: 'btn gray', onclick: () => this.close() }, S.common.no))));
  },

  // ---------- HUD ----------
  /** mode: 'world'(광장·마을) | 'house'(내 집) | 'room'(마을 건물) | 'hatch' | 'play' | 'none' */
  setMode(mode) {
    this.mode = mode; if (mode !== 'house') $('#deco-tray')?.remove();
    // 다른 장면으로 가면 놀이터·부화 판은 반드시 치움 (남아서 화면을 가리던 문제)
    if (mode !== 'play') { document.querySelectorAll('#playPanel').forEach(e => e.remove()); this.playPanel = null; this.pg = null; }
    if (mode !== 'hatch') { document.querySelectorAll('#hatchPanel').forEach(e => e.remove()); this.hatchPanel = null; this.hatch = null; }
    this.refreshHud();
  },
  showHud(on = true) { if (!on) this.mode = 'none'; this.refreshHud(); },
  // 별가루가 늘면 그 칸 위로 "+N" 이 떠오름 (받은 게 눈에 보이게)
  dustPop() {
    const p = me(); if (!p) return;
    const prev = this._dust ?? p.dust; this._dust = p.dust;
    if (p.dust <= prev) return;
    setTimeout(() => { const pill = document.querySelector('.dust-pill'); if (!pill) return; const r = pill.getBoundingClientRect();
      const f = h('div', { class: 'dust-float', style: `left:${r.left + r.width / 2}px;top:${r.bottom + 4}px` }, '+' + (p.dust - prev) + ' ✨'); document.body.append(f); pill.classList.add('bump'); setTimeout(() => { f.remove(); pill.classList.remove('bump'); }, 1600); }, 50);
  },
  refreshHud() {
    this.dustPop();
    if (this.mode === 'none') { rc(this.hud); this.hud.style.display = 'none'; return; }
    this.hud.style.display = '';
    const p = me(), prof = PROFILES.find(x => x.id === state.profile), f = F(), sc = engine.current;
    const zone = sc?.zone || '';
    const weather = sc?.weather;
    const stars = `${f.coopN}/${RULES.coopStarsNeeded}`;
    const bagBadge = p.eggs.length ? h('span', { class: 'badge-num' }, String(p.eggs.length)) : null;
    const dock = (icon, label, cls, fn, badge) => h('button', { class: 'dock-btn', onclick: fn }, h('div', { class: 'dock-bubble ' + cls }, ico(icon, 'dico')), h('span', { class: 'dock-label ' + cls }, label), badge || null);
    const showBottom = this.mode === 'world' || this.mode === 'house' || this.mode === 'room';
    rc(this.hud,
      h('div', { id: 'top-left' },
        h('button', { class: 'hud-pill prof', onclick: () => state.together ? this.switchProfile() : app.go.title(true) }, prof.emoji + ' ' + prof.en + (state.together ? ' ⇄' : ' ▾')),
        zone ? h('div', { class: 'hud-pill zone' }, zone) : null,
        weather ? h('div', { class: 'hud-pill weather' }, weather.emoji + ' ' + weather.en) : null,
        this.mode === 'hatch' || this.mode === 'play' ? h('button', { class: 'hud-pill back', onclick: () => app.go.back() }, app.backLabel()) : null,
        this.mode === 'world' && morphOf(state.profile) ? h('button', { class: 'hud-pill back', onclick: () => app.go.morph(state.profile, null) }, '🙋 ' + (LANG === 'ko' ? '사람으로 돌아오기' : 'Turn back')) : null,
        this.mode === 'world' && me()?.riding ? h('button', { class: 'hud-pill back ride-off', onclick: () => { me().riding = null; save(); engine.current?.kids?.filter(k => k.profileId === state.profile).forEach(k => applyRide(k)); this.toast(LANG === 'ko' ? '🦄 내렸어요!' : '🦄 Got off!'); this.refreshHud(); } }, '🦄 ' + (LANG === 'ko' ? '내리기' : 'Get off')) : null),
      this.mode === 'world' ? h('button', { id: 'goal-banner', onclick: () => (p.eggs.length && !f.dreamReady && !f.bigEgg) ? this.openBag('eggs') : this.openMissions() }, h('div', { class: 'goal-label' }, S.goalLabel), h('div', { class: 'goal-text' }, this.goalText())) : null,
      h('div', { id: 'top-right' },
        h('button', { class: 'res-pill', title: S.res.stars, onclick: () => this.toast('🌟 ' + S.res.stars, 4000) }, '🌟 ', stars),
        h('button', { class: 'res-pill dust-pill', title: S.res.dust, onclick: () => this.toast('✨ ' + S.res.dust, 4000) }, ico('stardust', 'rico'), ' ', String(p.dust)),
        h('button', { class: 'res-pill', title: S.res.dex, onclick: () => this.toast('📖 ' + S.res.dex, 4000) }, ico('dex', 'rico'), ' ', `${dexCount()}/200`),
        h('button', { class: 'gear-btn moon', onclick: () => app.go.bedtime(), title: S.menu.bedtime }, '🌙'),
        h('button', { class: 'gear-btn', onclick: () => this.openSettings() }, ico('settings', 'gico'))),
      h('div', { class: 'side-dock', id: 'left-dock' },
        dock('board', S.dock.missions, 'c-orange', () => this.openMissions()),
        dock('map', S.dock.map, 'c-blue', () => this.openMap()),
        dock('camera', S.dock.album, 'c-red', () => this.openAlbum()),
        dock('fun', LANG === 'ko' ? '놀이' : 'Fun', 'c-pink', () => this.openFun(), funBadge()),
        dock('ride', LANG === 'ko' ? '탈것' : 'Rides', 'c-blue', () => this.openRides(), RIDES.filter(r => { const q = rideQuest(r.vid); return q.done && !q.owned; }).length)),
      h('div', { class: 'side-dock', id: 'right-dock' },
        dock('dex', S.dock.dex, 'c-coral', () => this.openDex()),
        dock('pet', S.dock.team, 'c-green', () => this.openTeam()),
        dock('shop', S.dock.shop, 'c-purple', () => this.openShop())),
      this.mode === 'house' ? this.houseBar() : null,
      showBottom ? h('div', { id: 'bottom-dock' },
        h('button', { class: 'dock-btn bag', onclick: () => this.openBag() }, h('div', { class: 'dock-bubble c-violet big' }, ico('bag', 'dico')), h('span', { class: 'dock-label c-green' }, S.dock.bag), bagBadge),
        h('button', { class: 'circle-btn c-teal', onclick: () => this.openTrade(), title: 'Trade (T)' }, ico('trade', 'cico'), h('span', { class: 'key-chip' }, 'T')),
        h('button', { class: 'circle-btn c-orange2', onclick: () => this.takePhoto(), title: 'Photo (P)' }, ico('camera', 'cico'), h('span', { class: 'key-chip' }, 'P')),
        this.mode === 'world' ? h('button', { class: 'circle-btn c-blue2 cam-btn', onclick: () => this.cycleCam(), title: S.net.cam[camMode()] + ' (V)' }, '🎥', h('span', { class: 'key-chip' }, 'V')) : null,
) : null,
    );
  },
  // 시점 바꾸기: 기본 → 멀리 보기 → 위에서 보기 (화면 오른쪽을 위아래로 끌어도 돼요)
  cycleCam() {
    const i = (camMode() + 1) % CAM_PRESETS.length; setCamMode(i);
    const sc = engine.current; if (sc && 'camPitch' in sc) sc.camPitch = CAM_PRESETS[i].pitch;
    sfx.button?.(); this.toast('🎥 ' + S.net.cam[i], 1500);
    const b = document.querySelector('.cam-btn'); if (b) b.title = S.net.cam[i] + ' (V)';
  },
  goalText() {
    const p = me(), f = F();
    if (f.dreamReady) return S.goal.dream;
    if (f.bigEgg) return t(S.goal.bigEgg, { v: VILLAGE_BY_ID[f.bigEgg.village].en });
    if (p.eggs.length) return t(S.goal.eggs, { n: p.eggs.length });
    if (p.delivery) return t(S.goal.delivery, { v: VILLAGE_BY_ID[p.delivery.to].en });
    if (p.mapPieces.length >= RULES.mapPiecesNeeded) return S.goal.dig;
    return S.goal.explore;
  },
  switchProfile() {
    if (!state.together) return;
    [state.profile, state.p2] = [state.p2, state.profile];
    this.refreshHud(); this.toast(pname(state.profile));
  },

  // ---------- 가까이 가면 뜨는 상호작용 버튼 (화면 아래, 2인 모드는 좌우) ----------
  updatePrompts(world) {
    const seenNow = new Set();
    if (!this.modalOpen) for (const kid of world.kids) {
      const it = world.nearestFor(kid); if (!it) continue;
      const key = kid.index + ':' + (it.label || ''); seenNow.add(key);
      let b = this.prompts.get(key);
      if (!b) {
        b = h('button', { class: 'iprompt' + (state.together ? (kid.index ? ' p2' : ' p1') : ''), onclick: () => { if (!morphBlocks(kid, it)) it.use(kid); } },
          h('span', {}, it.label), h('span', { class: 'e-key' }, state.together ? (kid.index ? 'Enter' : 'E') : 'E / Tap'));
        this.promptLayer.append(b); this.prompts.set(key, b);
      }
      b.onclick = () => { if (morphBlocks(kid, it)) return; sfx.button(); it.use(kid); };
    }
    for (const [k, b] of this.prompts) if (!seenNow.has(k)) { b.remove(); this.prompts.delete(k); }
  },
  clearPrompts() { for (const b of this.prompts.values()) b.remove(); this.prompts.clear(); },

  // ---------- 타이틀 → 프로필 선택 ----------
  showTitle() {
    this.setMode('none'); this.close(true);
    const bg = A.firstImage('images/title');
    const go = () => { sfx.sparkle(); this.showProfiles(); };
    rc(this.screen, h('div', { class: 'title-screen' + (bg ? ' has-bg' : ''), style: bg ? `background-image:url("${encodeURI(bg)}")` : '', onclick: go },
      bg ? null : h('h1', { class: 'logo' }, S.title),
      h('div', { class: 'tap-start' }, S.tapToStart)));
  },
  showProfiles() {
    this.setMode('none'); this.close(true);
    const card = (p) => { const im = P(p.id).avatar && A.kidImage(P(p.id).avatar); return h('div', { class: 'profile-card', onclick: () => app.go.start(p.id, false) },
      h('div', { class: 'profile-avatar' + (im ? ' has-img' : ''), style: `background:${p.grad}` + (im ? `;background-image:url("${encodeURI(im)}"),${p.grad}` : '') }, im ? '' : p.emoji),
      h('div', { class: 'profile-name' }, p.en),
      h('div', { class: 'profile-desc' }, S.profileDesc[p.id]),
      h('div', { class: 'profile-stats' }, `⭐ ${P(p.id).dust} · 📖 ${dexCount(p.id)}/200`),
      h('button', { class: 'profile-play-btn', style: `background:${p.btn}` }, t(S.startAs, { name: p.en }))); };
    rc(this.screen, h('div', { class: 'login' },
      h('div', { class: 'login-badge' }, S.badge),
      h('h1', { class: 'login-title' }, "SEOABEEN'S", h('br'), 'PET ADVENTURE'),
      h('div', { class: 'login-sub' }, S.chooseProfile),
      h('div', { class: 'profile-cards' }, ...PROFILES.map(card)),
      h('button', { class: 'btn together', onclick: () => app.go.start('seoah', true) }, '👧👦 ' + S.playTogether, h('small', {}, S.playTogetherSub)),
      this.gfxRow(),
      h('div', { id: 'install-slot' })));
    this.offerInstall();
  },
  /** 화질 고르기 (이 기기에만 적용, 바꾸면 다시 불러옴) */
  gfxRow() {
    return h('div', { class: 'gfx-row' }, h('span', {}, '🎨 화질'),
      ...GFX_KEYS.map(k => h('button', { class: 'gfx-btn' + (GFX === k ? ' on' : ''), onclick: e => { e.stopPropagation(); if (GFX === k) return; this.toast(GFX_LABEL[k] + ' 화질로 바꿀게요~'); setGfx(k, () => store.flush()); } }, GFX_LABEL[k])));
  },
  // 컴퓨터: 클로드 데스크톱 앱에서 열면 '바탕화면 앱으로 설치' 버튼 (아이콘 하나로 바로 실행)
  async offerInstall() {
    try {
      const d = await window.claude?.use?.('desktop'); const st = await d?.install?.state?.();
      const slot = document.getElementById('install-slot'); if (!slot) return;
      if (st === 'available') rc(slot, h('button', { class: 'btn small install-btn', onclick: () => d.install.request() }, '🖥️ ' + S.net.install));
    } catch { /* 설치를 못 하는 곳 */ }
  },
  hideScreen() { rc(this.screen); },
  // 처음 시작할 때 내 캐릭터 고르기 (8명 중, 이미 다른 아이가 고른 캐릭터는 못 고름)
  pickAvatar(id, done) {
    this.setMode('none'); this.close(true);
    const prof = PROFILES.find(p => p.id === id), taken = A.takenKids().filter(k => k !== P(id).avatar);
    const card = k => { const im = A.kidImage(k), off = taken.includes(k);
      return h('button', { class: 'avatar-card' + (off ? ' off' : ''), disabled: off ? '' : null, onclick: () => { if (off) return; sfx.sparkle(); P(id).avatar = k; save(id); done(); } },
        im ? h('img', { src: im, alt: k }) : h('div', { class: 'avatar-ph' }, k.startsWith('b') ? '👦' : '👧'), off ? h('div', { class: 'avatar-taken' }, S.pickTaken) : null); };
    rc(this.screen, h('div', { class: 'login avatar-pick' },
      h('div', { class: 'login-badge' }, prof.emoji + ' ' + prof.en),
      h('h1', { class: 'login-title small' }, t(S.pickChar, { name: prof.en })),
      h('div', { class: 'avatar-grid' }, ...A.KID_CHOICES.map(card)),
      h('button', { class: 'btn gray', onclick: () => this.showProfiles() }, '◀ ' + S.back)));
  },

  // ---------- 지도 (월드맵 그림 위에서 바로 이동) ----------
  openMap(world = false) {
    const sc = engine.current;
    if (!world && sc?.vid && sc.L && sc.kids) return this.openVillageMap(sc);
    const bg = A.firstImage('images/worldmap');
    const big = F().bigEgg;
    // 지금 있는 곳에 '📍 여기' 표시
    const kn = sc?.constructor?.name, meEmoji = PROFILES.find(p => p.id === state.profile)?.emoji || '⭐';
    const hereKey = sc?.vid && kn === 'Village' ? 'v:' + sc.vid : kn === 'Plaza' ? 'plaza' : kn === 'Playground' ? 'playground' : kn === 'Interior' && sc.kind === 'kid' ? 'house:' + sc.owner : kn === 'Interior' && sc.village ? 'v:' + sc.village : null;
    let pinKey = null;
    const pin = (x, y, emoji, name, sub, fn, color = '#ff8fb8', extra = null) => { const here = pinKey && pinKey === hereKey; return h('button', { class: 'vpin' + (here ? ' here' : ''), style: `left:${x}%;top:${y}%;--c:${color}`, onclick: () => { this.close(true); fn(); } },
      here ? h('div', { class: 'vhere' }, meEmoji + ' ' + S.map.here) : null,
      h('div', { class: 'vemoji' }, emoji), h('div', { class: 'vname' }, name), sub ? h('div', { class: 'vprog' }, sub) : null, extra); };
    const body = h('div', { class: 'map-box' + (bg ? ' has-bg' : ''), style: bg ? `background-image:url("${encodeURI(bg)}")` : '' },
      ...VILLAGES.map(v => (pinKey = 'v:' + v.id, pin(v.mapPos[0], v.mapPos[1], ELEMENT_EMOJI[v.id], t(S.vname, { v: v.en }), `${PETS.filter(p => p.el === v.id && owns(p.id)).length}/20`, () => app.go.village(v.id), v.color, big?.village === v.id ? h('div', { class: 'bigegg' }, '🥚 ' + S.map.bigEggHere) : ff().dadBox && !ff().dadBox.found && ff().dadBox.vid === v.id ? h('div', { class: 'bigegg dadbox' }, '🎁') : null))),
      (pinKey = 'plaza', pin(50, 50, '🏡', S.zone.plaza, null, () => app.go.plaza())),
      (pinKey = 'house:seoah', pin(42, 34, '🏠', S.zone.seoahHouse, null, () => app.go.house('seoah'), '#ff8fb8')),
      (pinKey = 'house:seobin', pin(58, 34, '🏠', S.zone.seobinHouse, null, () => app.go.house('seobin'), '#6fb8ff')),
      (pinKey = 'playground', pin(62, 52, '🎠', S.map.playground, null, () => app.go.playground(), '#9be37a')));
    const banner = big ? h('button', { class: 'bigegg-banner', onclick: () => { this.close(true); app.go.village(big.village); } }, '🥚 ' + t(S.coop.bigEggFell, { v: VILLAGE_BY_ID[big.village]?.en || '' }) + ' ➜') : null;
    this.open('🗺️ ' + S.map.title, h('div', {}, banner, body), { wide: true, color: 'blue' });
  },

  // 마을 안에서 지도: 마을 그림 + 아이 위치
  openVillageMap(sc) {
    const box = h('div', { class: 'vmap', style: `background-image:url("${villageMapImage(sc.vid)}")` });
    const dot = (x, z, cls, txt) => box.append(h('div', { class: 'vdot ' + cls, style: `left:${toU(x)}%;top:${toV(z)}%` }, txt));
    if (sc.entry) dot(sc.entry.x, sc.entry.z, 'gate', '🚪');
    if (sc.bigEgg && !sc.bigEgg.done) { dot(sc.bigEgg.nest.x, sc.bigEgg.nest.z, 'nest', '🪺'); dot(sc.bigEgg.obj.position.x, sc.bigEgg.obj.position.z, 'big', '🥚'); }
    if (sc.dadBoxPos) dot(sc.dadBoxPos.x, sc.dadBoxPos.z, 'dadbox', '🎁'); // 아빠의 깜짝 상자
    (sc.traceTicks || []).forEach(m => dot(m.position.x, m.position.z, 'ninja', '🐾')); // 닌자 발자국
    sc.kids.forEach(k => dot(k.pos.x, k.pos.z, 'kid k' + k.index, PROFILES.find(p => p.id === k.profileId)?.emoji || '⭐'));
    const found = sc.eggSpots ? sc.eggSpots.filter(s => s.found).length : 0;
    this.open('🗺️ ' + t(S.map.village, { v: t(S.vname, { v: sc.v.en }) }), h('div', {}, box,
      h('div', { class: 'row center-row' }, h('span', { class: 'tag' }, '🥚 ' + t(S.mis.found, { n: found, m: RULES.hiddenEggsPerVillage })),
        h('button', { class: 'btn', onclick: () => this.openMap(true) }, S.map.world))), { wide: true, color: 'blue' });
  },

  // ---------- 미션 ----------
  openMissions() {
    const p = me(), f = F(), sc = engine.current;
    const row = (title, desc, reward) => h('div', { class: 'mrow' }, h('div', { class: 'mtitle' }, title), desc ? h('div', { class: 'mdesc' }, desc) : null, reward ? h('div', { class: 'mreward' }, reward) : null);
    const rows = [];
    if (f.dreamReady) rows.push(h('button', { class: 'btn big dream-btn', onclick: () => this.openDream() }, '💙🥚 ' + S.goal.dream));
    if (sc?.eggSpots) rows.push(row('🥚 ' + t(S.mis.hidden, { v: t(S.vname, { v: sc.v.en }) }), S.mis.hiddenDesc, t(S.mis.found, { n: sc.eggSpots.filter(s => s.found).length, m: RULES.hiddenEggsPerVillage })));
    if (sc?.baby && !sc.baby.home) rows.push(row('😢 ' + S.board.baby, S.mis.babyDesc, S.mis.babyReward));
    const ninjaLeft = VILLAGES.filter(v => !owns(PETS.find(x => x.el === v.id && x.grade === 'mythic').id));
    const traces = VILLAGES.map(v => `${ELEMENT_EMOJI[v.id]}${p.villages[v.id].traces}`).join(' ');
    if (ninjaLeft.length) rows.push(row('🥷 ' + S.mis.ninja, S.mis.ninjaDesc, traces));
    rows.push(row('🗺️ ' + t(S.board.map, { n: p.mapPieces.length }), S.mis.mapDesc, S.mis.mapReward));
    if (p.delivery) rows.push(row('📦 ' + t(S.board.delivery, { v: VILLAGE_BY_ID[p.delivery.to].en }), S.mis.deliveryGo, S.mis.deliveryReward));
    else rows.push(row('📦 ' + S.mis.delivery, S.mis.deliveryStart, null));
    if (!p.photoReq) { const els = [...new Set(ownedIds().map(x => petInfo(x)?.el).filter(Boolean))]; if (els.length) { p.photoReq = { el: rand(els), n: 2 }; save(); } }
    if (p.photoReq) rows.push(row('📷 ' + t(S.board.photo, { req: reqText(p.photoReq) }), S.mis.photoDesc, S.mis.photoReward));
    rows.push(row('🌈 ' + S.mis.rainbow, S.mis.rainbowDesc, S.mis.rainbowReward));
    rows.push(row('🌟 ' + t(S.board.coop, { n: f.coopN }), S.mis.coopDesc, f.bigEgg ? t(S.goal.bigEgg, { v: VILLAGE_BY_ID[f.bigEgg.village].en }) : S.mis.coopReward));
    this.open('📋 ' + S.board.title, h('div', { class: 'list' }, ...rows), { wide: true, color: 'orange' });
  },
  openBoard() { this.openMissions(); },
  showBaby(pid) {
    $('#babyHint')?.remove();
    if (!pid) return;
    this.root.append(h('div', { id: 'babyHint' }, h('div', {}, '😢 ' + S.mission.babyCry), silhouette(pid, 72)));
  },

  // ---------- 도감 ----------
  openDex(opts = {}) {
    const st = { who: opts.who || state.profile, el: 'all', grade: 'all', shiny: false, page: 0, q: '' };
    const bg = A.firstImage('images/dex');
    const body = h('div', { class: 'dex' + (bg ? ' has-bg' : ''), style: bg ? `background-image:url("${encodeURI(bg)}")` : '' });
    const search = h('input', { type: 'text', class: 'search', placeholder: S.ui.search });
    search.addEventListener('input', () => { st.q = search.value.trim().toLowerCase(); st.page = 0; render(true); });
    const render = (keepFocus = false) => {
      let list = PETS.filter(p => (st.el === 'all' || p.el === st.el) && (st.grade === 'all' || p.grade === st.grade));
      if (st.shiny) list = list.filter(p => P(st.who).dex[p.id]?.shiny);
      if (st.q) list = list.filter(p => String(p.id) === st.q || (seen(p.id, st.who) && (p.en.toLowerCase().includes(st.q) || p.ko.includes(st.q))));
      const per = 24, pages = Math.max(1, Math.ceil(list.length / per)); st.page = Math.min(st.page, pages - 1);
      const slice = list.slice(st.page * per, st.page * per + per);
      const sib = state.profile === 'guest' ? null : (state.profile === 'seoah' ? 'seobin' : 'seoah');
      rc(body,
        h('div', { class: 'tabs' },
          h('button', { class: 'tab' + (st.who === state.profile ? ' on' : ''), onclick: () => { st.who = state.profile; render(); } }, S.dex.mine),
          sib ? h('button', { class: 'tab' + (st.who === sib ? ' on' : ''), onclick: () => { st.who = sib; render(); } }, t(S.dex.sibling, { name: pname(sib) })) : null,
          search,
          h('span', { class: 'count' }, t(S.dex.count, { n: dexCount(st.who) }))),
        h('div', { class: 'chips' },
          h('button', { class: 'fchip' + (st.el === 'all' ? ' on' : ''), onclick: () => { st.el = 'all'; st.page = 0; render(); } }, S.dex.all),
          ...VILLAGES.map(v => h('button', { class: 'fchip' + (st.el === v.id ? ' on' : ''), style: `--c:${v.color}`, onclick: () => { st.el = v.id; st.page = 0; render(); } }, ELEMENT_EMOJI[v.id] + ' ' + v.en))),
        h('div', { class: 'chips' },
          ...[{ id: 'all', en: S.dex.all, border: '#ccc' }, ...GRADES].map(g => h('button', { class: 'fchip' + (st.grade === g.id ? ' on' : ''), style: `--c:${g.border}`, onclick: () => { st.grade = g.id; st.page = 0; render(); } }, g.en)),
          h('button', { class: 'fchip' + (st.shiny ? ' on' : ''), onclick: () => { st.shiny = !st.shiny; render(); } }, '✨ ' + S.dex.shiny)),
        h('div', { class: 'grid' }, ...slice.map(p => {
          const s = seen(p.id, st.who);
          const cell = h('button', { class: 'cell' + (me().partner === p.id && st.who === state.profile ? ' active' : ''), onclick: () => s ? this.openCard(p.id, st.who) : this.toast(t(S.ui.notMetToast, { id: p.id, v: t(S.vname, { v: VILLAGE_BY_ID[p.el].en }) })) },
            h('span', { class: 'num' }, '#' + p.id),
            petThumb(p.id, { silhouette: !s, size: 72, profileId: st.who, shiny: P(st.who).dex[p.id]?.shiny && st.shiny }),
            h('div', { class: 'cname' }, s ? p.en : S.dex.unknown), gradeTag(p.id));
          if (s && !owns(p.id, st.who)) cell.classList.add('gone');
          return cell;
        })),
        h('div', { class: 'pager' },
          h('button', { class: 'btn small', onclick: () => { st.page = Math.max(0, st.page - 1); render(); } }, '◀'),
          h('span', {}, `${st.page + 1} / ${pages}`),
          h('button', { class: 'btn small', onclick: () => { st.page = Math.min(pages - 1, st.page + 1); render(); } }, '▶')));
      if (keepFocus) { search.focus(); }
    };
    render();
    this.open('📖 ' + S.dex.title, body, { wide: true, color: 'coral' });
  },

  openCard(pid, profileId = state.profile) {
    const info = petInfo(pid); if (!info) return;
    const g = GRADE_BY_ID[info.grade], r = P(profileId).dex[pid] || {}, mine = profileId === state.profile && owns(pid, profileId);
    const p = me(), tr = mine && undoableTrade(pid);
    const hearts = Math.round((r.fr || 0) / 10);
    const body = h('div', { class: 'card' },
      h('div', { class: 'card-top' }, petThumb(pid, { size: 170, profileId, shiny: r.shiny }),
        h('div', { class: 'card-info' },
          h('h3', {}, (r.bestie ? '👑 ' : '') + info.en + (r.nick ? ` “${r.nick}”` : '')), h('div', { class: 'ko' }, `#${pid} ${otherName(info)}`),
          h('div', { class: 'badge', style: `background:${g.border}` }, g.en), ' ',
          h('div', { class: 'badge', style: `background:${VILLAGE_BY_ID[info.el]?.color}` }, ELEMENT_EMOJI[info.el] + ' ' + (VILLAGE_BY_ID[info.el]?.en || '')),
          r.shiny ? h('div', { class: 'badge shiny' }, '✨ Shiny') : null,
          h('p', { class: 'intro' }, info.introEn),
          info.dream ? h('p', {}, '💙 ' + S.card.dream) : null,
          h('div', { class: 'stat' }, S.card.friendship + ': ', h('span', { class: 'hearts' }, '💗'.repeat(hearts) + '🤍'.repeat(10 - hearts))),
          h('div', { class: 'stat' }, S.card.favSnack + ': ', snackPic(favSnack(pid), 'inline'), ' ' + SNACKS[favSnack(pid)].en),
          r.spotKnown ? h('div', { class: 'stat' }, S.card.favSpot + ': ' + r.spot) : null,
          trickLevel(r.fr || 0) ? h('div', { class: 'stat' }, '🎪 ' + S.play.tricks.slice(0, trickLevel(r.fr || 0)).join(', ')) : null,
          r.ribbon ? h('div', { class: 'stat' }, '🎀 ' + S.card.ribbon) : null)),
      this.bondBox(pid, r, mine, profileId),
      mine ? h('div', { class: 'row' },
        p.partner === pid ? h('div', { class: 'tag on' }, '💗 ' + S.card.isPartner) : h('button', { class: 'btn', onclick: () => { setPartner(pid); this.toast('💗 ' + info.en); this.close(); app.go.refreshActors(); } }, '💗 ' + S.card.partner),
        p.team.includes(pid) ? h('div', { class: 'tag on' }, '⭐ ' + S.card.inTeam) : p.partner !== pid ? h('button', { class: 'btn', onclick: () => this.tryAddTeam(pid) }, '⭐ ' + S.card.team) : null,
        h('button', { class: 'btn pink', onclick: () => this.openWear(pid) }, '🎀 ' + S.card.decorate),
        morphOf(profileId) === pid ? h('button', { class: 'btn gray', onclick: () => { this.close(); app.go.morph(profileId, null); } }, '🙋 ' + (LANG === 'ko' ? '사람으로 돌아오기' : 'Turn back'))
          : h('button', { class: 'btn purple', onclick: () => { this.close(); app.go.morph(profileId, pid); this.toast('🪄 ' + (LANG === 'ko' ? `짠! ${info.ko} 변신!` : `You became ${info.en}!`), 2600); } }, '🪄 ' + (LANG === 'ko' ? '변신하기' : 'Transform')),
        tr ? h('button', { class: 'btn gray', onclick: () => { undoTrade(tr); this.toast(S.trade.undone); this.close(); } }, '↩️ ' + S.card.undo) : null) : null);
    this.open(info.en, body, { wide: true, color: 'coral' });
  },
  // 친밀도 5단계 혜택 안내 + 별명 + 단짝 오라 켜고 끄기
  bondBox(pid, r, mine, profileId) {
    const tier = tierOf(r.fr);
    const list = h('div', { class: 'bond-list' }, ...S.bond.tiers.map((txt, i) => h('div', { class: 'bond-row' + (tier > i ? ' on' : '') },
      h('span', { class: 'bond-hearts' }, '💗×' + (i + 1) * 2), h('span', {}, (tier > i ? '✅ ' : '🔒 ') + txt))));
    let nickRow = null, auraRow = null;
    if (mine && tier >= 2) {
      const inp = h('input', { type: 'text', maxlength: 12, value: r.nick || '', placeholder: S.bond.nickPh, class: 'nick-input' });
      nickRow = h('div', { class: 'row' }, S.bond.nick + ': ', inp, h('button', { class: 'btn small', onclick: () => { rec(pid, profileId).nick = inp.value.trim().slice(0, 12); save(profileId); this.toast('🏷️ ' + S.bond.saved); this.refreshBond(pid); this.openCard(pid, profileId); } }, S.bond.save));
    }
    if (mine && tier >= 5) {
      auraRow = h('div', { class: 'row' }, '🌟 ' + S.bond.aura + ': ',
        h('button', { class: 'tag' + (r.aura !== 0 ? ' on' : ''), onclick: () => { rec(pid, profileId).aura = 1; save(profileId); this.refreshBond(pid); this.openCard(pid, profileId); } }, S.bond.on),
        h('button', { class: 'tag' + (r.aura === 0 ? ' on' : ''), onclick: () => { rec(pid, profileId).aura = 0; save(profileId); this.refreshBond(pid); this.openCard(pid, profileId); } }, S.bond.off));
    }
    return h('div', { class: 'bond-box' }, h('h4', {}, '💞 ' + S.bond.title), list, nickRow, auraRow);
  },
  refreshBond(pid) { for (const k of engine.current?.kids || []) if (k.partner?.pid === pid) k.partner.setBond(); },
  tryAddTeam(pid) {
    const r = addToTeam(pid);
    if (r === 'ok') { this.toast('⭐ ' + petInfo(pid).en); this.close(); app.go.refreshActors(); return; }
    if (r === 'full') {
      this.open(S.team.full, h('div', { class: 'grid' }, ...me().team.map(x => h('button', { class: 'cell', onclick: () => {
        removeFromTeam(x); addToTeam(pid); this.toast(t(S.team.goHome, { pet: petInfo(x).en, v: VILLAGE_BY_ID[petInfo(x).el].en }), 3000); this.close(); app.go.refreshActors();
      } }, petThumb(x, { size: 76 }), h('div', { class: 'cname' }, petInfo(x).en)))));
    }
  },

  // ---------- 우리 팀 ----------
  openTeam() {
    const p = me();
    const slot = (pid, label) => pid ? h('button', { class: 'cell', onclick: () => this.openCard(pid) }, petThumb(pid, { size: 84 }), h('div', { class: 'cname' }, petInfo(pid).en), label ? h('div', { class: 'tag' }, label) : null)
      : h('button', { class: 'cell empty', onclick: () => this.openPicker(S.card.team, ownedIds().filter(x => x !== p.partner && !p.team.includes(x)), x => this.tryAddTeam(x)) }, h('div', { class: 'thumb ph-empty' }, '+'), h('div', { class: 'cname' }, S.team.empty));
    const body = h('div', {},
      h('h3', {}, '💗 ' + S.team.partner), h('div', { class: 'grid' }, slot(p.partner, null)),
      h('h3', {}, '⭐ ' + t(S.team.slots, { n: p.team.length })),
      h('div', { class: 'grid' }, ...Array.from({ length: RULES.teamSize }, (_, i) => slot(p.team[i]))),
      h('div', { class: 'row' }, h('button', { class: 'btn big', onclick: () => { this.close(); app.go.playground(); } }, '🎠 ' + S.team.playground)));
    this.open('⭐ ' + S.team.title, body, { wide: true, color: 'green' });
  },
  openPicker(title, ids, pick) {
    const body = h('div', { class: 'grid scroll' }, ...ids.map(x => h('button', { class: 'cell', onclick: () => pick(x) }, petThumb(x, { size: 76 }), h('div', { class: 'cname' }, petInfo(x).en), gradeTag(x))));
    if (!ids.length) body.append(h('p', {}, S.common.none));
    this.open(title, body, { wide: true });
  },

  // ---------- 가방 ----------
  openBag(tab = 'pets') {
    const p = me();
    const tabs = [['pets', S.ui.tabPets], ['eggs', t(S.ui.tabEggs, { n: p.eggs.length })], ['snacks', S.ui.tabSnacks], ['furniture', S.ui.tabFurn], ['acc', S.ui.tabAcc]];
    let body;
    if (tab === 'pets') {
      body = h('div', { class: 'grid' }, ...ownedIds().map(pid => h('div', { class: 'cell' + (p.partner === pid ? ' active' : '') },
        petThumb(pid, { size: 70 }), h('div', { class: 'cname' }, petInfo(pid).en), gradeTag(pid),
        h('button', { class: 'btn tiny' + (p.partner === pid ? ' gray' : ''), onclick: () => { if (p.partner !== pid) { setPartner(pid); this.toast(`🐾 ${petInfo(pid).en}!`); app.go.refreshActors(); this.openBag('pets'); } } }, p.partner === pid ? S.card.isPartner : S.ui.walkTogether))));
    } else if (tab === 'eggs') {
      const byEl = {}; p.eggs.forEach(e => { const k = e.kind === 'element' ? e.el : e.kind; byEl[k] = (byEl[k] || 0) + 1; });
      body = h('div', {}, h('div', { class: 'grid' }, ...Object.entries(byEl).map(([k, n]) => h('div', { class: 'cell' },
        eggPic(k, ELEMENT_EMOJI[k] || { ninja: '🥷', rainbow: '🌈', treasure: '💎', celestial: '👑' }[k] || '🥚'),
        h('div', { class: 'cname' }, t(S.ui.eggName, { v: VILLAGE_BY_ID[k]?.en || S.ui.eggKinds[k] || k })), h('div', { class: 'cname' }, '×' + n)))),
        p.eggs.length ? h('div', { class: 'row center-row' }, h('button', { class: 'btn big', onclick: () => { this.close(); app.go.hatch(); } }, '🐣 ' + S.menu.hatch)) : h('p', {}, S.hatch.noEggs));
    } else if (tab === 'snacks') {
      body = h('div', {}, h('div', { class: 'grid' }, ...Object.entries(SNACKS).map(([k, s]) => h('button', { class: 'cell', onclick: () => this.openSnackInfo(k) }, snackPic(k), h('div', { class: 'cname' }, s.en), h('div', { class: 'cname' }, '×' + (p.snacks[k] || 0))))),
        h('p', { class: 'small' }, LANG === 'ko' ? '👆 간식을 누르면 설명이 나와요' : '👆 Tap a snack to learn about it'));
    } else if (tab === 'furniture') {
      body = h('div', {}, h('div', { class: 'grid' }, ...furnitureCatalog().filter(f => !f.yard && p.house.furniture[f.id]).map(f => h('div', { class: 'cell' }, furnPic(f), h('div', { class: 'cname' }, f.en), h('div', { class: 'cname' }, '×' + p.house.furniture[f.id])))),
        h('p', { class: 'small' }, S.ui.houseHint));
    } else {
      body = h('div', { class: 'grid' }, ...p.acc.owned.map(id => itemById(id)).filter(Boolean).map(it => h('div', { class: 'cell' }, accPic(it, SHAPE_EMOJI[it.shape] || '🎁'), h('div', { class: 'cname' }, it.en), h('button', { class: 'btn tiny', onclick: () => this.openWearItem(it) }, S.shop.wear))));
    }
    this.open('🎒 ' + S.bag.title, h('div', {}, h('div', { class: 'tabs' }, ...tabs.map(([k, l]) => h('button', { class: 'tab' + (k === tab ? ' on' : ''), onclick: () => this.openBag(k) }, l))), body), { wide: true, color: 'violet' });
  },

  // ---------- 상점 (펫 소품 · 가구) ----------
  openShop(tab = 'acc') {
    const p = me();
    const buy = (price, ok) => { if (p.dust < price) { sfx.error(); this.toast(S.shop.notEnough); return; } p.dust -= price; ok(); save(); sfx.coin(); this.refreshHud(); };
    let body;
    if (tab === 'acc') {
      body = h('div', { class: 'grid' }, ...shopList().filter(it => !it.gift).map(it => {
        const has = p.acc.owned.includes(it.id);
        return h('div', { class: 'cell shop' }, accPic(it, SHAPE_EMOJI[it.shape] || '🎁'), h('div', { class: 'cname' }, it.en),
          has ? h('button', { class: 'btn tiny green', onclick: () => this.openWearItem(it) }, S.shop.wear)
            : h('button', { class: 'btn tiny gold', onclick: () => buy(it.price, () => { p.acc.owned.push(it.id); this.toast(t(S.shop.bought, { item: it.en })); this.openShop('acc'); }) }, '⭐ ' + it.price));
      }));
    } else {
      const ko = LANG === 'ko', yard = (p.house.yard ||= []);
      body = h('div', {}, h('div', { class: 'grid' }, ...furnitureCatalog().filter(f => !f.yard).map(f => h('div', { class: 'cell shop' }, furnPic(f), h('div', { class: 'cname' }, f.en), h('div', { class: 'cname small' }, t(S.ui.have, { n: p.house.furniture[f.id] || 0 })),
        h('button', { class: 'btn tiny gold', onclick: () => buy(f.price, () => { p.house.furniture[f.id] = (p.house.furniture[f.id] || 0) + 1; this.toast(t(S.shop.bought, { item: f.en })); this.openShop('furn'); }) }, '⭐ ' + f.price)))),
        h('h3', {}, '🌷 ' + (ko ? '마당 꾸미기' : 'Yard')), h('p', { class: 'small' }, ko ? `사면 광장에 있는 내 집 마당에 바로 놓여요. (최대 ${YARD_SLOTS.length}개 · 다시 누르면 치우기/놓기)` : `Placed in your yard at the plaza right away (up to ${YARD_SLOTS.length}).`),
        h('div', { class: 'grid' }, ...furnitureCatalog().filter(f => f.yard).map(f => { const owned = (p.house.yardOwned ||= []).includes(f.id), placed = yard.includes(f.id);
          return h('div', { class: 'cell shop' + (placed ? ' active' : '') }, furnPic(f), h('div', { class: 'cname' }, f.en), h('div', { class: 'cname small' }, placed ? (ko ? '🌷 마당에 있어요' : '🌷 In your yard') : owned ? (ko ? '치워 둠' : 'Stored') : ''),
            owned ? h('button', { class: 'btn tiny ' + (placed ? 'gray' : 'green'), onclick: () => { if (placed) yard.splice(yard.indexOf(f.id), 1); else if (yard.length >= YARD_SLOTS.length) return this.toast(ko ? '마당이 꽉 찼어요!' : 'Your yard is full!'); else yard.push(f.id); save(); this.refreshYard?.(); this.openShop('furn'); } }, placed ? (ko ? '치우기' : 'Remove') : (ko ? '마당에 놓기' : 'Place'))
              : h('button', { class: 'btn tiny gold', onclick: () => { if (yard.length >= YARD_SLOTS.length) return this.toast(ko ? '마당이 꽉 찼어요! 하나 치우고 사요.' : 'Yard is full!'); buy(f.price, () => { p.house.yardOwned.push(f.id); yard.push(f.id); this.toast('🌷 ' + (ko ? '마당에 놓았어요!' : 'Placed in your yard!')); this.refreshYard?.(); this.openShop('furn'); }); } }, '⭐ ' + f.price)); })));
    }
    this.open('🎁 ' + S.shop.title + ` (⭐ ${p.dust})`, h('div', {},
      h('div', { class: 'tabs' }, h('button', { class: 'tab' + (tab === 'acc' ? ' on' : ''), onclick: () => this.openShop('acc') }, S.ui.shopAcc), h('button', { class: 'tab' + (tab === 'furn' ? ' on' : ''), onclick: () => this.openShop('furn') }, S.ui.shopFurn)),
      body), { wide: true, color: 'purple' });
  },
  refreshYard() { const sc = engine.current; if (sc?.buildYard) sc.buildYard(state.profile === 'guest' ? null : state.profile); },
  openRides() {
    const p = me(), ko = LANG === 'ko'; p.rides ||= [];
    const pic = r => { const u = rideIcon(r.id); return u ? h('img', { class: 'ride-pic', src: u, alt: '' }) : h('div', { class: 'ride-pic emo' }, '🦄'); };
    const check = (ok, txt) => h('div', { class: 'rq' + (ok ? ' ok' : '') }, (ok ? '✅ ' : '⬜ ') + txt);
    const cards = RIDES.map(r => { const q = rideQuest(r.vid), v = VILLAGE_BY_ID[r.vid], vn = t(S.vname, { v: v.en }), riding = p.riding === r.id;
      return h('div', { class: 'cell ride-card' + (q.owned ? ' owned' : '') + (riding ? ' active' : '') }, pic(r), h('div', { class: 'cname' }, rideName(r)), h('small', {}, vn),
        q.owned ? h('button', { class: 'btn tiny ' + (riding ? 'gray' : 'green'), onclick: () => { p.riding = riding ? null : r.id; save(); const sc = engine.current; sc?.kids?.filter(k => k.profileId === state.profile).forEach(k => applyRide(k)); this.close(); this.refreshHud(); this.toast(riding ? (ko ? '내렸어요!' : 'Got off!') : '🦄 ' + rideName(r) + (ko ? ' 타고 출발!' : ' — let\'s go!')); } }, riding ? (ko ? '내리기' : 'Get off') : (ko ? '타기' : 'Ride'))
          : h('div', { class: 'rq-box' }, check(q.stamp, ko ? `${vn} 도장 찍기` : `Stamp in ${vn}`), check(q.pets >= NEED.pets, (ko ? `${vn} 펫 모으기 ` : `${vn} pets `) + `${q.pets}/${NEED.pets}`), check(q.eggs >= NEED.eggs, (ko ? '숨은 알 찾기 ' : 'Hidden eggs ') + `${q.eggs}/${NEED.eggs}`),
            q.done ? h('button', { class: 'btn tiny gold', onclick: () => { const got = claimRide(r.vid); if (got) { sfx.coin?.(); this.toast('🎉 ' + rideName(got) + (ko ? '을(를) 얻었어요!' : ' is yours!'), 3000); this.openRides(); this.refreshHud(); } } }, '🎁 ' + (ko ? '받기' : 'Claim')) : null)); });
    this.open('🦄 ' + (ko ? '탈것' : 'Rides') + ` (${p.rides.length}/${RIDES.length})`, h('div', {},
      h('p', { class: 'small center' }, ko ? '마을마다 미션 3개를 모두 하면 그 마을 탈것을 받아요. 타면 더 빨리 달릴 수 있어요!' : 'Finish 3 missions in a village to get its ride. Rides are faster!'),
      h('div', { class: 'grid ride-grid' }, ...cards)), { wide: true, color: 'blue' });
  },
  openWearItem(item) { this.openPicker(S.shop.choosePet, ownedIds(), pid => this.setWear(pid, item.slot, item.id)); },
  openWear(pid) {
    const p = me(), wear = p.acc.wear[pid] || {};
    const body = h('div', {}, ...['hat', 'face', 'neck'].map(slot => h('div', {},
      h('h3', {}, S.ui[slot]),
      h('div', { class: 'row wrap' },
        h('button', { class: 'tag' + (!wear[slot] ? ' on' : ''), onclick: () => this.setWear(pid, slot, null) }, '✖'),
        ...p.acc.owned.map(itemById).filter(x => x?.slot === slot).map(it => h('button', { class: 'tag' + (wear[slot] === it.id ? ' on' : ''), onclick: () => this.setWear(pid, slot, it.id) }, it.en))))),
      p.acc.owned.length ? null : h('p', {}, S.shop.notEnough + ' → 🎁'));
    this.open('🎀 ' + petInfo(pid).en, body);
  },
  setWear(pid, slot, id) {
    const p = me(); const w = (p.acc.wear[pid] ??= {});
    if (id) w[slot] = id; else delete w[slot];
    save(); sfx.sparkle(); this.close(); this.toast('🎀 ' + petInfo(pid).en);
    app.go.redress(pid, w);
  },

  // ---------- 내 집: 꾸미기 바 · 가구 트레이 · 집 스타일 ----------
  houseBar() {
    const sc = engine.current, mine = sc?.owner === state.profile || (state.together && (sc?.owner === 'seoah' || sc?.owner === 'seobin'));
    return h('div', { id: 'house-bar' },
      mine ? h('button', { class: 'house-btn h-deco' + (sc.decorating ? ' on' : ''), onclick: () => this.toggleDeco() }, sc.decorating ? '✅ ' + S.house.done : S.house.deco) : h('div', { class: 'house-btn h-visit' }, S.house.visiting),
      mine ? h('button', { class: 'house-btn h-style', onclick: () => this.openHouseStyle() }, S.house.style) : null,
      h('button', { class: 'house-btn h-exit', onclick: () => sc.leave() }, S.house.exit));
  },
  toggleDeco() {
    const sc = engine.current; if (!sc) return;
    if (sc.decorating) sc.selectFurniture?.(null);
    sc.decorating = sc.decorating ? null : { item: null, sel: null, rot: 0 };
    this.refreshHud(); this.renderDecoTray();
  },
  renderDecoTray() {
    $('#deco-tray')?.remove();
    const sc = engine.current; if (!sc?.decorating) return;
    const have = P(sc.owner).house.furniture;
    const sel = sc.decorating.sel, selItem = sel && furnitureCatalog().find(x => x.id === sel.userData.rec.f);
    const tray = h('div', { id: 'deco-tray' },
      sel ? h('div', { class: 'deco-sel' },
        h('div', { class: 'ds-name' }, furnPic(selItem || { id: sel.userData.rec.f }), h('b', {}, selItem?.en || ''), h('small', {}, S.house.moveHint)),
        h('div', { class: 'ds-btns' },
          h('button', { class: 'rot-btn', title: 'Q', onclick: () => sc.rotateSelected(Math.PI / 4) }, '↺'),
          h('button', { class: 'rot-btn', title: 'E', onclick: () => sc.rotateSelected(-Math.PI / 4) }, '↻'),
          h('button', { class: 'rot-btn wide', onclick: () => sc.rotateSelected(Math.PI) }, '🔄 ' + S.house.turnBack),
          h('button', { class: 'rot-btn wide put', onclick: () => sc.putAwaySelected() }, '🎒 ' + S.house.putAway),
          h('button', { class: 'rot-btn wide ok', onclick: () => sc.selectFurniture(null) }, '✔ ' + S.common.ok))) : null,
      h('div', { class: 'deco-head' }, h('span', {}, '🛋️ ' + S.house.place + ' · ' + S.house.remove), h('button', { class: 'btn small gold', onclick: () => this.openShop('furn') }, '🎁 ' + S.menu.shop)),
      h('div', { class: 'deco-row' }, ...furnitureCatalog().filter(f => !f.yard || have[f.id]).map(f => h('button', { class: 'deco-item' + (sc.decorating.item?.id === f.id ? ' selected' : '') + (have[f.id] ? '' : ' empty'), onclick: () => { sc.decorating.item = f; this.renderDecoTray(); } },
        furnPic(f), h('div', { class: 'cname' }, f.en), h('div', { class: 'cname' }, '×' + (have[f.id] || 0))))));
    this.root.append(tray);
  },
  openHouseStyle(tab = 'design') {
    const sc = engine.current, owner = sc?.owner || state.profile, p = P(owner), hs = p.house;
    const buy = (price, ok) => { if (p.dust < price) { sfx.error(); this.toast(S.shop.notEnough); return; } p.dust -= price; ok(); save(owner); sfx.coin(); this.refreshHud(); };
    const card = (emoji, name, using, owned, price, apply, unlock, swatch, img) => h('div', { class: 'cell' + (using ? ' active' : '') },
      img ? h('div', { class: 'surface-swatch', style: `background-image:url("${img}")` }) : h('div', { class: 'big-emoji swatch', style: swatch ? `background:${swatch}` : '' }, emoji), h('div', { class: 'cname' }, name),
      h('button', { class: 'btn tiny ' + (using ? 'gray' : owned ? 'green' : 'gold'), onclick: () => { if (using) return; if (owned) { apply(); } else buy(price, () => { unlock(); apply(); }); save(owner); this.toast('✨ ' + S.house.applied); this.openHouseStyle(tab); } }, using ? S.house.using : owned ? S.house.pick : '⭐ ' + price));
    let body;
    if (tab === 'size') body = h('div', { class: 'grid' }, ...HOUSE_SIZES.map(z => { const using = (hs.size || 's') === z.id, owned = (hs.sizes || ['s']).includes(z.id) || !z.price;
      return h('div', { class: 'cell' + (using ? ' active' : '') }, h('div', { class: 'size-pic' }, h('i', { style: `width:${z.w * 4}px;height:${z.d * 4}px` })), h('div', { class: 'cname' }, (LANG === 'ko' ? z.ko : z.en)), h('small', {}, `${z.w} × ${z.d}`),
        h('button', { class: 'btn tiny ' + (using ? 'gray' : owned ? 'green' : 'gold'), onclick: () => { if (using) return; const go = () => { hs.size = z.id; save(owner); this.toast('✨ ' + S.house.sizeDone); this.close(); if (sc?.kind === 'myhouse' && sc.owner === owner) app.go.house(owner); else this.openHouseStyle('size'); };
          if (owned) go(); else buy(z.price, () => { (hs.sizes ||= ['s']).push(z.id); go(); }); } }, using ? S.house.using : owned ? S.house.pick : '⭐ ' + z.price)); }));
    else if (tab === 'color') body = h('div', { class: 'grid' }, ...HOUSE_COLORS.map(c => card('🏠', c.en, hs.color === c.id, hs.colors.includes(c.id) || !c.price, c.price, () => { hs.color = c.id; }, () => hs.colors.push(c.id), c.roof)));
    else if (tab === 'floor' || tab === 'wall') {
      const key = tab, list = tab === 'floor' ? 'floors' : 'walls', imgOf = id => (A.files('images/house_tiles') || []).find(n => n.split('/').pop().startsWith(id + '.'));
      hs[list] ||= ['wood', 'stripe'];
      body = h('div', { class: 'grid' }, ...HOUSE_SURFACES.map(su => card('🟫', su.en, (hs[key] || (key === 'floor' ? 'wood' : 'stripe')) === su.id, hs[list].includes(su.id) || !su.price, su.price,
        () => { hs[key] = su.id; if (sc?.applySurfaces && sc.owner === owner) sc.applySurfaces(); }, () => hs[list].push(su.id), null, imgOf(su.id))));
    }
    else if (tab === 'effect') body = h('div', { class: 'grid' }, ...HOUSE_EFFECTS.map(e => card(e.emoji, e.en, hs.effect === e.id, hs.effects.includes(e.id) || !e.price, e.price, () => { hs.effect = e.id; }, () => hs.effects.push(e.id))));
    else body = h('div', { class: 'grid' }, ...HOUSE_DESIGNS.map(d => card(d.emoji, d.en, (hs.design || 'default') === d.id, (hs.designs || []).includes(d.id) || !d.price, d.price, () => { hs.design = d.id; }, () => (hs.designs ||= []).push(d.id))));
    this.open('✨ ' + (owner === 'seobin' ? S.zone.seobinHouse : S.zone.seoahHouse) + ` (⭐ ${p.dust})`, h('div', {},
      h('div', { class: 'tabs' },
        h('button', { class: 'tab' + (tab === 'design' ? ' on' : ''), onclick: () => this.openHouseStyle('design') }, '🏡 ' + S.house.exterior),
        h('button', { class: 'tab' + (tab === 'color' ? ' on' : ''), onclick: () => this.openHouseStyle('color') }, '🎨 ' + S.house.color),
        h('button', { class: 'tab' + (tab === 'effect' ? ' on' : ''), onclick: () => this.openHouseStyle('effect') }, '🎆 ' + S.house.effect),
        h('button', { class: 'tab' + (tab === 'floor' ? ' on' : ''), onclick: () => this.openHouseStyle('floor') }, '🟫 ' + S.house.floor),
        h('button', { class: 'tab' + (tab === 'wall' ? ' on' : ''), onclick: () => this.openHouseStyle('wall') }, '🧱 ' + S.house.wall),
        h('button', { class: 'tab' + (tab === 'size' ? ' on' : ''), onclick: () => this.openHouseStyle('size') }, '📐 ' + S.house.size)),
      body, h('p', { class: 'small' }, S.ui.styleHint)), { wide: true, color: 'purple' });
  },

  // ---------- 알 부화 화면 ----------
  openHatchPanel(hatch) {
    document.querySelectorAll('#hatchPanel').forEach(e => e.remove());
    this.hatch = hatch;
    this.hatchPanel = h('div', { id: 'hatchPanel' }); this.root.append(this.hatchPanel);
    this.renderEggs(); this.hatchStatus(null);
  },
  renderEggs() {
    if (!this.hatchPanel) return;
    const eggs = me().eggs;
    const list = h('div', { class: 'eggs' }, ...eggs.map((e, i) => h('button', { class: 'egg' + (this.hatch?.index === i && this.hatch?.egg ? ' on' : ''), style: `--c:${e.kind === 'ninja' ? '#3a2d52' : e.kind === 'celestial' ? '#59c2ff' : VILLAGE_BY_ID[e.el]?.color}`, onclick: () => { this.hatch.setEgg(i).then(() => this.renderEggs()); } },
      eggPic(e.kind === 'element' ? e.el : e.kind, e.kind === 'ninja' ? '🥷' : e.kind === 'celestial' ? '👑' : e.kind === 'rainbow' ? '🌈' : e.kind === 'treasure' ? '💎' : '🥚', 'egg-img'), h('small', {}, ELEMENT_EMOJI[e.el] || ''))));
    const canLeave = !!me().partner;
    rc(this.hatchPanel, h('div', { class: 'hatch-msg' }, eggs.length ? S.hatch.tap : (canLeave ? S.hatch.allDone : S.hatch.noEggs)), list,
      canLeave ? h('button', { class: 'btn ' + (eggs.length ? 'gray small' : 'pink big'), onclick: () => app.go.back() }, backLabel()) : null);
  },
  hatchStatus(n) {
    const m = $('.hatch-msg', this.hatchPanel); if (!m) return;
    m.textContent = n == null ? (me().eggs.length ? '👇 ' + S.hatch.tap : me().partner ? S.hatch.allDone : S.hatch.noEggs) : n > 0 ? t(S.hatch.tapsLeft, { n }) : '';
  },
  hatchResult(result, res) {
    const info = result.pet;
    const msg = res.isNew ? t(S.hatch.newPet, { pet: info.en }) : res.newShiny ? t(S.hatch.shiny, { pet: info.en }) : t(S.hatch.dup, { pet: info.en, n: res.dust });
    this.refreshHud();
    setTimeout(() => {
      document.querySelectorAll('.result.hatch-result').forEach(e => e.remove());
      const g = GRADE_BY_ID[info.grade], p = me(), isPartner = p.partner === info.id, more = p.eggs.length > 0;
      const done = () => { box.remove(); this.hatch?.clear(); this.renderEggs(); this.hatchStatus(null); };
      const box = h('div', { class: 'result hatch-result', style: `--c:${g.border}` },
        h('div', { class: 'rgrade' }, g.en + (result.shiny ? ' ✨' : '')), h('div', { class: 'rname' }, info.en), h('p', {}, msg),
        isPartner && res.isNew ? h('p', { class: 'partner-note' }, t(S.hatch.partnerNow, { pet: info.en })) : null,
        h('div', { class: 'row center-row' },
          res.isNew && !isPartner ? h('button', { class: 'btn', onclick: () => { this.tryAddTeam(info.id); } }, '⭐ ' + S.hatch.toTeam) : null,
          more ? h('button', { class: 'btn pink', onclick: () => { done(); this.hatch?.setEgg(0).then(() => this.renderEggs()); } }, '🥚 ' + S.hatch.next) : null,
          h('button', { class: 'btn' + (more ? ' gray' : ' pink'), onclick: () => { box.remove(); app.go.back(); } }, backLabel())));
      this.root.append(box); // (hatchPanel 안에 넣으면 화면 밖으로 밀려나서 버튼이 안 보였음)
    }, 900);
  },
  closeHatchPanel(owner) { if (owner && this.hatch && this.hatch !== owner) return; this.hatchPanel?.remove(); this.hatchPanel = null; this.hatch = null; document.querySelectorAll('.result.hatch-result').forEach(e => e.remove()); },

  // ---------- 놀이터 ----------
  openPlayPanel(pg) { document.querySelectorAll('#playPanel').forEach(e => e.remove()); this.pg = pg; this.playPanel = h('div', { id: 'playPanel' }); this.root.append(this.playPanel); this.refreshPlay(); },
  refreshPlay() {
    if (!this.playPanel) return;
    const pet = this.pg.selected, p = me();
    rc(this.playPanel,
      pet ? h('div', { class: 'play-sel' }, petThumb(pet.pid, { size: 56 }), h('b', {}, petInfo(pet.pid).en)) : h('div', { class: 'play-sel' }, S.ui.tapPet),
      h('div', { class: 'row' },
        h('button', { class: 'pbtn', disabled: !pet, onclick: () => pet && this.pg.petIt(pet) }, '🤚', h('span', {}, S.play.pet)),
        h('button', { class: 'pbtn', disabled: !pet, onclick: () => pet && this.openSnackPick(pet) }, '🍪', h('span', {}, S.play.snack)),
        h('button', { class: 'pbtn', onclick: () => this.pg.throwBall() }, '⚾', h('span', {}, S.play.ball)),
        h('button', { class: 'pbtn', disabled: !pet, onclick: () => pet && this.pg.trick(pet) }, '🎪', h('span', {}, S.play.trick)),
        h('button', { class: 'pbtn', onclick: () => this.pg.photo() }, '📸', h('span', {}, S.play.photo)),
        h('button', { class: 'pbtn', onclick: () => this.pg.bedtime() }, '🌙', h('span', {}, S.play.bedtime))),
      p.photoReq ? h('div', { class: 'req' }, '📋 ' + t(S.album.request, { req: reqText(p.photoReq) })) : null);
  },
  playSelect(pet) { this.pg.petIt(pet); this.refreshPlay(); },
  openSnackInfo(k) {
    const s = SNACKS[k], p = me(), fans = VILLAGES.filter(v => v.snack === k), ko = LANG === 'ko', d = SNACK_DESC[k] || ['', ''];
    this.open(s.en, h('div', { class: 'center snack-info' }, h('div', { class: 'si-pic' }, snackPic(k)),
      h('p', { class: 'big' }, ko ? d[0] : d[1]),
      fans.length ? h('p', {}, '💗 ' + (ko ? '좋아하는 펫: ' : 'Favorite of: ') + fans.map(v => t(S.vname, { v: v.en }) + (ko ? ' 펫' : ' pets')).join(', ') + (ko ? ' (좋아하는 간식이면 하트 2배!)' : ' (double hearts!)')) : null,
      h('p', { class: 'small' }, (ko ? '🎒 가진 개수: ' : '🎒 You have: ') + (p.snacks[k] || 0) + (ko ? '개 · 놀이터에서 펫에게 줄 수 있어요' : ' · Feed pets at the playground')),
      h('button', { class: 'btn', onclick: () => this.openBag('snacks') }, ko ? '⬅ 가방으로' : '⬅ Back')), { color: 'violet' });
  },
  openSnackPick(pet) {
    const p = me(), fav = favSnack(pet.pid);
    const fishHave = FISH.filter(x => pf().fish[x.id]);
    this.open(S.play.snack, h('div', {}, h('div', { class: 'grid' }, ...Object.entries(SNACKS).map(([k, s]) => h('button', { class: 'cell' + (k === fav ? ' fav' : ''), disabled: !p.snacks[k], onclick: () => { this.close(); this.pg.feed(pet, k); } },
      snackPic(k), h('div', { class: 'cname' }, s.en + ' ×' + (p.snacks[k] || 0))))),
      fishHave.length ? h('h3', {}, '🐟 ' + (LANG === 'ko' ? '잡은 물고기 (친밀도 쑥!)' : 'Fish you caught (big friendship!)')) : null,
      fishHave.length ? h('div', { class: 'grid' }, ...fishHave.map(x => h('button', { class: 'cell', onclick: () => { this.close(); this.pg.feedFish(pet, x); } },
        h('img', { class: 'coll-pic', src: encodeURI(funImg(x.id) || ''), alt: '' }), h('div', { class: 'cname' }, (LANG === 'ko' ? x.ko : x.en) + ' ×' + pf().fish[x.id]), h('small', {}, '💗 ' + (LANG === 'ko' ? '친밀도 +' + fishLove(x) + '점' : '+' + fishLove(x)))))) : null));
  },
  closePlayPanel(owner) { if (owner && this.pg && this.pg !== owner) return; this.playPanel?.remove(); this.playPanel = null; this.pg = null; },
  goodnight() {
    store.flush();
    const o = h('div', { class: 'goodnight' }, h('div', { class: 'moon' }, '🌙'), h('p', {}, S.play.goodnight));
    document.body.append(o); setTimeout(() => { o.remove(); app.go.title(); }, 3500);
  },

  // ---------- 사진 (어디서나 P 또는 카메라 버튼) ----------
  takePhoto() {
    const sc = engine.current; if (!sc) return;
    if (sc.photo) return sc.photo();
    this.hideForPhoto(true);
    setTimeout(() => {
      engine.renderer.render(sc.scene, sc.camera);
      const img = new Image(); img.onload = () => {
        const c = document.createElement('canvas'); const w = 640; c.width = w; c.height = Math.round(img.height * w / img.width);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const p = me(); p.album.push({ img: c.toDataURL('image/jpeg', 0.72), t: Date.now() });
        if (p.album.length > RULES.photoAlbumMax) p.album.shift();
        save(); sfx.coin(); this.hideForPhoto(false); this.flash(); this.toast('📸 ' + S.album.saved);
      };
      img.src = engine.snapshot();
    }, 120);
  },
  openAlbum() {
    const p = me();
    const body = h('div', {},
      p.photoReq ? h('div', { class: 'req' }, '📋 ' + t(S.album.request, { req: reqText(p.photoReq) })) : null,
      p.album.length ? h('div', { class: 'photos' }, ...p.album.slice().reverse().map(ph => h('button', { class: 'photo', onclick: () => this.open('📸', h('img', { class: 'photo-big', src: ph.img })) }, h('img', { src: ph.img }), ph.stamp ? h('span', { class: 'stamp' }, '✅') : null)))
        : h('p', { class: 'center' }, S.album.empty));
    this.open('📸 ' + S.album.title, body, { wide: true, color: 'red' });
  },

  // ---------- 펫 교환 (남매 / 트레이너) ----------
  openTrade(opts = {}) {
    const tab = opts.tab || (sibling() ? 'sibling' : 'trainer');
    const tabs = h('div', { class: 'tabs' },
      sibling() ? h('button', { class: 'tab' + (tab === 'sibling' ? ' on' : ''), onclick: () => this.openTrade({ tab: 'sibling' }) }, S.trade.tabSibling) : null,
      h('button', { class: 'tab' + (tab === 'trainer' ? ' on' : ''), onclick: () => this.openTrade({ tab: 'trainer' }) }, S.trade.tabTrainer));
    const body = h('div', { class: 'trade' });
    if (tab === 'sibling') this.renderSiblingTrade(body); else this.renderTrainerTrade(body, opts);
    this.open('🔄 ' + S.trade.title, h('div', {}, tabs, body), { wide: true, color: 'teal' });
  },
  renderSiblingTrade(body) {
    const a = state.profile, b = sibling();
    const st = { give: null, get: null, okA: false, okB: false };
    const side = (who, key, okKey) => h('div', { class: 'tside' },
      h('h3', {}, pname(who)), st[key] ? h('div', { class: 'offer filled' }, petThumb(st[key], { size: 96, profileId: who }), h('b', {}, PET[st[key]]?.en || petInfo(st[key]).en), gradeTag(st[key])) : h('div', { class: 'offer' }, S.trade.pick),
      h('div', { class: 'row wrap pick' }, ...ownedIds(who).filter(x => tradable(x, who)).map(x => h('button', { class: 'mini' + (st[key] === x ? ' on' : '') + (owns(x, who === a ? b : a) ? ' have' : ''), onclick: () => { st[key] = x; st.okA = st.okB = false; render(); } }, petThumb(x, { size: 46, profileId: who })))),
      h('button', { class: 'btn' + (st[okKey] ? ' pink' : ''), disabled: !st.give || !st.get, onclick: () => { st[okKey] = !st[okKey]; render(); } }, (st[okKey] ? '✅ ' : '') + pname(who) + ' ' + S.trade.confirm));
    const render = () => {
      const gi = id => GRADES.findIndex(g => g.id === petInfo(id)?.grade);
      rc(body, h('p', { class: 'center' }, S.trade.waitBoth), h('div', { class: 'trade-row' }, side(a, 'give', 'okA'), h('div', { class: 'arrow' }, '⇄'), side(b, 'get', 'okB')),
        st.give && st.get && Math.abs(gi(st.give) - gi(st.get)) >= 2 ? h('p', { class: 'warn center' }, '⚠️ ' + S.trade.warn) : null);
      if (st.okA && st.okB) {
        const g1 = st.give, g2 = st.get; doTrade(a, g1, b, g2); sfx.sparkle(); this.close();
        this.tradeCelebrate(g1, g2, pname(b)); app.go.refreshActors(); this.refreshHud();
      }
    };
    render();
  },
  renderTrainerTrade(body, opts) {
    const met = metTrainers();
    if (!met.length) { rc(body, h('p', { class: 'big center' }, '🚶 ' + S.trade.noTrainers)); return; }
    const st = { tr: met.some(m => m.i === opts.trainer) ? opts.trainer : met[0].i, give: null, get: null };
    const render = () => {
      const tr = trainerWithSwaps(st.tr);
      const mine = ownedIds().filter(x => tradable(x) && petInfo(x).grade !== 'celestial'); st.noPets = !mine.length;
      rc(body,
        h('div', { class: 'tabs small-tabs' }, ...met.map(m => h('button', { class: 'tab' + (m.i === st.tr ? ' on' : ''), onclick: () => { st.tr = m.i; st.get = null; render(); } }, '🧒 ' + m.name))),
        h('div', { class: 'trade-bar' }, h('span', {}, '🤝 ' + t(S.trade.wants, { name: tr.name, el: VILLAGE_BY_ID[tr.favEl].en })),
          h('button', { class: 'btn teal', onclick: () => this.sendTrainerTrade(tr, st, render, opts.npc) }, S.trade.send)),
        h('div', { class: 'trade-row' },
          h('div', { class: 'offer' + (st.give ? ' filled' : '') }, h('small', {}, S.trade.yours), st.give ? [petThumb(st.give, { size: 80 }), h('b', {}, petInfo(st.give).en), gradeTag(st.give)] : S.trade.pick),
          h('div', { class: 'arrow' }, '⇄'),
          h('div', { class: 'offer' + (st.get ? ' filled' : '') }, h('small', {}, tr.name), st.get ? [petThumb(st.get, { size: 80, silhouette: false }), h('b', {}, PET[st.get].en), gradeTag(st.get)] : S.trade.pick)),
        h('h3', {}, S.trade.yourPets), st.noPets ? h('p', { class: 'center warn' }, '🥚 ' + S.trade.noMine) : null, h('div', { class: 'row wrap pick' }, ...mine.map(x => h('button', { class: 'mini' + (st.give === x ? ' on' : ''), onclick: () => { st.give = x; render(); } }, petThumb(x, { size: 50 })))),
        h('h3', {}, t(S.trade.theirPets, { name: tr.name })), h('div', { class: 'row wrap pick' }, ...tr.petIds.map(x => h('button', { class: 'mini' + (st.get === x ? ' on' : '') + (owns(x) ? ' have' : ''), onclick: () => { st.get = x; render(); } }, petThumb(x, { size: 50 })))));
    };
    render();
  },
  sendTrainerTrade(tr, st, render, npc) {
    if (st.noPets) { // 바꿔 줄 펫이 없으면 트레이너가 웃으며 거절
      sfx.error(); document.querySelector('.refused')?.remove();
      const n = h('div', { class: 'refused' }, h('div', { class: 'rf-t' }, 'ⓘ ' + S.trade.refusedTitle), h('div', {}, t(S.trade.noPetsSay, { name: tr.name })));
      document.body.append(n); setTimeout(() => n.remove(), 3500);
      if (npc) npc.say(S.trade.noPetsNpc, 3);
      return;
    }
    if (!st.give || !st.get) { this.toast(S.trade.pickBoth); return; }
    let timer = 0;
    const wait = h('div', { class: 'wait-box' }, h('div', { class: 'wait-card' }, h('div', { class: 'wt' }, '📨 ' + S.trade.send), h('div', {}, t(S.trade.waiting, { name: tr.name })), h('div', { class: 'spin' }, '⏳'),
      h('button', { class: 'btn gray', onclick: () => { clearTimeout(timer); wait.remove(); this.toast('↩️ ' + S.trade.cancelled); } }, '✖ ' + S.trade.cancel)));
    this.overlay.append(wait);
    timer = setTimeout(() => {
      wait.remove();
      let chance = acceptChance(st.give, st.get);
      if (petInfo(st.give).el === tr.favEl) chance = Math.min(0.85, chance + 0.15); // 좋아하는 속성이면 더 잘 받아줌
      if (Math.random() < chance) {
        const gave = st.give, got = st.get;
        doTrade(state.profile, gave, null, got);
        const idx = tr.petIds.indexOf(got); if (idx >= 0) tr.petIds[idx] = gave;
        const pm = me(); pm.met ??= { day: null, ids: [] }; (pm.met.done ??= []).push(tr.i); save(); // 오늘 교환을 마친 트레이너는 목록에서 빼기
        sfx.sparkle(); this.tradeCelebrate(gave, got, tr.name);
        if (npc) { npc.say(t(S.npc.thanks, { pet: petInfo(gave).en }), 3); app.go.npcGotPet(npc, gave); }
        st.give = null; st.get = null; this.refreshHud();
        if (metTrainers().length) { st.tr = metTrainers()[0].i; render(); } else this.openTrade({ tab: 'trainer' });
      } else {
        sfx.error();
        document.querySelector('.refused')?.remove();
        const n = h('div', { class: 'refused' }, h('div', { class: 'rf-t' }, 'ⓘ ' + S.trade.refusedTitle), h('div', {}, t(S.trade.refused, { name: tr.name })));
        document.body.append(n); setTimeout(() => n.remove(), 3500);
      }
    }, 1300);
  },

  // 교환 성공 축하 창
  tradeCelebrate(gave, got, name) {
    document.querySelector('.trade-win')?.remove();
    const box = h('div', { class: 'trade-win' }, h('div', { class: 'tw-card' },
      h('div', { class: 'tw-title' }, '🎉 ' + S.trade.success),
      h('div', { class: 'tw-row' }, h('div', {}, petThumb(gave, { size: 90 }), h('small', {}, petInfo(gave).en + ' → ' + name)), h('div', { class: 'tw-arrow' }, '⇄'), h('div', {}, petThumb(got, { size: 110 }), h('b', {}, petInfo(got).en))),
      h('p', {}, t(S.trade.done, { pet: petInfo(got).en })),
      h('button', { class: 'btn pink', onclick: () => box.remove() }, S.common.ok)));
    document.body.append(box);
  },
  // ---------- 설정 & 아빠 메뉴 ----------
  openSettings() {
    const f = F();
    const music = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: f.settings.music });
    const sfxv = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: f.settings.sfx });
    music.addEventListener('input', () => { setMusicVolume(+music.value); save('family'); });
    sfxv.addEventListener('input', () => { f.settings.sfx = +sfxv.value; save('family'); });
    this.open('⚙️ ' + S.settings.title, h('div', { class: 'list' },
      h('div', { class: 'srow' }, h('div', {}, h('b', {}, '👤 ' + S.settings.profile), h('div', { class: 'small' }, S.settings.profileSub)), h('button', { class: 'btn small', onclick: () => { this.close(); app.go.title(true); } }, S.settings.open)),
      h('div', { class: 'srow' }, h('b', {}, S.ui.music), music, h('b', {}, S.ui.sound), sfxv),
      h('div', { class: 'srow' }, h('div', {}, this.gfxRow(), h('div', { class: 'small' }, '이 기기에만 적용돼요. 버벅이면 가볍게 → 아주 가볍게로 바꿔 보세요 (바꾸면 처음 화면으로 돌아가요)'),
        h('label', { class: 'small fps-tog' }, h('input', { type: 'checkbox', checked: SHOW_FPS ? '' : null, onchange: e => { setShowFps(e.target.checked); this.toast('다시 열면 ' + (e.target.checked ? '보여요' : '사라져요')); setTimeout(() => location.reload(), 600); } }), ' 화면 속도(FPS) 숫자 보기 — 30 이상이면 부드러워요'))),
      h('div', { class: 'srow lock' }, h('div', {}, h('b', {}, '🔒 ' + S.settings.lockTitle)), h('button', { class: 'btn small orange', onclick: () => this.pinPad(() => this.parentPanel('give')) }, S.settings.open)),
      (() => { let log = []; try { log = JSON.parse(localStorage.getItem('seoabeen.errlog') || '[]'); } catch {} // 오류 기록 (아빠 확인용)
        return log.length ? h('details', { class: 'srow errlog' }, h('summary', {}, `🛠 ${LANG === 'ko' ? '오류 기록' : 'Error log'} (${log.length}) · ${document.getElementById('build-tag')?.textContent || ''}`),
          h('pre', {}, log.slice().reverse().map(x => `${x.t}  ${x.msg}\n   ${x.where}`).join('\n')),
          h('button', { class: 'btn small gray', onclick: () => { localStorage.removeItem('seoabeen.errlog'); this.openSettings(); } }, LANG === 'ko' ? '지우기' : 'Clear')) : null; })()), { color: 'slate' });
  },
  pinPad(ok) {
    let code = '';
    const bg = A.firstImage('images/numpad');
    const dots = h('div', { class: 'dots' });
    const draw = () => rc(dots, ...[0, 1, 2, 3].map(i => h('span', { class: i < code.length ? 'on' : '' })));
    const press = k => {
      if (k === '⌫') code = code.slice(0, -1); else if (code.length < 4) code += k;
      draw();
      if (code.length === 4) {
        if (code === F().pin) { this.close(true); ok(); } else { sfx.error(); dots.classList.add('shake'); setTimeout(() => { code = ''; draw(); dots.classList.remove('shake'); }, 500); }
      }
    };
    draw();
    this.open('🔒 ' + S.parent.enterPin, h('div', { class: 'pinpad' + (bg ? ' has-bg' : ''), style: bg ? `background-image:url("${encodeURI(bg)}")` : '' }, dots,
      h('div', { class: 'keys' }, ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map(k => h('button', { class: 'key', onclick: () => press(k) }, k)))), { color: 'slate' });
  },
  openParent() { this.pinPad(() => this.parentPanel('give')); },
  parentPanel(tab) {
    const f = F();
    const tabs = h('div', { class: 'tabs' }, ...[['give', S.parent.give], ['dream', S.parent.dream + (f.dream.pending.length ? ` (${f.dream.pending.length})` : '')], ['layout', S.pp.layout], ['settings', S.parent.settings]]
      .map(([id, l]) => h('button', { class: 'tab' + (tab === id ? ' on' : ''), onclick: () => this.parentPanel(id) }, l)));
    let body;
    if (tab === 'give') {
      const who = h('select', {}, ...PROFILES.map(x => h('option', { value: x.id, selected: x.id === state.profile ? '' : null }, x.en)));
      const target = () => who.value;
      body = h('div', {}, h('div', { class: 'row' }, S.pp.to + ' ', who),
        h('h3', {}, '🥚 ' + S.parent.eggs), h('div', { class: 'row wrap' },
          ...VILLAGES.map(v => h('button', { class: 'tag', onclick: () => { giveEgg({ el: v.id }, target()); this.toast(S.parent.given + ' ' + ELEMENT_EMOJI[v.id]); this.refreshHud(); } }, ELEMENT_EMOJI[v.id] + ' +1')),
          h('button', { class: 'tag', onclick: () => { giveEgg({}, target()); this.toast(S.parent.given); this.refreshHud(); } }, '🎲 +1'),
          h('button', { class: 'tag', onclick: () => { giveEgg({ el: rand(VILLAGES).id, kind: 'ninja' }, target()); this.toast(S.parent.given + ' 🥷'); this.refreshHud(); } }, '🥷 +1'),
          h('button', { class: 'tag', onclick: () => { giveEgg({ el: rand(VILLAGES).id, kind: 'celestial' }, target()); this.toast(S.parent.given + ' 👑'); this.refreshHud(); } }, '👑 +1')),
        h('h3', {}, '⭐ ' + S.parent.stardust), h('div', { class: 'row wrap' }, ...[50, 100, 500, 1000].map(n => h('button', { class: 'tag', onclick: () => { P(target()).dust += n; save(target()); this.toast('+' + n); this.refreshHud(); } }, '+' + n))),
        // 탈것 주기/빼기 (아빠 모드): 누를 때마다 줬다 뺐다
        h('h3', {}, '🦄 ' + (LANG === 'ko' ? '탈것 주기' : 'Give rides')), (() => {
          const row = h('div', { class: 'row wrap' });
          const draw = () => { const pr = P(target()); pr.rides ||= []; rc(row, ...RIDES.map(r => { const has = pr.rides.includes(r.id);
            return h('button', { class: 'tag' + (has ? ' on' : ''), onclick: () => {
              if (has) { pr.rides = pr.rides.filter(x => x !== r.id); if (pr.riding === r.id) pr.riding = null; } else pr.rides.push(r.id);
              save(target()); this.toast((has ? '➖ ' : '🦄 ') + rideName(r)); this.refreshHud(); draw();
              const sc = engine.current; sc?.kids?.filter(k => k.profileId === target()).forEach(k => applyRide(k));
            } }, (has ? '✅ ' : '➕ ') + rideName(r)); }),
            h('button', { class: 'tag', onclick: () => { pr.rides = RIDES.map(r => r.id); save(target()); this.toast('🦄 ' + (LANG === 'ko' ? '탈것 모두 주기' : 'All rides')); draw(); } }, LANG === 'ko' ? '🎁 모두 주기' : '🎁 Give all')); };
          who.addEventListener('change', draw); draw(); return row; })(),
        h('h3', {}, '🎄 크리스마스 편지'), (() => {
          const row = h('div', { class: 'row wrap' });
          const draw = () => { const on = !!F().xmasOn; rc(row,
            h('button', { class: 'tag' + (on ? ' on' : ''), onclick: () => import('./xmas.js?v=12250825').then(x => { x.setXmas(true); this.toast('🎄 편지 켜짐: 게임을 시작하면 서아·서빈이에게 한 번씩 나와요'); draw(); }) }, (on ? '✅ ' : '') + '편지 켜기'),
            h('button', { class: 'tag' + (on ? '' : ' on'), onclick: () => import('./xmas.js?v=12250825').then(x => { x.setXmas(false); this.toast('편지 꺼짐'); draw(); }) }, (on ? '' : '✅ ') + '편지 끄기'),
            h('button', { class: 'tag', onclick: () => import('./xmas.js?v=12250825').then(x => x.showXmasLetter()) }, '👀 미리보기')); };
          draw(); return row; })(),
        h('div', { class: 'test-box' }, h('h3', {}, '🧪 ' + S.pp.testCoop), h('p', { class: 'small' }, S.pp.testCoopInfo),
          h('div', { class: 'row wrap' },
            h('button', { class: 'btn pink', onclick: () => { // 지금 있는 마을(없으면 풀마을)에 큰 알을 바로 떨어뜨림
              const vid = engine.current?.vid && engine.current.constructor.name === 'Village' ? engine.current.vid : 'grass';
              f.coopN = 5; f.bigEgg = { village: vid, seed: Math.random() }; f.lastBigEggDay = null; save('family'); this.close(true);
              if (!state.together) this.toast('👧👦 ' + S.pp.testNeedTwo, 6000);
              app.go.village(vid);
            } }, '🥚 ' + S.pp.testBigEgg),
            h('button', { class: 'btn', onclick: () => { this.close(true); this.openDream(); } }, '💙 ' + S.pp.testDream))),
        this.dadBoxEditor(),
        h('h3', {}, '🌟 ' + S.parent.stars + ` (${f.coopN}/5)`), h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: () => { addCoopStar(); this.toast('🌟 ' + F().coopN + '/5'); this.refreshHud(); this.parentPanel('give'); } }, '🌟 +1'),
          f.coopN >= 5 && !f.bigEgg ? h('button', { class: 'btn pink', onclick: () => { f.bigEgg = { village: rand(VILLAGES).id, seed: Math.random() }; f.lastBigEggDay = null; save('family'); this.toast('🥚! ' + VILLAGE_BY_ID[f.bigEgg.village].en); this.refreshHud(); } }, S.pp.dropBig) : null));
    } else if (tab === 'dream') {
      body = h('div', {}, f.dream.pending.length ? null : h('p', {}, S.parent.noDream), ...f.dream.pending.map(d => {
        const file = h('input', { type: 'file', accept: 'image/*' });
        const preview = h('img', { class: 'dream-prev' });
        file.addEventListener('change', () => { const fl = file.files[0]; if (!fl) return; resizeImage(fl, 512).then(url => { d.img = url; preview.src = url; }); });
        return h('div', { class: 'dream-item' },
          h('h3', {}, '💙 ' + d.name), h('p', {}, d.features.map((x, i) => ['①', '②', '③'][i] + ' ' + x).join('   ')),
          h('textarea', { rows: 4, readonly: '' }, d.prompt),
          h('div', { class: 'row wrap' }, h('button', { class: 'btn small', onclick: () => { navigator.clipboard?.writeText(d.prompt); this.toast('📋'); } }, S.parent.copyPrompt), S.parent.uploadImage + ': ', file),
          preview,
          h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => {
            if (!d.img) { this.toast(S.parent.uploadImage); return; }
            f.dream.pets.push({ id: d.id, name: d.name, features: d.features, img: d.img, el: d.el });
            f.dream.pending = f.dream.pending.filter(x => x !== d); save('family'); sfx.hatch('celestial'); this.toast('💙 ' + d.name + '!'); this.parentPanel('dream');
          } }, '✅ ' + S.parent.approve)));
      }));
    } else if (tab === 'layout') {
      body = h('div', {}, h('p', { class: 'small' }, S.pp.layoutInfo),
        h('div', { class: 'grid ed-pick' }, ...VILLAGES.map(v => h('button', { class: 'cell', onclick: () => openLayoutEditor(v.id, this) },
          h('div', { class: 'ed-thumb', style: `background-image:url("${villageMapImage(v.id)}")` }),
          h('div', { class: 'cname' }, ELEMENT_EMOJI[v.id] + ' ' + t(S.vname, { v: v.en }) + (f.layouts?.[v.id] ? ' ✏️' : ''))))));
    } else {
      const pin = h('input', { type: 'text', maxlength: 4, inputmode: 'numeric', value: f.pin });
      const setL = l => { f.settings.lang = l; save('family'); applyLang(l); this.toast('🌐 ' + S.pp.langChanged); this.close(true); app.go.reloadScene(); };
      body = h('div', {},
        h('h3', {}, S.pp.language), h('div', { class: 'row' },
          h('button', { class: 'tag' + (LANG === 'en' ? ' on' : ''), onclick: () => setL('en') }, 'English'),
          h('button', { class: 'tag' + (LANG === 'ko' ? ' on' : ''), onclick: () => setL('ko') }, '한국어')),
        h('div', { class: 'reset-all' }, h('button', { class: 'btn danger', onclick: () => this.confirm(S.pp.resetAllQ, () => { store.resetAll(); this.close(true); this.toast('🔄 ' + S.pp.resetAllDone, 3000); app.go.title(true); }) }, '🔄 ' + S.pp.resetAll), h('p', { class: 'small' }, S.pp.resetAllInfo)),
        h('div', { class: 'row' }, S.parent.changePin + ': ', pin, h('button', { class: 'btn small', onclick: () => { if (/^\d{4}$/.test(pin.value)) { f.pin = pin.value; save('family'); this.toast(S.parent.saved); } } }, S.common.ok)),
        h('h3', {}, S.pp.facing),
        h('div', { class: 'row wrap' },
          h('button', { class: 'tag', onclick: () => { f.settings.petYaw = ((f.settings.petYaw || 0) + 90) % 360; save('family'); this.toast('Pets ' + f.settings.petYaw + '°'); app.go.refreshActors(); this.parentPanel('settings'); } }, t(S.pp.petTurn, { n: f.settings.petYaw || 0 })),
          h('button', { class: 'tag', onclick: () => { f.settings.charYaw = ((f.settings.charYaw || 0) + 90) % 360; save('family'); this.toast('Characters ' + f.settings.charYaw + '°'); app.go.refreshActors(); this.parentPanel('settings'); } }, t(S.pp.charTurn, { n: f.settings.charYaw || 0 }))),
        h('h3', {}, '🧒 ' + S.pp.resetChar), h('div', { class: 'row wrap' }, ...PROFILES.filter(x => x.id !== 'guest').map(x => h('button', { class: 'tag', onclick: () => { P(x.id).avatar = null; save(x.id); this.close(true); this.toast(t(S.pp.resetCharDone, { name: x.en }), 3500); } }, x.en))),
        h('h3', {}, S.pp.files),
        h('p', { class: 'small' }, t(S.pp.filesInfo, { a: Object.keys(A.manifest.pets).length, b: Object.keys(A.manifest.pets2d).length, c: store.db ? S.pp.cloud : store.server ? S.pp.on : S.pp.off })),
        h('h3', {}, '🗑️ ' + S.parent.resetProfile), h('div', { class: 'row wrap' }, ...PROFILES.map(x => h('button', { class: 'tag', onclick: () => this.confirm(t(S.parent.confirmReset, { name: x.en }), () => { store.reset(x.id); this.toast('OK'); this.refreshHud(); }) }, x.en))));
    }
    this.open('🔑 ' + S.parent.title, h('div', {}, tabs, body), { wide: true, color: 'slate' });
  },

  // ---------- 상상 펫 만들기 (협동 큰 알) ----------
  openDream() {
    const f = F();
    const firstB = f.dreamFirstB = !f.dreamFirstB; save('family');
    const names = [pname('seoah'), pname('seobin')];
    const order = firstB ? [names[1], names[0], S.coop.together] : [names[0], names[1], S.coop.together];
    const feats = [];
    const step = () => {
      const i = feats.length;
      if (i < 3) {
        const inp = h('input', { type: 'text', class: 'big-input', placeholder: S.ui.dreamEx });
        this.open('💙 ' + S.coop.dreamEgg, h('div', { class: 'center' }, h('h3', {}, order[i] === S.coop.together ? '👧👦 ' + S.coop.together : t(S.coop.yourTurn, { name: order[i] })),
          h('p', { class: 'big' }, S.coop.feature), inp, speechButton(inp),
          h('button', { class: 'btn big', onclick: () => { if (inp.value.trim()) { feats.push(inp.value.trim()); step(); } } }, S.common.next)), { color: 'blue' });
        setTimeout(() => inp.focus(), 100);
      } else {
        const inp = h('input', { type: 'text', class: 'big-input', placeholder: S.ui.dreamName });
        this.open('💙 ' + S.coop.nameIt, h('div', { class: 'center' }, h('p', { class: 'big' }, feats.join(' · ')), inp, speechButton(inp),
          h('button', { class: 'btn big', onclick: () => {
            const name = inp.value.trim() || S.ui.dreamDefault; const id = 1001 + f.dream.pets.length + f.dream.pending.length;
            const style = "High-quality 3D rendered original creature character for a children's collecting game, cute, soft rounded shapes, big glossy eyes, glowing soft blue celestial aura, full body, three-quarter front view, clean light pastel background, square 1:1, single character only, no text.";
            f.dream.pending.push({ id, name, features: feats, day: today(), el: rand(VILLAGES).id, prompt: `${style} The creature: ${feats.join(', ')}. Its name is ${name}.` });
            f.dreamReady = false; save('family'); this.close(); this.refreshHud();
            this.open('🌙', h('div', { class: 'center' }, h('div', { class: 'big-emoji' }, '🥚💤'), h('p', { class: 'big' }, S.coop.sleepWait)));
          } }, '💙 OK')), { color: 'blue' });
      }
    };
    step();
  },
};

const SHAPE_EMOJI = { cone: '🥳', beanie: '🧢', flower: '🌼', crown: '👑', tophat: '🎩', glasses: '👓', hearts: '😍', blush: '☺️', scarf: '🧣', bowtie: '🎀', bell: '🔔' };
function reqText(r) { return t(S.mis.req, { n: r.n, v: VILLAGE_BY_ID[r.el].en }); }

function speechButton(inp) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  return h('button', { class: 'btn mic', onclick: () => {
    const r = new SR(); r.lang = 'en-US'; r.interimResults = false;
    r.onresult = e => { inp.value = e.results[0][0].transcript; }; r.start();
  } }, S.coop.speak);
}

function resizeImage(file, max) {
  return new Promise(res => {
    const img = new Image(); img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas');
      c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.85));
    }; img.src = URL.createObjectURL(file);
  });
}
Object.assign(ui, funUI, raceUI); // 놀이 모음 화면들, 펫 달리기
