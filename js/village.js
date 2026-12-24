// 속성 마을: 중앙 분수 광장 + 동(집 6채 거리) 서(숲속 쉼터) 남(언덕·연못·관문) 북(숨은 알 풀숲)
import * as THREE from 'three';
import { FOG } from './gfx.js?v=12250825';
const CHEST_SESSION = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); // 이번 접속
import { addCoopToVillage } from './coop.js?v=12250825';
import { engine } from './engine.js?v=12250825';
import { VILLAGE_BY_ID, VILLAGES, WORLD, RULES, SIZES, BUILDINGS, FRIEND_NAMES, WEATHER, SNACKS } from './config.js?v=12250825';
import { World } from './world.js?v=12250825';
import { net } from './net.js?v=12250825';
import { addFunToVillage } from './fun.js?v=12250825';
import { S, t } from './strings.js?v=12250825';
import * as A from './assets.js?v=12250825';
import { Kid, Pet, Npc } from './actors.js?v=12250825';
import { TILE_SETS, TILE_SIZE, loadTiles, loadTileSet } from './data/tiles.js?v=12250825';
import { getLayout, paintGround, blockGrid, makeDeco, makePlayground, makeEdge, makeWalls, makeBridges, makeBlockMeshes, bridgeRails, toX, toZ, MAP_W, MAP_D } from './layout.js?v=12250825';
import { sfx, playBgm } from './audio.js?v=12250825';
import { app } from './app.js?v=12250825';
import { store, P, F, today } from './save.js?v=12250825';
import { PETS, PET, state, me, owns, ownedIds, giveEgg, addSnack, rand, save, addCoopStar, petInfo, randomSnack, trainers, meetTrainer, favSnack, nick } from './game.js?v=12250825';

const BIG_DECO = new Set(['tree', 'palm', 'cactus', 'mushroom', 'lollipop', 'balloon', 'windmill', 'crystal']);

export function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

export function weatherFor(vid) {
  const r = rng('weather' + vid + today())();
  let acc = 0;
  for (const w of WEATHER) { acc += w.chance; if (r < acc) return w; }
  return WEATHER[0];
}

export class Village extends World {
  constructor(vid) {
    const v = VILLAGE_BY_ID[vid];
    const w = weatherFor(vid);
    let sky = new THREE.Color(v.ground).lerp(new THREE.Color('#bfe6ff'), 0.75);
    if (w.id !== 'sunny') sky.lerp(new THREE.Color('#b9c3cf'), w.id === 'cloudy' ? 0.35 : 0.2);
    super({ sky: sky.getStyle() });
    this.vid = vid; this.v = v; this.weather = w;
    if (w.id === 'cloudy') { this.sun.intensity = 1.1; this.hemi.intensity = 0.95; }
    this.rand = rng(vid);
    this.houses = []; this.spots = [];
    this.zone = `${['🔥','💧','🌿','⚡','❄️','🪨','☁️','✨','🌙','🍰'][VILLAGES.indexOf(v)]} ${t(S.vname, { v: v.en })}`;
  }

  // ---------- 만들기 (마을 그림 배치도대로) ----------
  async build() {
    const v = this.v, rnd = this.rand, L = this.L = getLayout(v.id), th = L.theme;
    const P2 = ([u, vv]) => new THREE.Vector3(toX(u), 0, toZ(vv));
    playBgm(v.id);
    // 걸을 수 있는 네모 + 못 가는 곳(물·용암·하늘) 격자
    const [u0, v0, u1, v1] = L.bounds || [3, 6, 97, 96];
    this.rect = { x0: toX(u0), x1: toX(u1), z0: toZ(v0), z1: toZ(v1) };
    this.blocks = blockGrid(L);
    this.center = P2(L.fountain);
    if (th.sky) { this.scene.background = new THREE.Color(th.sky); this.scene.fog = new THREE.Fog(th.sky, FOG[0], FOG[1]); }
    if (th.dark) { this.hemi.intensity = 0.75; this.sun.intensity = 1.2; }
    // 바닥 그림
    const tset = TILE_SETS[v.id], timgs = tset ? await loadTileSet(v.id) : {};
    const art = paintGround(L, 2048, tset ? { set: tset, imgs: timgs } : null);
    const tex = new THREE.CanvasTexture(art.color); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const etex = new THREE.CanvasTexture(art.emissive); etex.colorSpace = THREE.SRGBColorSpace;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W, MAP_D), new THREE.MeshStandardMaterial({ map: tex, color: art.tiled ? '#ffffff' : '#d2d2d2', emissiveMap: etex, emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 1, transparent: art.tiled, depthWrite: !art.tiled }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.position.y = art.tiled ? 0.012 : 0; this.scene.add(ground);
    if (art.tiled) { // 아빠 타일: 기본 땅(섬 마을은 바다/하늘)을 선명하게 반복해서 깔기
      const base = timgs[(L.land && (tset.land || tset.kinds?.[L.landKind])) || tset.ground];
      const bt = new THREE.Texture(base); bt.needsUpdate = true; bt.colorSpace = THREE.SRGBColorSpace; bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.anisotropy = 8; bt.repeat.set(MAP_W * 3 / TILE_SIZE, MAP_D * 4 / TILE_SIZE);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W * 3, MAP_D * 4), new THREE.MeshStandardMaterial({ map: bt, color: '#e8e8e8', roughness: 1 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.scene.add(floor);
    } else {
      const under = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W * 3, MAP_D * 4), new THREE.MeshStandardMaterial({ color: L.land ? (L.landKind === 'void' ? th.void : th.water || '#3fb8d8') : th.edge, roughness: 1 }));
      under.rotation.x = -Math.PI / 2; under.position.y = -0.05; this.scene.add(under);
    }
    this.scene.add(makeEdge(L, this.rect), makeWalls(L), makeBridges(L), makeBlockMeshes(L));
    for (const [x, z] of bridgeRails(L)) this.addCollider(x, z, 0.28); // 다리 난간은 못 지나가게
    this.spin = [];
    // 이 마을에 쓸 3D 파일을 한꺼번에 미리 불러옴 (아래에서는 바로 꺼내 씀)
    const vf = f => A.models(`villages/${v.id}/${f}`);
    await A.preload([...vf('fountain').slice(0, 1), ...vf('portal').slice(0, 1), ...vf('houses'), ...A.decoFilesFor([...new Set((L.deco || []).map(d => d[0]))], v.id), ...A.models('common/bench').slice(0, 1), ...A.models('common/playground').slice(0, 1), ...A.propFiles('lamp', '*'), ...A.models('common/board').slice(0, 1), ...A.models('common/bench').slice(0, 1),
      ...['shopkeeper', 'explorer', 'postman', 'elder'].map(k => A.models('characters/' + k)[0]), ...A.models('characters/friends'), ...A.kidFiles()]);
    // 중앙 분수
    const fountain = await A.fileOr(`villages/${v.id}/fountain`, 0, SIZES.fountain, () => A.placeholderFountain(v.color));
    { // 몇 개 안 되는 튀어나온 점 때문에 분수가 떠 보이지 않게: 아래쪽 대부분이 닿는 높이에 맞춰 내림
      fountain.updateMatrixWorld(true); const ys = [], vv = new THREE.Vector3();
      fountain.traverse(o => { if (!o.isMesh || !o.geometry?.attributes?.position) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i += 3) ys.push(vv.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).y); });
      if (ys.length > 50) { ys.sort((x, y) => x - y); const lo = ys[Math.floor(ys.length * 0.01)] - ys[0]; if (lo > 0.08) fountain.position.y -= lo - 0.02; }
    }
    const fy = fountain.position.y; await this.place(fountain, this.center.x, this.center.z, { collide: 1 }); fountain.position.y = fy;
    this.fountain = fountain;
    // 관문 (아래쪽, 시작 지점) → 광장으로
    const ep = P2(L.entry);
    const portal = await A.fileOr(`villages/${v.id}/portal`, 0, SIZES.portal, () => A.placeholderPortal(v.color));
    await this.place(portal, ep.x, ep.z, { rotY: Math.PI, collide: 0, occlude: true }); // 관문 앞면이 마을 안쪽을 보도록
    for (const s of [-1, 1]) this.addCollider(ep.x + s * (portal.userData.radius * 0.85), ep.z, 0.6);
    this.portal = portal; this.entry = ep;
    this.addInteract({ pos: ep.clone(), r: 3, auto: 1.8, label: '🚪 ' + S.zone.plaza, use: () => { app.cameFrom = { village: this.vid }; app.go.plaza(); } });

    // 들어갈 수 있는 건물들 (문은 모두 아래쪽 = 그림처럼 앞을 봄)
    for (let i = 0; i < L.houses.length; i++) {
      const hp = P2(L.houses[i]);
      const house = await A.fileOr(`villages/${v.id}/houses`, i, SIZES.house, () => A.placeholderHouse(v.color, i));
      await this.place(house, hp.x, hp.z, { rotY: 0, collide: 0.78, tag: 'house' });
      const door = new THREE.Vector3(hp.x, 0, hp.z + house.userData.radius * 0.8 + 0.8);
      const name = BUILDINGS[i] || BUILDINGS[i % 6];
      this.houses.push({ obj: house, door, i, name });
      this.addInteract({ pos: door, r: 1.8, label: '🚪 ' + name, use: () => app.go.interior(this, i) });
      this.spots.push({ type: 'indoor', house: i }); // 집 안에도 숨은 알 자리
      this.spots.push({ type: 'out', pos: new THREE.Vector3(hp.x + (rnd() - 0.5) * 3, 0, hp.z - (house.userData.radius + 1.2)) }); // 집 뒤
    }
    // 놀이터 → 놀이터 화면
    if (L.playground) {
      const pp = P2(L.playground), pg = await A.fileOr('common/playground', 0, 3.2, makePlayground); // 아빠가 만든 놀이터 3D
      await this.place(pg, pp.x, pp.z, { collide: 0 });
      const pr = pg.userData.fromFile ? pg.userData.radius || 3 : 2.4;
      if (pg.userData.fromFile) this.addCollider(pp.x, pp.z - pr * 0.15, pr * 0.7); else { this.addCollider(pp.x - 2, pp.z, 1.3); this.addCollider(pp.x + 1.6, pp.z - 0.6, 1); }
      this.label('🎠 ' + S.map.playground, pp, (pg.userData.height || 3) + 0.8, 0.6);
      this.addInteract({ pos: pp.clone().add(new THREE.Vector3(0, 0, pg.userData.fromFile ? pr * 0.7 + 1.2 : 2.2)), r: 2.6, label: '🎠 ' + S.map.playground, use: () => { app.cameFrom = { village: this.vid, spot: 'playground' }; app.go.playground(); } });
      this.playgroundPos = pp;
    }
    // 장식: 아빠가 만든 마을 소품 3D(나무·가로등·수정…)를 종류에 맞춰 놓고, 없는 종류만 기본 모형
    const used = {}, ANY = new Set(['lamp', 'bench', 'chest']); // 이 마을에 없으면 다른 마을 것을 빌려 씀
    for (const [type, u, vv, sc = 1] of L.deco || []) {
      const p = type === 'chest' ? this.randomFreeSpot(Math.random, 8) : P2([u, vv]); // 보물상자는 접속할 때마다 아무 데나
      const n = used[type] = (used[type] ?? Math.floor(rnd() * 5)) + 1;
      let obj = await A.decoModel(type, v.id, n, sc * (0.85 + rnd() * 0.3), ANY.has(type));
      obj ||= makeDeco(type, th, sc * (BIG_DECO.has(type) ? 1.6 : 1.15));
      obj.rotation.y = obj.userData.kind === 'lamp' || obj.userData.kind === 'sign' ? Math.PI * (rnd() < 0.5 ? 0 : 0.1) : rnd() * 6; obj.position.set(p.x, 0, p.z); this.scene.add(obj);
      if (obj.userData.block !== false) this.addCollider(p.x, p.z, Math.max(0.3, Math.min(1.6, (obj.userData.radius || 0.6) * (obj.userData.kind === 'tree' ? 0.45 : 0.8))));
      if ((obj.userData.height || 0) > 2.2) this.occluders.push(obj);
      if (obj.userData.spin) this.spin.push(obj.userData.spin);
      if (type === 'bush') this.spots.push({ type: 'out', pos: p.clone(), bush: true });
      if (type === 'chest' || obj.userData.kind === 'chest') this.addChest(obj, p, `${u},${vv}`);
    }
    // 숨은 알 후보 자리 (둥지·보물상자 자리)
    for (const sp of L.spots || []) { const p = P2(sp); this.spots.push({ type: 'out', pos: p.clone().add(new THREE.Vector3(0.9, 0, 0.6)) }); }
    this.spots = this.spots.filter(s => s.type === 'indoor' || (!this.isBlocked(s.pos.x, s.pos.z, 0.4) && this.inside(s.pos.x, s.pos.z, 1)));
    // 벤치, 미션 게시판
    if (L.bench) { const bp = P2(L.bench); const bench = (await A.decoModel('bench', v.id, 0, 1)) || (await A.fileOr('common/bench', 0, 1.15, () => A.placeholderChair('#b98a5a'))); await this.place(bench, bp.x, bp.z, { collide: 0.7 }); }
    const bdp = P2(L.board);
    const board = await A.fileOr('common/board', 0, SIZES.board, A.placeholderBoard);
    await this.place(board, bdp.x, bdp.z, { collide: 0.7 });
    this.addInteract({ pos: bdp.clone().add(new THREE.Vector3(0, 0, 1.3)), r: 2, label: '📋 ' + S.board.title, use: () => app.ui.openBoard(this) });
    const from = app.cameFrom; app.cameFrom = null; this.fromSpot = from?.spot;
    const start = from?.spot === 'playground' && this.playgroundPos ? this.playgroundPos.clone().add(new THREE.Vector3(0, 0, 4)) : ep.clone().add(new THREE.Vector3(0, 0, -5));
    await Promise.all([this.spawnNpcs(), this.spawnKids(start, Math.PI)]); // 동시에 불러와서 조금 더 빨리
    this.autoCooldown = 2;
    await this.spawnVillagePets();
    await this.spawnMissions();
    { const f1 = await addFunToVillage(this, { board: bdp }), f2 = await addCoopToVillage(this); this.funUpd = (dt, tm) => { f1(dt, tm); f2(dt, tm); }; }
    this.ready = true;
    app.ui.toast(t(S.village.enter, { v: v.en }), 2500);
  }

  // ---------- 보물상자: 한 번 열면 사라지고, 게임을 다시 켜면 다시 생김 ----------
  addChest(obj, p, key) {
    const vs = me().villages[this.vid], d = today();
    if (vs.chestSession !== CHEST_SESSION) { vs.chestSession = CHEST_SESSION; vs.chests = []; } // 게임을 껐다 켜면 상자가 다시 생김
    if (vs.chests.includes(key)) { this.chestOpened(obj); return; }
    const it = this.addInteract({ pos: p.clone().add(new THREE.Vector3(0, 0, 1.2)), r: 2.2, label: '💎 ' + S.chest.open, use: () => this.openChest(obj, p, key, it) });
  }
  chestOpened(obj) { // 연 상자는 사라짐 (내일 다시 나타남)
    this.scene.remove(obj); obj.parent?.remove(obj); this.occluders = this.occluders.filter(o => o !== obj);
    const p = obj.position; this.colliders = this.colliders.filter(c => Math.hypot(c.x - p.x, c.z - p.z) > 0.3);
  }
  openChest(obj, p, key, it) {
    const prof = me(), vs = prof.villages[this.vid];
    if (vs.chests.includes(key)) return;
    vs.chests.push(key); this.removeInteract(it);
    // 상자가 들썩 → 반짝 → 보상
    const s0 = obj.scale.clone(); let tt = 0;
    const iv = setInterval(() => { tt += 0.05; obj.scale.copy(s0).multiplyScalar(1 + Math.sin(tt * 18) * 0.06 * (1 - tt)); if (tt >= 1) { clearInterval(iv); let k = 0; const iv2 = setInterval(() => { k++; obj.scale.copy(s0).multiplyScalar(Math.max(0, 1 - k / 12)); obj.rotation.y += 0.25; if (k >= 12) { clearInterval(iv2); this.chestOpened(obj); } }, 30); } }, 16);
    const at = p.clone().setY(obj.userData.height || 1);
    this.effects.burst('✨', at, 16, 0.6); sfx.pop(); setTimeout(() => sfx.coin(), 250);
    const r = Math.random(); let what;
    if (r < 0.15) { giveEgg({ el: this.vid }); what = '🥚 ' + t(S.ui.eggName, { v: VILLAGE_BY_ID[this.vid].en }); }
    else if (r < 0.45) { const k = randomSnack(); addSnack(k, 2); what = SNACKS[k].emoji + ' ' + SNACKS[k].en + ' ×2'; }
    else { const n = 10 + Math.floor(Math.random() * 16); prof.dust += n; what = '✨ ' + t(S.res.dustN, { n }); }
    save(); app.ui.refreshHud();
    app.ui.toast('💎 ' + t(S.chest.got, { what }), 3500);
  }

  // 하트 8개 파트너: 걷다 보면 별가루나 좋아하는 간식을 주워 옴
  walkGift(kid) {
    const pet = kid.partner, info = petInfo(pet.pid), p = P(kid.profileId);
    let what;
    if (Math.random() < 0.6) { const n = 5 + Math.floor(Math.random() * 6); p.dust += n; what = '✨ ' + t(S.res.dustN, { n }); }
    else { const k = favSnack(pet.pid); addSnack(k, 1, kid.profileId); what = SNACKS[k].emoji + ' ' + SNACKS[k].en; }
    save(kid.profileId);
    pet.motion.setMode('happy'); pet.say('🎁', 2.5); this.effects.sparkle(pet.pos.clone().setY(pet.height));
    sfx.coin(); app.ui.toast(t(S.bond.gift, { pet: nick(pet.pid, kid.profileId) || info.en, what }), 3000); app.ui.refreshHud();
  }

  async spawnVillagePets() {
    const main = state.profile;
    const busy = new Set(this.kids.flatMap(k => [P(k.profileId).partner, ...P(k.profileId).team]));
    const home = ownedIds(main).filter(id => petInfo(id)?.el === this.vid && !busy.has(id));
    const shown = home.sort(() => Math.random() - 0.5).slice(0, RULES.villagePetsShown);
    await Promise.all(shown.map(pid => this.addVillagePet(pid)));
  }
  async addVillagePet(pid, opts = {}) {
    const pet = await new Pet(pid, { owner: state.profile, ...opts }).load();
    const spot = this.randomFreeSpot(Math.random, 6);
    pet.pos.copy(spot); pet.home.copy(spot); pet.yaw = Math.random() * 6;
    this.scene.add(pet.root); this.pets.push(pet);
    pet.pick(this);
    return pet;
  }

  async spawnNpcs() {
    const v = this.v, half = this.half;
    const N = this.L.npcs || {}, at = (k, d) => N[k] ? new THREE.Vector3(toX(N[k][0]), 0, toZ(N[k][1])) : this.center.clone().add(d);
    const core = [['explorer', at('explorer', new THREE.Vector3(-6, 0, -12)), 5], ['elder', at('elder', new THREE.Vector3(-12, 0, 6)), 0], ['postman', at('postman', new THREE.Vector3(9, 0, 9)), 4]];
    for (const [kind, pos, roam] of core) {
      const npc = await new Npc(kind).load(); npc.pos.copy(pos); npc.home.copy(pos); npc.roam = roam; npc.yaw = Math.PI;
      this.scene.add(npc.root); this.npcs.push(npc);
      this.addInteract({ follow: npc, pos: npc.pos, r: 2.2, label: '💬 ' + S.village.talk, use: () => this.talkCore(npc) });
    }
    // 친구 NPC 1~2명 (마을마다 다른 친구)
    const vi = VILLAGES.indexOf(v);
    for (const fi of [vi % 6, (vi + 3) % 6].slice(0, 1 + (vi % 2))) {
      const npc = await new Npc('friend', fi).load();
      const spot = this.randomFreeSpot(rng(v.id + fi), 8);
      npc.pos.copy(spot); npc.home.copy(spot); npc.roam = 14; npc.name = FRIEND_NAMES[fi];
      const tr = trainers()[fi]; npc.favEl = tr.favEl; npc.petIds = tr.petIds; npc.trainer = tr;
      this.scene.add(npc.root); this.npcs.push(npc);
      const pet = await new Pet(npc.petIds[0], { wear: {} }).load();
      pet.pos.copy(spot).add(new THREE.Vector3(1.2, 0, 0)); this.scene.add(pet.root); npc.partner = pet;
      this.addInteract({ follow: npc, pos: npc.pos, r: 2.2, label: '💬 ' + npc.name, use: (kid) => this.talkFriend(npc, kid) });
    }
  }

  talkCore(npc) {
    const lines = S.npc[npc.kind];
    if (npc.kind === 'postman') {
      const p = me();
      if (!p.delivery) {
        const to = rand(VILLAGES.filter(x => x.id !== this.vid));
        p.delivery = { to: to.id, from: this.vid }; save();
        npc.say(t(S.mission.deliveryGot, { v: to.en }), 4); app.ui.toast('📦 ' + t(S.board.delivery, { v: to.en }));
        return;
      }
    }
    if (npc.kind === 'explorer' && me().mapPieces.length >= RULES.mapPiecesNeeded && this.xMound) { npc.say(S.mis.xWaiting, 3); return; }
    npc.say(rand(lines), 3.5);
  }

  talkFriend(npc, kid) {
    const p = P(kid.profileId);
    if (p.delivery && p.delivery.to === this.vid) {
      p.delivery = null; p.dust += 20; addSnack(randomSnack(), 2, kid.profileId);
      if (Math.random() < 0.3) giveEgg({ el: this.vid }, kid.profileId);
      save(kid.profileId); npc.say(S.mission.deliveryDone, 3); this.reward(kid, '📦');
      return;
    }
    if (p.met?.day === today() && (p.met.done || []).includes(npc.trainer.i)) { npc.say(S.npc.tradedToday, 3); return; } // 오늘은 이미 교환함
    npc.say(t(rand(S.npc.friendHi), { name: npc.name }), 2.5);
    meetTrainer(npc.trainer.i, kid.profileId);
    setTimeout(() => app.ui.openTrade({ tab: 'trainer', trainer: npc.trainer.i, npc }), 900);
  }

  // ---------- 숨은 알 / 미션 ----------
  dailyPicks() {
    const r = rng(this.vid + today() + state.profile);
    const spots = this.spots.slice(); const out = [];
    while (out.length < RULES.hiddenEggsPerVillage && spots.length) out.push(spots.splice(Math.floor(r() * spots.length), 1)[0]);
    return out;
  }

  async spawnMissions() {
    const p = me(), vs = p.villages[this.vid];
    this.eggSpots = this.dailyPicks();
    this.eggSpots.forEach((sp, i) => { sp.idx = i; sp.found = vs.found.includes(i); });
    for (const sp of this.eggSpots) if (sp.type === 'out' && !sp.found) await this.spawnHiddenEgg(sp);

    // 닌자 흔적: 신화 펫이 없고 닌자 알도 없을 때만
    const ninja = PETS.find(x => x.el === this.vid && x.grade === 'mythic');
    if (!owns(ninja.id) && !p.eggs.some(e => e.kind === 'ninja' && e.el === this.vid)) this.spawnTrace();

    // 길 잃은 아기 펫 (하루 한 번 보상)
    if (p.babyDay[this.vid] !== today()) await this.spawnBaby();

    // 보물 지도 조각: 마을마다 하루 1조각
    if (p.mapPieces.length < RULES.mapPiecesNeeded && !p.mapPieces.some(m => m.v === this.vid && m.day === today())) {
      const sp = this.randomFreeSpot(Math.random, 15);
      const piece = await A.fileOr('common/map_piece', 0, 0.5, () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.5), new THREE.MeshStandardMaterial({ color: '#f2deb0' })); m.position.y = 0.25; m.rotation.y = 0.4; g.add(m); return g; });
      await this.place(piece, sp.x, sp.z, { collide: 0 });
      const it = this.addInteract({ pos: sp, r: 1.6, label: '🗺️ ' + S.village.pick, use: (kid) => {
        const pp = P(kid.profileId); pp.mapPieces.push({ v: this.vid, day: today() }); save(kid.profileId);
        this.scene.remove(piece); this.removeInteract(it); sfx.sparkle();
        app.ui.toast(t(S.mission.mapPiece, { n: pp.mapPieces.length }));
        if (pp.mapPieces.length >= RULES.mapPiecesNeeded) { app.ui.toast(S.mission.mapDone, 3500); this.spawnX(); }
      } });
    } else if (p.mapPieces.length >= RULES.mapPiecesNeeded) this.spawnX();

    // 무지개 (가끔)
    if (this.weather.id === 'rain') {
      for (let i = 0; i < 10; i++) { const sp = this.randomFreeSpot(Math.random, 6); const pd = new THREE.Mesh(new THREE.CircleGeometry(0.8 + Math.random() * 0.8, 20), new THREE.MeshStandardMaterial({ color: '#9fd3f0', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.7 })); pd.rotation.x = -Math.PI / 2; pd.position.set(sp.x, 0.02, sp.z); pd.scale.y = 0.7; this.scene.add(pd); }
      if (p.rainbowDay !== today()) this.spawnRainbow();
    }

    // 협동 큰 알
    const big = F().bigEgg;
    if (big && big.village === this.vid) await this.spawnBigEgg();
  }

  async spawnHiddenEgg(sp) {
    const egg = await A.eggModel({ el: this.vid, kind: 'element' });
    egg.position.copy(sp.pos); egg.rotation.z = 0.3; this.scene.add(egg);
    sp.obj = egg;
    sp.it = this.addInteract({ pos: sp.pos, r: 1.4, label: '🥚 ' + S.village.pick, hidden: sp.bush, use: (kid) => this.foundEgg(sp, kid) });
  }
  foundEgg(sp, kid) {
    if (sp.found) return; sp.found = true; // 한 번만 (눌림이 두 번 들어와도 알은 1개)
    for (const k of this.kids) { const vs = P(k.profileId).villages[this.vid]; if (!vs.found.includes(sp.idx)) vs.found.push(sp.idx); vs.eggTotal = (vs.eggTotal || 0) + 1; } // eggTotal: 탈것 미션용 누적
    giveEgg({ el: this.vid }, kid.profileId);
    sp.found = true; if (sp.obj) this.scene.remove(sp.obj); if (sp.it) this.removeInteract(sp.it);
    save(...this.kids.map(k => k.profileId));
    sfx.pop(); this.effects.sparkle(sp.pos.clone().setY(0.8));
    app.ui.toast(t(S.village.eggFound, { v: this.v.en }));
    if (this.eggSpots.every(s => s.found)) setTimeout(() => app.ui.toast(S.village.allEggsFound, 3500), 1600);
    app.ui.refreshHud();
  }
  indoorEgg(houseIdx) { return this.eggSpots?.find(s => s.type === 'indoor' && s.house === houseIdx && !s.found) || null; }

  spawnTrace() {
    const sp = this.randomFreeSpot(Math.random, 10);
    // 잘 보이는 닌자 발자국: 보라색 발자국 5개가 한 줄로 + 위에서 연기가 피어오름
    const m = new THREE.Group(), tex = A.textSprite('🐾', { bg: null, emoji: true, font: '64px sans-serif' }).material.map, dir = Math.random() * Math.PI * 2;
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95 - i * 0.12, color: '#6a3fb0', depthWrite: false }));
      f.rotation.x = -Math.PI / 2; f.rotation.z = -dir; const d = -i * 0.9, side = (i % 2 ? 0.25 : -0.25);
      f.position.set(Math.sin(dir) * d + Math.cos(dir) * side, 0.03 + i * 0.001, Math.cos(dir) * d - Math.sin(dir) * side); m.add(f);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 32), new THREE.MeshBasicMaterial({ color: '#b48cff', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; m.add(ring);
    m.position.set(sp.x, 0, sp.z); this.scene.add(m);
    const puff = setInterval(() => { if (!m.parent) return clearInterval(puff); this.effects.spawn('💨', sp.clone().setY(0.4), { n: 2, size: 0.5, spread: 0.6, rise: 0.6 }); ring.scale.setScalar(1); }, 2500);
    m.userData.tick = dt => { ring.scale.multiplyScalar(1 + dt * 0.25); ring.material.opacity = Math.max(0, ring.material.opacity - dt * 0.2); if (ring.scale.x > 1.6) { ring.scale.setScalar(1); ring.material.opacity = 0.6; } };
    (this.traceTicks ||= []).push(m);
    const it = this.addInteract({ pos: sp, r: 1.6, label: '🐾 ' + S.mis.look, use: (kid) => {
      this.scene.remove(m); this.removeInteract(it); this.traceTicks = this.traceTicks.filter(x => x !== m);
      const vs = P(kid.profileId).villages[this.vid]; vs.traces++;
      sfx.whoosh(); this.effects.spawn('💨', sp.clone().setY(0.5), { n: 5, size: 0.6, spread: 1 });
      if (vs.traces >= RULES.ninjaTracesNeeded) {
        vs.traces = 0; giveEgg({ el: this.vid, kind: 'ninja' }, kid.profileId);
        app.ui.toast(S.mission.ninjaEgg, 4000); this.reward(kid, '🥷');
      } else { app.ui.toast(t(S.mission.ninjaTrace, { n: vs.traces })); setTimeout(() => this.spawnTrace(), 15000); }
      save(kid.profileId); app.ui.refreshHud();
    } });
  }

  async spawnBaby() {
    const mine = this.pets.filter(p => PET[p.pid]?.grade === 'common' || PET[p.pid]?.grade === 'rare');
    let mom = rand(mine.length ? mine : [null]);
    if (!mom) { const pool = PETS.filter(x => x.el === this.vid && x.grade === 'common'); mom = await this.addVillagePet(rand(pool).id, { wear: {} }); mom.visitor = true; }
    const baby = await new Pet(mom.pid, { baby: true, wear: {} }).load();
    let sp = this.randomFreeSpot(Math.random, 14);
    for (let i = 0; i < 10 && sp.distanceTo(mom.pos) < 20; i++) sp = this.randomFreeSpot(Math.random, 14);
    baby.pos.copy(sp); this.scene.add(baby.root);
    baby.say('😢 ' + S.mis.mommy, 9999);
    this.baby = { pet: baby, mom, follow: null };
    this.baby.it = this.addInteract({ follow: baby, pos: baby.pos, r: 1.8, label: '💬 ' + S.village.talk, use: (kid) => {
      this.baby.follow = kid; baby.say('🥺', 2); this.removeInteract(this.baby.it);
      app.ui.showBaby(mom.pid); app.ui.toast(S.mission.babyFollow);
    } });
  }

  async spawnX() {
    if (this.xMound) return;
    const sp = this.randomFreeSpot(Math.random, 15);
    const x = await A.fileOr('common/dig_mound', 0, 0.6, () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a8794d' })); m.scale.y = 0.4; g.add(m); const xs = A.textSprite('❌', { bg: null, emoji: true, font: '64px sans-serif' }); xs.position.y = 0.7; xs.scale.set(0.7, 0.7, 1); g.add(xs); return g; });
    await this.place(x, sp.x, sp.z, { collide: 0 });
    this.xMound = x; let digs = 0;
    const it = this.addInteract({ pos: sp, r: 1.8, label: '⛏️ ' + S.village.dig, use: (kid) => {
      digs++; sfx.tap(digs); this.effects.spawn('🟫', sp.clone().setY(0.4), { n: 4, size: 0.3, vel: new THREE.Vector3(0, 2, 0) });
      if (digs < 3) return;
      this.removeInteract(it); this.scene.remove(x); this.xMound = null;
      const pp = P(kid.profileId); pp.mapPieces = [];
      giveEgg({ el: this.vid, kind: 'treasure', minGrade: 'rare' }, kid.profileId); save(kid.profileId);
      app.ui.toast(S.mission.treasure, 3500); this.reward(kid, '💎');
    } });
  }

  spawnRainbow() {
    const end = this.randomFreeSpot(Math.random, 18);
    const start = this.center.clone();
    const mid = start.clone().lerp(end, 0.5); const len = start.distanceTo(end);
    const g = new THREE.Group();
    const cols = ['#ff6b6b', '#ffb36b', '#ffe66b', '#7be07b', '#6bb8ff', '#a07bff'];
    cols.forEach((c, i) => { const arc = new THREE.Mesh(new THREE.TorusGeometry(len / 2 - i * 0.35, 0.18, 6, 48, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55 })); g.add(arc); });
    g.position.copy(mid); g.lookAt(end.x, 0, end.z); g.rotateY(Math.PI / 2);
    this.scene.add(g);
    const pot = A.textSprite('🌈', { bg: null, emoji: true, font: '64px sans-serif' }); pot.position.copy(end).setY(0.8); pot.scale.set(1, 1, 1); this.scene.add(pot);
    const it = this.addInteract({ pos: end, r: 2, label: '🌈 ' + S.village.pick, use: (kid) => {
      this.removeInteract(it); this.scene.remove(pot); this.scene.remove(g);
      const pp = P(kid.profileId); pp.rainbowDay = today();
      giveEgg({ el: this.vid, kind: 'rainbow', shiny: Math.random() < RULES.rainbowShinyChance }, kid.profileId); save(kid.profileId);
      app.ui.toast(S.mission.rainbow, 3000); this.reward(kid, '🌈');
    } });
  }

  async spawnBigEgg() {
    const big = F().bigEgg;
    // 큰 알: '큰 알' 3D가 따로 없으면 이 마을의 원소 알 3D를 크게 + 반짝이는 고리
    const egg = A.models('eggs/big').length ? await A.eggModel({ big: true, el: this.vid }, SIZES.bigEgg * 1.7)
      : A.models('eggs/dream').length ? await A.fileOr('eggs/dream', 0, SIZES.bigEgg * 1.7, () => A.placeholderEgg('#b9a8ff', true)) // 아빠가 정한 상상의 알 3D
      : await A.eggModel({ el: this.vid, kind: 'element' }, SIZES.bigEgg * 1.7);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.85 }));
    glow.rotation.x = Math.PI / 2; this.scene.add(glow);
    const r = rng('big' + big.seed);
    const nest = await A.fileOr('common/golden_nest', 0, SIZES.nest, A.placeholderNest);
    const np = this.L.nest ? new THREE.Vector3(toX(this.L.nest[0]), 0, toZ(this.L.nest[1])) : this.center.clone().add(new THREE.Vector3(4.2, 0, 2));
    // 둥지에서 10~16m 떨어진 빈 자리에 떨어짐 (너무 멀면 아이들이 지쳐요)
    let sp = null;
    for (let i = 0; i < 60 && !sp; i++) { const a = r() * Math.PI * 2, d = 10 + r() * 6, x = np.x + Math.cos(a) * d, z = np.z + Math.sin(a) * d; if (!this.isBlocked(x, z, 1.4) && this.inside(x, z, 2)) sp = new THREE.Vector3(x, 0, z); }
    sp ||= this.randomFreeSpot(r, 20);
    egg.position.copy(sp); this.scene.add(egg);
    nest.position.copy(np); this.scene.add(nest);
    this.bigEgg = { obj: egg, vel: new THREE.Vector3(), nest: nest.position.clone(), r: 1.3, hintT: 0, glow };
    app.ui.toast(t(S.coop.bigEggFell, { v: this.v.en }), 3500);
  }

  // 다른 기기와 같이 밀 때: 같은 마을에 큰 알이 있는 기기 중 한 대(이름표가 가장 앞선 쪽)가 알을 움직이고, 나머지는 따라 보여 줌
  eggLeader() {
    const me = net.myPeer(); if (!me || !net.room) return null;
    let lead = null;
    for (const p of net.others()) if (p.presence.sc === this.netKey() && p.presence.be && p.peer < me && (!lead || p.peer < lead.peer)) lead = p;
    return lead;
  }
  netExtra() {
    const b = this.bigEgg; if (!b) return { eg: null, be: null };
    const p = b.obj.position, r3 = v => Math.round(v * 1000) / 1000;
    return { be: 1, eg: b.done ? { d: 1 } : [r3(p.x), r3(p.z), r3(b.obj.rotation.x), r3(b.obj.rotation.z), r3(p.y)] };
  }
  finishBigEgg(open) {
    const b = this.bigEgg; b.done = true; if (b.glow) this.scene.remove(b.glow);
    b.obj.position.set(b.nest.x, 0, b.nest.z); b.obj.rotation.set(0, b.obj.rotation.y, 0);
    sfx.hatch('celestial'); this.effects.burst('💙', b.nest.clone().setY(1.2), 18);
    app.ui.toast(S.coop.dreamEgg, 3500);
    const f = F(); f.bigEgg = null; f.coopN = 0; f.coopEp = (f.coopEp || 0) + 1; f.lastBigEggDay = today(); f.dreamReady = true; save('family'); app.ui.refreshHud();
    if (open) setTimeout(() => app.ui.openDream(), 1600); // 다른 기기는 미션 판의 '상상의 알' 버튼으로 이어서 할 수 있어요
  }

  updateBigEgg(dt) {
    const b = this.bigEgg; if (!b || b.done) return;
    const p = b.obj.position;
    const lead = this.eggLeader();
    if (lead) { // 다른 기기가 알을 움직이는 중 → 받은 위치로 부드럽게
      const eg = lead.presence.eg;
      if (eg && eg.d) { this.finishBigEgg(false); return; }
      if (Array.isArray(eg) && eg.length === 5 && eg.every(v => typeof v === 'number' && isFinite(v))) {
        const tgt = new THREE.Vector3(eg[0], 0, eg[1]);
        if (p.distanceTo(tgt) > 6) p.copy(tgt); else p.lerp(tgt, Math.min(1, dt * 10));
        p.y = Math.max(0, Math.min(0.5, eg[4]));
        b.obj.rotation.x += (eg[2] - b.obj.rotation.x) * Math.min(1, dt * 10); b.obj.rotation.z += (eg[3] - b.obj.rotation.z) * Math.min(1, dt * 10);
      }
      if (b.glow) { b.glow.position.set(p.x, 0.08, p.z); b.glow.material.opacity = 0.6 + Math.sin(this.time * 4) * 0.25; }
      for (const k of this.kids) { const d = k.pos.distanceTo(p); if (d < b.r + k.radius) { const n = k.pos.clone().sub(p).setY(0).normalize(); k.pos.copy(p).addScaledVector(n, b.r + k.radius); } }
      return;
    }
    const pushers = [...this.kids, ...this.ghostKids()].filter(k => k.pos.distanceTo(p) < b.r + 2.4 && k.lastMove && k.lastMove.lengthSq() > 0.05 && k.lastMove.dot(p.clone().sub(k.pos)) > 0);
    if (pushers.length >= 2) {
      const dir = pushers.reduce((a, k) => a.add(k.lastMove), new THREE.Vector3()).normalize();
      b.vel.lerp(dir.multiplyScalar(WORLD.walkSpeed * 0.9), Math.min(1, dt * 12)); // 둘이 밀면 걷는 속도로 굴러감
    } else {
      b.vel.multiplyScalar(Math.max(0, 1 - dt * 4));
      if (pushers.length === 1) { b.strain = 0.3; if ((b.hintT -= dt) <= 0) { pushers[0].say(S.coop.needTwo, 3); b.hintT = 5; } }
    }
    // 공처럼 데굴데굴 구르지 않고, 똑바로 선 채 밀리는 방향으로 살짝 기울며 좌우로 뒤뚱뒤뚱
    const spd = b.vel.length();
    if (spd > 0.03) { p.addScaledVector(b.vel, dt); this.resolve(p, b.r); }
    b.rock = (b.rock || 0) + dt * spd * 3.2;
    const k = Math.min(1, spd / (WORLD.walkSpeed * 0.9));
    const lean = 0.18 * k, wob = Math.sin(b.rock) * 0.14 * k;
    const dir = spd > 0.03 ? b.vel.clone().normalize() : (b.lastDir || new THREE.Vector3(0, 0, 1));
    b.lastDir = dir;
    const tx = dir.z * lean + (-dir.x) * wob, tz = -dir.x * lean + (-dir.z) * wob; // 앞으로 기울기 + 옆으로 뒤뚱
    b.strain = Math.max(0, (b.strain || 0) - dt); // 혼자 밀 때: 꿈쩍 않고 부르르 떨기만
    b.obj.rotation.x += (tx - b.obj.rotation.x) * Math.min(1, dt * 8);
    b.obj.rotation.z += (tz + (b.strain > 0 ? Math.sin(this.time * 18) * 0.05 : 0) - b.obj.rotation.z) * Math.min(1, dt * 8);
    b.obj.position.y = Math.abs(Math.sin(b.rock)) * 0.06 * k;
    if (b.glow) { b.glow.position.set(p.x, 0.08, p.z); b.glow.material.opacity = 0.6 + Math.sin(this.time * 4) * 0.25; }
    for (const k of this.kids) { const d = k.pos.distanceTo(p); if (d < b.r + k.radius) { const n = k.pos.clone().sub(p).setY(0).normalize(); k.pos.copy(p).addScaledVector(n, b.r + k.radius); } }
    const dn = Math.hypot(p.x - b.nest.x, p.z - b.nest.z);
    if (dn < 2 && dn >= 0.45 && (b.nearT = (b.nearT || 0) - dt) <= 0 && this.kids[0]) { this.kids[0].say(S.coop.almost, 2.5); b.nearT = 6; }
    if (dn < 0.45) this.finishBigEgg(true); // 둥지 한가운데에 쏙 들어가야 완성
  }

  reward(kid, emoji) {
    this.effects.burst(emoji, kid.pos.clone().setY(kid.height + 0.5), 8);
    sfx.sparkle();
    if (state.together || this.friendHere()) { // 같이 놀면서(한 화면이든 다른 기기든) 미션 하나 완료 → 협동 별 (하루 1개)
      const f = F();
      if (f.coopStarDay !== today()) {
        f.coopStarDay = today(); const n = addCoopStar();
        setTimeout(() => app.ui.toast('🌟 ' + S.mission.coopStar + ` (${n}/5)`, 3000), 1500);
      }
    }
    app.ui.refreshHud();
  }


  // ---------- 매 프레임 (공통 이동·카메라는 World가 처리) ----------
  tick(dt, time) {
    this.traceTicks?.forEach(m => m.userData.tick(dt));
    if (this.baby) {
      const b = this.baby, bp = b.pet;
      if (b.follow && !b.home) {
        bp.moveTo(b.follow.pos, WORLD.walkSpeed * 0.95, dt, this, 1.5);
        if (bp.pos.distanceTo(b.mom.pos) < 3) {
          b.home = true; bp.say('💗', 3); b.mom.motion.setMode('happy'); this.effects.hearts(b.mom.pos.clone().setY(1.2), 6);
          const kid = b.follow, pp = P(kid.profileId); pp.babyDay[this.vid] = today();
          giveEgg({ el: this.vid }, kid.profileId); addSnack(this.v.snack, 1, kid.profileId); save(kid.profileId);
          app.ui.toast(S.mission.babyHome, 3000); app.ui.showBaby(null); this.reward(kid, '💗');
        }
      } else if (b.home) { bp.moveTo(b.mom.pos, WORLD.walkSpeed * 0.6, dt, this, 1.2); }
      else { bp.moved = 0; bp.motion.setMode(Math.sin(time * 3) > 0.6 ? 'happy' : 'idle'); }
      bp.tick(dt);
    }
    this.updateBigEgg(dt);
    if (this.fountain.userData.water) this.fountain.userData.water.position.y = 2.5 + Math.sin(time * 3) * 0.08;
    if (this.portal.userData.swirl) this.portal.userData.swirl.rotation.z += dt;
    for (const hub of this.spin || []) hub.rotation.z += dt * 0.8;
  }
}
