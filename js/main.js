// 게임 시작점: 장면 이동(타이틀 → 지도 → 마을/놀이터/부화/내 집)
import * as THREE from 'three';
import { engine } from './engine.js?v=12250825';
import { input } from './input.js?v=12250825';
import { store, P, F } from './save.js?v=12250825';
import { ui } from './ui.js?v=12250825';
import { app } from './app.js?v=12250825';
import { S, t } from './strings.js?v=12250825';
import { state, dailyLogin, maybeDropBigEgg, petInfo, me } from './game.js?v=12250825';
import { Village } from './village.js?v=12250825';
import { Plaza } from './plaza.js?v=12250825';
import { Interior } from './interior.js?v=12250825';
import { Playground } from './playground.js?v=12250825';
import { Hatchery } from './hatch.js?v=12250825';
import { Pet } from './actors.js?v=12250825';
import { applyRide } from './rides.js?v=12250825';
import { playBgm, sfx } from './audio.js?v=12250825';
import { PROFILES, VILLAGE_BY_ID, VILLAGES } from './config.js?v=12250825';
import { initPack } from './pack.js?v=12250825';
import { net } from './net.js?v=12250825';
import * as A from './assets.js?v=12250825';
import { applyLang } from './i18n.js?v=12250825';
import { Mine } from './mine.js?v=12250825';
import { RaceTrack } from './racetrack.js?v=12250825';
import { maybeXmasLetter } from './xmas.js?v=12250825';

function blank() { const s = engine.makeScene({ bgTransparent: true, fog: false }); return { ...s, update() {} }; }

const loading = {
  el: null,
  show() { this.el ??= Object.assign(document.createElement('div'), { id: 'loading', innerHTML: '<div class="spin">🥚</div><p></p>' }); this.el.querySelector('p').textContent = S.common.loading; document.body.append(this.el); },
  hide() { this.el?.remove(); },
};
let busy = false;
async function goScene(make, { keepVillage = false } = {}) {
  if (busy) return; busy = true;
  ui.close(true); ui.hideScreen(); input.clear(); loading.show();
  document.querySelectorAll('.race-say3d').forEach(e => e.remove()); // 놀이 중 안내 글씨 정리
  engine.paused = true;
  try {
    A.beginScene();
    const sc = make();
    // 3D 파일 하나가 멈춰도 게임 전체가 멈추지 않도록 25초 제한
    await Promise.race([sc.build(), new Promise((_, no) => setTimeout(() => no(new Error('loading took too long')), 90000))]);
    // 처음 그릴 때 멈칫하지 않게: 로딩 화면이 떠 있는 동안 그림 준비(셰이더)를 미리 해 둠 (최대 2.5초)
    try { if (sc.scene && sc.camera && engine.renderer?.compileAsync) await Promise.race([engine.renderer.compileAsync(sc.scene, sc.camera), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
    const old = engine.current;
    engine.set(sc, !(keepVillage && old === app.village));
    if (!keepVillage) {
      if (app.village && app.village !== old && app.village !== sc) app.village.dispose(); // 집 안에 있다가 다른 곳으로 갈 때
      app.village = sc instanceof Village ? sc : null;
    }
    ui.setMode(modeFor(sc));
    A.trimCache(); // 아이패드 메모리 보호
  } catch (e) { console.error(e); ui.toast('⚠️ ' + e.message, 5000); }
  engine.paused = false;
  loading.hide(); busy = false; ui.refreshHud();
}

function modeFor(sc) {
  if (sc instanceof Village || sc instanceof Plaza || sc instanceof Mine) return 'world';
  if (sc instanceof Interior) return sc.kind === 'myhouse' ? 'house' : 'room';
  if (sc instanceof Hatchery) return 'hatch';
  if (sc instanceof Playground || sc instanceof RaceTrack) return 'play';
  return 'none';
}
// 놀이터·부화 화면에 들어가기 전 위치를 기억 → '돌아가기' 버튼
function rememberReturn() {
  const sc = engine.current, from = app.cameFrom || {};
  if (sc instanceof Village) app.returnTo = { village: sc.vid, spot: from.spot };
  else if (sc instanceof Interior) app.returnTo = sc.kind === 'myhouse' ? { house: sc.owner } : sc.kind === 'hideout' ? { spot: 'treehouse' } : { village: sc.vid };
  else if (sc instanceof Plaza) app.returnTo = { spot: from.plazaSpot };
  else if (!(sc instanceof Hatchery || sc instanceof Playground || sc instanceof RaceTrack)) app.returnTo = null;
  app.cameFrom = null;
}
app.backLabel = () => {
  const r = app.returnTo || {};
  if (r.village) return '◀ ' + t(S.vname, { v: VILLAGE_BY_ID[r.village].en });
  if (r.house) return '◀ ' + (r.house === 'seobin' ? S.zone.seobinHouse : S.zone.seoahHouse);
  return S.backToPlaza;
};
function leaveVillage() { if (app.village && app.village !== engine.current) app.village.dispose(); app.village = null; }

app.ui = ui;
window.__app = app; // 문제 확인용
app.go = {
  title(toProfiles = false) {
    leaveVillage();
    engine.set(blank()); ui.setMode('none');
    if (toProfiles) ui.showProfiles(); else ui.showTitle();
    playBgm('title');
  },
  start(profileId, together) {
    // 처음이면 아이가 직접 캐릭터(남1~4, 여1~4)를 고름. 손님은 남은 아이 중 자동
    const need = (together ? ['seoah', 'seobin'] : [profileId]).filter(id => !P(id).avatar);
    if (need.length) {
      const id = need[0];
      if (id === 'guest') { P(id).avatar = A.KID_CHOICES.find(k => !A.takenKids().includes(k)); store.touch(id); }
      else return ui.pickAvatar(id, () => app.go.start(profileId, together));
    }
    state.profile = profileId; state.together = together; state.p2 = profileId === 'seoah' ? 'seobin' : 'seoah';
    input.together = together;
    const ids = together ? ['seoah', 'seobin'] : [profileId];
    let msgs = [];
    for (const id of ids) {
      const r = dailyLogin(id);
      const name = PROFILES.find(x => x.id === id).en;
      msgs.push(t(S.welcomeBack, { name }));
      if (r.eggs) msgs.push('🎁 ' + t(S.loginGift, { n: r.eggs }));
      if (r.longAway && P(id).partner) { msgs.push('💗 ' + t(S.missedYou, { pet: petInfo(P(id).partner).en })); ui.longAway = true; }
    }
    for (const id of ids) { // 처음 시작 선물 알 1개 (10개 마을 중 랜덤)
      const p0 = P(id);
      if (!p0.starter && !p0.partner) { p0.starter = 1; p0.eggs.push({ el: VILLAGES[Math.floor(Math.random() * VILLAGES.length)].id, kind: 'element', starter: true }); store.touch(id); }
    }
    ui.showHud(true);
    msgs.forEach((m, i) => setTimeout(() => ui.toast(m, 2800), i * 900));
    sfx.sparkle();
    // 처음이라 펫이 없으면 바로 알 까기부터
    ui.hideScreen();
    if (!P(profileId).partner) app.go.hatch(); else app.go.plaza();
    maybeXmasLetter(ids); // 12/24~25 아빠 편지 (아이마다 한 번)
  },
  plaza() { return goScene(() => new Plaza()); },
  house(owner) { return goScene(() => new Interior({ kind: 'myhouse', owner })); },
  hideout() { return goScene(() => new Interior({ kind: 'hideout', owner: state.profile === 'guest' ? 'seoah' : state.profile })); },
  mine() { return goScene(() => new Mine()); },
  map() { ui.openMap(); },
  village(vid, spot) {
    const big = maybeDropBigEgg();
    if (big) setTimeout(() => ui.toast('🥚 ' + t(S.coop.bigEggFell, { v: big.village }), 3500), 600);
    app.cameFrom = { village: vid, spot };
    return goScene(() => new Village(vid));
  },
  interior(village, i) { return goScene(() => new Interior({ kind: 'building', village, houseIdx: i }), { keepVillage: true }); },
  backToVillage(village, i) {
    ui.close(true); input.clear();
    engine.set(village, true);
    const door = village.houses[i]?.door;
    if (door) village.kids.forEach((k, j) => { k.pos.copy(door).add(new THREE.Vector3(j * 1.2, 0, door.z < 0 ? 1.2 : -1.2)); if (k.partner) k.partner.pos.copy(k.pos).add(new THREE.Vector3(0.8, 0, 0.8)); });
    playBgm(village.vid); ui.setMode('world');
  },
  // 마을(또는 마을 건물 안)에서 놀이터·부화로 갈 때는 마을을 지우지 않고 그대로 두었다가, 돌아오면 있던 자리에 그대로
  playground() { rememberReturn(); return goScene(() => new Playground(), { keepVillage: !!app.village && !!app.returnTo?.village }); },
  race(runners) { if (!(engine.current instanceof RaceTrack)) rememberReturn(); return goScene(() => new RaceTrack(runners), { keepVillage: !!app.village && !!app.returnTo?.village }); },
  hatch() { rememberReturn(); return goScene(() => new Hatchery(), { keepVillage: !!app.village && !!app.returnTo?.village }); },
  back() { // 놀이터·부화 화면에서 원래 있던 곳으로
    const r = app.returnTo || {}; app.returnTo = null;
    if (r.village && app.village?.vid === r.village && app.village.ready) { // 남겨 둔 마을로 그대로 돌아감
      const v = app.village; ui.close(true); ui.hideScreen?.(); input.clear();
      engine.set(v, true); playBgm(v.vid); ui.setMode('world'); ui.refreshHud(); app.go.refreshActors();
      return;
    }
    if (r.village) return app.go.village(r.village, r.spot);
    if (r.house) return app.go.house(r.house);
    app.cameFrom = r.spot ? { plazaSpot: r.spot } : null;
    return app.go.plaza();
  },
  myHouse() { return app.go.house(state.profile === 'guest' ? 'seoah' : state.profile); },
  async bedtime() {
    if (!(engine.current instanceof Playground)) await app.go.playground();
    engine.current?.bedtime?.();
  },
  reloadScene() { // 언어를 바꾸면 지금 장소를 새 언어로 다시 불러오기
    const sc = engine.current;
    if (sc instanceof Plaza) return app.go.plaza();
    if (sc instanceof Village) return app.go.village(sc.vid);
    if (sc instanceof Interior && sc.kind === 'myhouse') return app.go.house(sc.owner);
    if (sc instanceof Interior && sc.kind === 'hideout') return app.go.hideout();
    if (sc instanceof Hatchery) return app.go.hatch();
    if (sc instanceof Playground) return app.go.playground();
    ui.refreshHud();
  },
  async refreshActors() {
    const sc = engine.current;
    if (sc instanceof Playground) return app.go.playground();
    if (sc?.kids?.length) { // 광장·마을·집 모두 파트너 펫을 바로 바꿈
      for (const kid of sc.kids) {
        const oldPid = kid.partner?.pid;
        if (kid.partner) sc.scene.remove(kid.partner.root);
        const pid = P(kid.profileId).partner; kid.partner = null;
        if (pid) {
          const pet = await new Pet(pid, { owner: kid.profileId }).load(); pet.pos.copy(kid.pos).add(new THREE.Vector3(0.8, 0, 0.8)); sc.scene.add(pet.root); kid.partner = pet;
          if (pid !== oldPid) { sc.effects?.summon(pet, petInfo(pid)?.grade); sfx.hatch(petInfo(pid)?.grade || 'common'); }
        }
      }
    }
  },
  /** 펫 변신 산책: pid 가 없으면 사람으로 돌아옴 */
  async morph(profileId, pid) {
    app.morph ||= {}; if (pid) app.morph[profileId] = pid; else delete app.morph[profileId];
    const sc = engine.current;
    for (const kid of sc?.kids || []) {
      if (kid.profileId !== profileId) continue;
      sc.effects?.spawn('💨', kid.pos.clone().setY(0.5), { n: 8, size: 0.8, spread: 1.4, rise: 0.6, life: 1.2 });
      await kid.remodel(pid || null); await applyRide(kid);
      sc.effects?.sparkle(kid.pos.clone().setY(kid.height * 0.7), 8); sfx.pop();
      if (sc.camZoom !== undefined) sc.camZoom = pid ? Math.min(sc.camZoom, Math.max(0.45, kid.height * 0.55)) : Math.max(sc.camZoom, 1);
    }
    ui.refreshHud();
  },
  redress(pid, wear) {
    const sc = engine.current; if (!sc) return;
    const all = [...(sc.pets || []), ...(sc.kids || []).map(k => k.partner).filter(Boolean)];
    all.filter(p => p.pid === pid).forEach(p => p.redress(wear));
  },
  async npcGotPet(npc, pid) {
    const sc = engine.current; if (!(sc instanceof Village) || !npc.partner) return;
    const old = npc.partner; const pet = await new Pet(pid, { wear: {} }).load();
    pet.pos.copy(old.pos); sc.scene.remove(old.root); sc.scene.add(pet.root); npc.partner = pet;
  },
};

async function boot() {
  // 온라인(클로드 페이지)이면 묶음 파일에서 그림·소리를 먼저 꺼냄 (집 PC에서는 바로 넘어감)
  const bootP = document.querySelector('#boot p');
  await initPack((got, total) => { if (bootP) bootP.textContent = `Loading... ${Math.round(got / 1048576)} / ${Math.max(1, Math.round(total / 1048576))} MB`; });
  engine.init(document.getElementById('c'));
  await store.init();
  net.init(); // 다른 기기와 실시간 연결 (기다리지 않음)
  applyLang(F().settings?.lang || 'en');
  ui.init();
  input.init(document.getElementById('c'));
  input.onTap(async (x, y) => { const sc = engine.current; if (sc?.tap && !ui.modalOpen) await sc.tap(x, y); });
  input.onKey(code => {
    if (ui.modalOpen || !['world', 'house', 'room'].includes(ui.mode)) return;
    if (code === 'KeyT') ui.openTrade();
    if (code === 'KeyP') ui.takePhoto();
    if (code === 'KeyM') ui.openMap();
    if (code === 'KeyV' && ui.mode === 'world') ui.cycleCam();
  });
  app.go.title();
  document.getElementById('boot')?.remove();
}
boot().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;bottom:0;left:0;color:red;background:#fff;z-index:99">${e.stack || e}</pre>`); });
