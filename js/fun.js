// 놀이 모음: 행운 돌림판 · 실루엣 퀴즈 · 스탬프 여권 · 간식 섞기 · 낚시/화석 수집 · 우체통 · 우리 깃발 · 사진 액자 · 펫 기차
// 마을/광장에 놓이는 것: 도장대 · 쌍둥이 발판 상자 · 아빠 깜짝 상자 · 낚시터(물마을) · 화석 캐기(땅마을) · 우체통 · 깃발
import * as THREE from 'three';
import { LANG, S, t } from './strings.js?v=12141724';
import { coopSummary } from './coop.js?v=12141724';
import { addMineEntrance, GEMS, gemName, gemPrice, mineImg } from './mine_data.js?v=12141724';
import { P, F, today } from './save.js?v=12141724';
import { SNACKS, VILLAGES, VILLAGE_BY_ID, PROFILES } from './config.js?v=12141724';
import { ownedIds, state, me, save, rand, PETS, petInfo, giveEgg, addSnack, randomSnack, favSnack, friendship, addCoopStar } from './game.js?v=12141724';
import * as A from './assets.js?v=12141724';
import { sfx } from './audio.js?v=12141724';
import { app } from './app.js?v=12141724';
import { Pet } from './actors.js?v=12141724';
import { Follower } from './motion.js?v=12141724';
import { makeDeco, toX, toZ, MAP_W, MAP_D, villageMapImage } from './layout.js?v=12141724';
import { petThumb } from './ui.js?v=12141724';
import { addGrassFun, BUGS, BUG_PER_DAY, bugName } from './grass.js?v=12141724';
import { addVillageFun } from './vfun.js?v=12141724';

const L = (ko, en) => (LANG === 'ko' ? ko : en);
export const pname = id => PROFILES.find(p => p.id === id)?.en || id;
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
/** images/fun/<이름>.webp 경로 (온라인 묶음에서도 이름으로 찾음) */
export function funImg(name) {
  const base = n => n.split('#')[0].split('/').pop().replace(/\.[^.]+$/, '');
  const list = window.ASSET_MANIFEST?.files?.['images/fun'] || [];
  return list.find(n => base(n) === name || n.endsWith('/' + name + '.webp')) || null;
}
const img = (name, cls = '', style = '') => { const s = funImg(name); return s ? h('img', { class: cls, src: s.startsWith('blob:') || s.startsWith('data:') ? s : encodeURI(s), style, draggable: 'false', alt: '' }) : h('span', { class: cls }, '❓'); };
const texCache = {};
function funTex(name) {
  if (texCache[name]) return texCache[name];
  const s = funImg(name); if (!s) return null;
  const tx = new THREE.TextureLoader().load(s.startsWith('blob:') || s.startsWith('data:') ? s : encodeURI(s)); tx.colorSpace = THREE.SRGBColorSpace;
  return (texCache[name] = tx);
}

// ---------- 저장 칸 ----------
/** 이번 주 월요일 날짜 (주마다 바뀌는 열쇠) */
export function weekKey(d = new Date()) { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`; }
export function pf(p = me()) {
  p.fun ||= {};
  const f = p.fun;
  f.stamps ||= {}; f.fish ||= {}; f.fossil ||= {}; f.dug ||= {};
  f.quizN ??= 0; f.catchN ??= 0;
  // 스탬프 여권은 매주 월요일에 새로 (다시 10개를 모으면 또 큰 선물)
  const wk = weekKey();
  if (f.stampWeek !== wk) { if (f.stampWeek) { f.stamps = {}; f.stampDone = false; } f.stampWeek = wk; }
  return f;
}
export function ff() {
  const fam = F(); fam.fun ||= {};
  const f = fam.fun; f.mail ||= []; f.flag ||= { bg: 1, emblem: 1 }; f.twin ||= {};
  return f;
}
const dustTo = (pid, n) => { P(pid).dust += n; save(pid); };
export const localKids = () => (state.together ? [state.profile, state.p2] : [state.profile]);

// ---------- 낚시·화석 목록 ----------
export const FISH = [
  { id: 'fish5', ko: '수염 메기', en: 'Whisker Catfish', w: 30 }, { id: 'fish2', ko: '방울 물고기', en: 'Bubble Fish', w: 25 },
  { id: 'fish3', ko: '분홍 꼬리 물고기', en: 'Pink Tail', w: 20 }, { id: 'fish6', ko: '보랏빛 물고기', en: 'Violet Fish', w: 12 },
  { id: 'fish1', ko: '금별 물고기', en: 'Gold Star Fish', w: 8 }, { id: 'fish4', ko: '무지개 물고기', en: 'Rainbow Fish', w: 5 },
];
export const FOSSILS = [
  { id: 'fossil2', ko: '발자국 화석', en: 'Paw Print', w: 30 }, { id: 'fossil3', ko: '고사리 화석', en: 'Fern Fossil', w: 25 },
  { id: 'fossil1', ko: '암모나이트', en: 'Ammonite', w: 20 }, { id: 'fossil6', ko: '삼엽충', en: 'Trilobite', w: 12 },
  { id: 'fossil4', ko: '아기 용 화석', en: 'Baby Dragon Fossil', w: 8 }, { id: 'fossil5', ko: '호박 보석', en: 'Amber Gem', w: 5 },
];
const pickW = list => { let r = Math.random() * list.reduce((s, x) => s + x.w, 0); for (const x of list) if ((r -= x.w) <= 0) return x; return list[0]; };
const nm = x => L(x.ko, x.en);
const CATCH_PER_DAY = 3;
// 간식 설명 (가방에서 누르면 보여줌)
export const SNACK_DESC = {
  yam: ['따끈따끈 달콤한 군고구마. 든든해서 기운이 나요.', 'Warm and sweet. Gives lots of energy.'],
  shellcookie: ['조개 모양 바삭 쿠키. 바닷가 펫들이 좋아해요.', 'A crunchy shell cookie.'],
  apple: ['아삭아삭 빨간 사과. 상큼해요!', 'A crisp red apple.'],
  lemondrop: ['톡 쏘는 레몬 사탕. 기운이 번쩍!', 'A zingy lemon candy.'],
  icecream: ['시원한 아이스크림. 더운 날 최고!', 'Cool ice cream.'],
  potato: ['포슬포슬 찐 감자. 땅에서 캔 간식이에요.', 'A soft steamed potato.'],
  cottoncandy: ['구름처럼 폭신한 솜사탕.', 'Fluffy cotton candy.'],
  stardrop: ['반짝반짝 별사탕. 빛나는 펫들이 좋아해요.', 'Sparkly star candy.'],
  mooncookie: ['달 모양 쿠키. 밤에 먹으면 더 맛있대요.', 'A moon-shaped cookie.'],
  cupcake: ['폭신한 컵케이크. 누구나 좋아해요.', 'A fluffy cupcake everyone likes.'],
  rainbow: ['간식 2개를 섞어 만든 특제 간식! 어떤 펫이든 친밀도가 12점 올라요. (보통 간식 3점, 좋아하는 간식 6점 · 20점마다 하트가 1칸 차요)', 'A special treat made from 2 snacks. +12 friendship for any pet (normal snack 3, favorite 6 · every 20 points fills one heart).'],
};
// 귀한 것일수록 비싸게: 흔함 5 … 무지개·호박 60
export const itemPrice = x => ({ 30: 5, 25: 8, 20: 12, 12: 20, 8: 35, 5: 60 })[x.w] || 10;
export const fishLove = x => ({ 30: 4, 25: 4, 20: 5, 12: 6, 8: 8, 5: 10 })[x.w] || 4; // 물고기 간식 친밀도

// ---------- 돌림판 칸 (사진 위에서부터 시계 방향, 36°씩) ----------
const WHEEL = ['star', 'paw', 'gift', 'egg', 'goldegg', 'coin', 'gift', 'mystery', 'candy', 'star'];
function spinReward(kind) {
  const p = me();
  switch (kind) {
    case 'star': { const n = 20; p.dust += n; return '✨ ' + t(S.res.dustN, { n }); }
    case 'coin': { const n = 40; p.dust += n; return '✨ ' + t(S.res.dustN, { n }); }
    case 'paw': { if (p.partner) { friendship(p.partner, 5); return '💗 ' + L(`${petInfo(p.partner).en}와(과) 친해졌어요!`, `${petInfo(p.partner).en} likes you more!`); } const n = 25; p.dust += n; return '✨ ' + t(S.res.dustN, { n }); }
    case 'gift': { const k = randomSnack(); addSnack(k, 2); return SNACKS[k].emoji + ' ' + SNACKS[k].en + ' ×2'; }
    case 'candy': { const k = p.partner ? favSnack(p.partner) : randomSnack(); addSnack(k, 3); return SNACKS[k].emoji + ' ' + SNACKS[k].en + ' ×3'; }
    case 'egg': { const v = rand(VILLAGES); giveEgg({ el: v.id }); return '🥚 ' + t(S.ui.eggName, { v: v.en }); }
    case 'goldegg': { addSnack('rainbow', 1); const v = rand(VILLAGES); giveEgg({ el: v.id }); return '🥚 ' + t(S.ui.eggName, { v: v.en }) + ' + 🌈'; }
    default: { const n = 15 + Math.floor(Math.random() * 46); p.dust += n; return '🎁 ✨ ' + t(S.res.dustN, { n }); }
  }
}

// ---------- 퀴즈 ----------
const QUIZ_REWARD_PER_DAY = 3;
// 그림자 만들기: 펫 그림의 바탕(가장자리와 이어진 비슷한 색)을 지우고 펫 모양만 진하게 칠함
export function silhouette(pid, size) {
  const box = h('div', { class: 'thumb sil2', style: `width:${size}px;height:${size}px` });
  const cv = h('canvas', { width: 256, height: 256 }); box.append(cv);
  const src = A.petImage(pid); if (!src) return box;
  const im = new Image(); im.crossOrigin = 'anonymous';
  im.onload = () => {
    const N = 256, g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N), px = d.data, bg = new Uint8Array(N * N);
    const at = i => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
    // 가장자리 색들의 평균 = 바탕색
    let sr = 0, sg = 0, sb = 0, n = 0; for (let k = 0; k < N; k++) for (const i of [k, (N - 1) * N + k, k * N, k * N + N - 1]) { const [r, gg, b] = at(i); sr += r; sg += gg; sb += b; n++; }
    const R = sr / n, G = sg / n, B = sb / n, near = i => { const [r, gg, b] = at(i); return Math.abs(r - R) + Math.abs(gg - G) + Math.abs(b - B) < 95 && px[i * 4 + 3] > 0 || px[i * 4 + 3] < 20; };
    const st = []; for (let k = 0; k < N; k++) st.push(k, (N - 1) * N + k, k * N, k * N + N - 1);
    while (st.length) { const i = st.pop(); if (bg[i] || !near(i)) continue; bg[i] = 1; const x = i % N, y = (i / N) | 0; if (x > 0) st.push(i - 1); if (x < N - 1) st.push(i + 1); if (y > 0) st.push(i - N); if (y < N - 1) st.push(i + N); }
    for (let i = 0; i < N * N; i++) { if (bg[i]) { px[i * 4 + 3] = 0; } else { px[i * 4] = 46; px[i * 4 + 1] = 38; px[i * 4 + 2] = 72; px[i * 4 + 3] = 255; } }
    g.putImageData(d, 0, 0);
  };
  im.src = src.startsWith('data:') || src.startsWith('blob:') ? src : encodeURI(src);
  return box;
}
function quizRound() {
  const pool = PETS.filter(p => A.petImage(p.id));
  const mine = pool.filter(p => ownedIds().includes(p.id)); // 문제는 내가 가진 펫에서 (보기 2개는 아무 펫)
  const ans = rand(mine.length ? mine : pool);
  const others = pool.filter(p => p.id !== ans.id).sort(() => Math.random() - 0.5).slice(0, 2);
  return { ans, opts: [ans, ...others].sort(() => Math.random() - 0.5) };
}

// ---------- 여권 빈칸 자리 (그림 안 % 위치) ----------
const PASS_SLOTS = [[18.9, 33.1], [37.5, 32.7], [28.1, 52.1], [18.3, 71.3], [37.5, 71.4], [62.4, 32.6], [81.5, 32.5], [71.9, 52.1], [62.5, 71.6], [82.0, 71.8]]; // 여권 그림 동그라미 가운데 (%) — 그림에서 직접 측정

// =====================================================================
// 화면(UI): ui 객체에 붙는 함수들 (this = ui)
// =====================================================================
export const funUI = {
  // 놀이 모음 판
  openFun() {
    const p = me(), f = pf(p), fam = ff(), d = today();
    const card = (icon, title, sub, fn, badge = false) => h('button', { class: 'fun-card' + (badge ? ' badge-on' : ''), onclick: fn },
      h('div', { class: 'fun-ico' }, icon), h('div', { class: 'fun-title' }, title), sub ? h('div', { class: 'fun-sub' }, sub) : null);
    const stamps = Object.keys(f.stamps).length;
    const unread = fam.mail.filter(m => m.to === state.profile && !m.read).length;
    const dad = fam.dadBox && !fam.dadBox.found ? fam.dadBox : null;
    const fishN = Object.keys(f.fish).length + Object.keys(f.fossil).length + Object.keys(f.gems || {}).length + Object.keys(f.bugs || {}).length;
    const body = h('div', {},
      dad ? h('button', { class: 'dad-banner', onclick: () => this.openDadNote(dad, false) }, '🎁 ' + t(L('아빠의 깜짝 상자가 {v}에 숨어 있어요! (쪽지 보기)', 'Dad hid a surprise box in {v}! (read note)'), { v: t(S.vname, { v: VILLAGE_BY_ID[dad.vid]?.en || '' }) })) : null,
      h('div', { class: 'coop-box' }, h('b', {}, '👫 ' + L('서아·서빈 함께 하는 놀이', 'Play together')), ...coopSummary().map(x => h('div', {}, x))),
      h('div', { class: 'fun-grid' },
        card(img('wheel', 'fun-pic'), L('행운 돌림판', 'Lucky Wheel'), f.spinDay === d ? L('내일 또 돌려요', 'Come back tomorrow') : L('오늘 한 번 무료!', 'One free spin today!'), () => this.openWheel(), f.spinDay !== d),
        card(img('quiz_bg', 'fun-pic wide'), L('실루엣 퀴즈', 'Shadow Quiz'), (f.quizDay === d && (f.quizQ ?? f.quizN) >= QUIZ_REWARD_PER_DAY ? L('오늘 끝! 내일 또', 'Done for today') : t(L('오늘 {n}/{m}문제', 'Today {n}/{m}'), { n: f.quizDay === d ? (f.quizQ ?? f.quizN) : 0, m: QUIZ_REWARD_PER_DAY })), () => this.openQuiz()),
        card(img('passport', 'fun-pic wide'), L('스탬프 여권', 'Stamp Passport'), `${stamps}/10`, () => this.openPassport()),
        card(img('stamp_snack', 'fun-pic'), L('간식 섞기', 'Snack Mixer'), '🌈 ×' + (p.snacks.rainbow || 0), () => this.openMix()),
        card(img('fish4', 'fun-pic'), L('낚시·곤충·화석·보석 수집함', 'Fish, Bugs, Fossils & Gems'), `${fishN}/26`, () => this.openCollection()),
        card(img('sticker3', 'fun-pic'), L('우체통', 'Mailbox'), unread ? t(L('새 편지 {n}통!', '{n} new!'), { n: unread }) : L('남매에게 편지 보내기', 'Send a sticker'), () => this.openMailbox(), unread > 0),
        card(img('flag' + fam.flag.bg, 'fun-pic'), L('우리 깃발', 'Our Flag'), L('서아는 무늬, 서빈이는 스티커', 'Seoah: pattern, Seobin: sticker'), () => this.openFlag()),
        card('🏁', L('펫 달리기 시합', 'Pet Race'), t(L('오늘 {n}/{m}번', 'Today {n}/{m}'), { n: f.raceDay === d ? (f.raceN || 0) : 0, m: 3 }), () => this.openRace(), f.raceDay !== d),
        card('🚂', L('펫 기차놀이', 'Pet Parade'), f.train ? L('켜짐 — 우리 팀이 줄줄이!', 'On — your team follows!') : L('꺼짐', 'Off'), () => { f.train = !f.train; save(); this.toast(f.train ? '🚂 ' + L('우리 팀이 줄줄이 따라와요!', 'Your team follows in a line!') : '🚂 ' + L('기차놀이 끝!', 'Parade off'), 2200); engine?.current?.setupTrain?.(); this.openFun(); }, f.train)));
    this.open('🎪 ' + L('놀이', 'Fun'), body, { wide: true, color: 'pink' });
  },

  // ---------- 행운 돌림판 ----------
  openWheel() {
    const f = pf(), d = today();
    const wheel = img('wheel', 'wheel-img');
    const out = h('div', { class: 'wheel-out' }, f.spinDay === d ? L('오늘은 이미 돌렸어요. 내일 또 만나요!', 'Already spun today. See you tomorrow!') : '');
    const btn = h('button', { class: 'btn big', disabled: f.spinDay === d ? '' : null, onclick: () => {
      if (pf().spinDay === today()) return;
      btn.disabled = true;
      const r = Math.random(); // 꽝 없음: 알 8%, 황금알 4%
      const kind = r < 0.04 ? 'goldegg' : r < 0.12 ? 'egg' : rand(['star', 'paw', 'gift', 'coin', 'mystery', 'candy', 'star', 'gift']);
      const idxs = WHEEL.map((k, i) => (k === kind ? i : -1)).filter(i => i >= 0), k = rand(idxs);
      const turn = 360 * 5 + (360 - (k * 36 + 18)) + (Math.random() - 0.5) * 20;
      wheel.style.transition = 'transform 4.2s cubic-bezier(.12,.75,.15,1)'; wheel.style.transform = `rotate(${turn}deg)`;
      sfx.whoosh?.();
      let ticks = 0; const tk = setInterval(() => { if (++ticks > 24) clearInterval(tk); sfx.pop?.(); }, 150);
      setTimeout(() => {
        pf().spinDay = today(); const what = spinReward(kind); save(); this.refreshHud(); sfx.coin(); this.flash?.();
        out.textContent = '🎉 ' + what;
      }, 4300);
    } }, '🎡 ' + L('돌리기!', 'Spin!'));
    this.open('🎡 ' + L('행운 돌림판', 'Lucky Wheel'), h('div', { class: 'center' },
      h('div', { class: 'wheel-box' }, wheel, h('div', { class: 'wheel-pin' }, '▼')),
      h('p', {}, L('꽝은 없어요! 하루에 한 번 돌릴 수 있어요.', 'No losing! One spin a day.')), btn, out), { color: 'pink' });
  },

  // ---------- 실루엣 퀴즈 ----------
  openQuiz() {
    const f = pf(), d = today();
    if (f.quizDay !== d) { f.quizDay = d; f.quizN = 0; f.quizQ = 0; }
    f.quizQ ??= f.quizN;
    if (f.quizQ >= QUIZ_REWARD_PER_DAY) { // 오늘 퀴즈 끝: 결과 보여주고 마침
      const all = f.quizN >= QUIZ_REWARD_PER_DAY;
      this.open('❓ ' + L('실루엣 퀴즈', 'Shadow Quiz'), h('div', { class: 'quiz-stage', style: funImg('quiz_bg') ? `background-image:url("${funImg('quiz_bg')}")` : '' },
        h('div', { class: 'quiz-board quiz-end' }, h('div', { class: 'qe-big' }, all ? '🏆' : '🎉'),
          h('div', { class: 'qe-title' }, all ? L('다 맞혔어요! 성공!', 'All correct! You did it!') : L('오늘 퀴즈 끝!', "Today's quiz is done!")),
          h('div', { class: 'quiz-msg' }, t(L('{m}문제 중 {n}개 맞혔어요 · 별가루 +{d}', '{n} of {m} correct · +{d} star dust'), { n: f.quizN, m: QUIZ_REWARD_PER_DAY, d: f.quizN * 10 })),
          h('div', { class: 'quiz-note' }, L('내일 새 문제가 나와요!', 'New questions tomorrow!'))),
        h('button', { class: 'btn pink', onclick: () => this.openFun() }, L('놀이로 돌아가기', 'Back to Fun'))), { wide: true, color: 'green' });
      return;
    }
    const { ans, opts } = quizRound();
    const pic = h('div', { class: 'quiz-pic' }, silhouette(ans.id, 220));
    const msg = h('div', { class: 'quiz-msg' }, L('누구의 그림자일까요?', 'Whose shadow is this?'));
    let done = false;
    const btns = opts.map(o => h('button', { class: 'btn quiz-opt', onclick: e => {
      if (done) return; done = true;
      const ok = o.id === ans.id;
      pic.replaceChildren(petThumb(ans.id, { size: 220 }));
      btns.forEach(b => b.classList.add('off')); e.currentTarget.classList.add(ok ? 'right' : 'wrong');
      btns[opts.indexOf(ans)].classList.add('right');
      const ff2 = pf(); ff2.quizQ = (ff2.quizQ || 0) + 1;
      if (ff2.quizQ >= QUIZ_REWARD_PER_DAY) next.textContent = L('결과 보기 🏆', 'See results 🏆');
      if (ok) {
        sfx.coin(); let extra = '';
        if (ff2.quizN < QUIZ_REWARD_PER_DAY) { ff2.quizN++; me().dust += 10; extra = ' ✨+10'; }
        msg.textContent = '🎉 ' + L('정답! ', 'Correct! ') + ans.en + extra;
      } else { sfx.error?.(); msg.textContent = '😊 ' + t(L('정답은 {p}였어요!', 'It was {p}!'), { p: ans.en }); }
      save(); this.refreshHud();
      next.style.display = '';
    } }, o.en));
    const next = h('button', { class: 'btn pink', style: 'display:none', onclick: () => this.openQuiz() }, L('다음 문제 ➜', 'Next ➜'));
    this.open('❓ ' + L('실루엣 퀴즈', 'Shadow Quiz'), h('div', { class: 'quiz-stage', style: funImg('quiz_bg') ? `background-image:url("${funImg('quiz_bg')}")` : '' },
      h('div', { class: 'quiz-board' }, pic, msg), h('div', { class: 'quiz-opts' }, ...btns), next,
      h('div', { class: 'quiz-note' }, t(L('{q}번째 문제 / {m}문제', 'Question {q} of {m}'), { q: (f.quizQ || 0) + 1, m: QUIZ_REWARD_PER_DAY }))), { wide: true, color: 'green' });
  },

  // ---------- 스탬프 여권 ----------
  openPassport(justStamped = null) {
    const f = pf();
    const book = h('div', { class: 'passport', style: funImg('passport') ? `background-image:url("${funImg('passport')}")` : '' },
      ...VILLAGES.map((v, i) => { const [x, y] = PASS_SLOTS[i]; const got = f.stamps[v.id];
        return h('div', { class: 'pslot' + (got ? ' got' : '') + (justStamped === v.id ? ' thump' : ''), style: `left:${x}%;top:${y}%` },
          got ? img('stamp_' + v.id, 'pstamp') : h('span', { class: 'pname' }, t(S.vname, { v: v.en }))); }));
    const n = Object.keys(f.stamps).length;
    this.open('📒 ' + L('스탬프 여권', 'Stamp Passport') + ` (${n}/10)`, h('div', { class: 'center' }, book,
      h('p', {}, n >= 10 ? '🏆 ' + L('10개 마을 도장을 다 모았어요! 대단해요!', 'All 10 stamps! Amazing!') : L('마을마다 있는 📒 도장대에서 도장을 찍어요. 10개를 모으면 큰 선물! (여권은 매주 월요일에 새로 시작해요)', 'Find the 📒 stamp stand in each village. Collect all 10 for a big prize! (A new passport every Monday)'))), { wide: true, color: 'orange' });
  },
  stampVillage(vid) {
    const f = pf();
    if (f.stamps[vid]) { this.openPassport(); return; }
    f.stamps[vid] = today(); sfx.pop?.(); setTimeout(() => sfx.coin(), 300);
    let bonus = '';
    if (Object.keys(f.stamps).length >= 10 && !f.stampDone) { f.stampDone = true; me().dust += 300; giveEgg({ el: rand(VILLAGES).id }); addSnack('rainbow', 2); bonus = '🏆 ' + L('여권 완성! ✨300 + 알 + 🌈×2', 'Passport complete! ✨300 + egg + 🌈×2'); }
    else { me().dust += 15; }
    save(); this.refreshHud();
    this.openPassport(vid);
    this.toast(bonus || '📒 ' + t(L('{v} 도장 쾅! ✨+15', '{v} stamp! ✨+15'), { v: t(S.vname, { v: VILLAGE_BY_ID[vid].en }) }), 3500);
  },

  // ---------- 간식 섞기 ----------
  openMix(sel = [], made = false) {
    const p = me();
    const left = k => (p.snacks[k] || 0) - sel.filter(x => x === k).length;
    const pick = k => { if (sel.length >= 2 || left(k) <= 0) return; this.openMix([...sel, k]); };
    const bowl = h('div', { class: 'mix-bowl' }, ...[0, 1].map(i => h('div', { class: 'mix-slot' }, sel[i] ? snackImg(sel[i]) : '?')), h('div', { class: 'mix-arrow' }, '➜'), h('div', { class: 'mix-slot result' }, snackImg('rainbow')));
    const go = h('button', { class: 'btn big pink', disabled: sel.length < 2 ? '' : null, onclick: () => {
      for (const k of sel) p.snacks[k]--; addSnack('rainbow', 1); save(); sfx.coin();
      this.openMix([], true);
    } }, '🥣 ' + L('섞기!', 'Mix!'));
    const banner = made ? h('div', { class: 'mix-made' }, snackImg('rainbow'), h('div', {}, h('b', {}, '🎉 ' + L('무지개 간식이 만들어졌어요!', 'You made a Rainbow Treat!')),
      h('div', {}, t(L('놀이터에서 펫에게 주면 하트가 듬뿍! (가진 개수 {n}개)', 'Feed it at the playground for lots of hearts! (You have {n})'), { n: p.snacks.rainbow || 0 })))) : null;
    this.open('🌈 ' + L('간식 섞기', 'Snack Mixer'), h('div', { class: 'center' }, banner,
      h('p', {}, L('간식 2개를 골라 섞으면 특제 무지개 간식이 돼요! (놀이터에서 먹이면 하트가 듬뿍)', 'Pick any 2 snacks to make a Rainbow Treat! (feed it at the playground for lots of hearts)')),
      bowl, h('div', { class: 'row center-row' }, go, sel.length ? h('button', { class: 'btn gray', onclick: () => this.openMix() }, L('다시 고르기', 'Reset')) : null),
      h('div', { class: 'grid' }, ...Object.entries(SNACKS).filter(([k]) => k !== 'rainbow').map(([k, s]) => h('button', { class: 'cell', disabled: left(k) <= 0 ? '' : null, onclick: () => pick(k) }, snackImg(k), h('div', { class: 'cname' }, s.en), h('div', { class: 'cname' }, '×' + left(k))))),
      h('p', { class: 'small' }, '🌈 ' + L('가진 무지개 간식', 'Rainbow Treats') + ': ' + (p.snacks.rainbow || 0))), { wide: true, color: 'pink' });
  },

  // ---------- 낚시·화석 수집함 ----------
  openCollection() {
    const f = pf(); f.seen ||= {};
    const sell = (kind, x) => { const coll = kind === 'fish' ? f.fish : kind === 'bugs' ? f.bugs : f.fossil; if (!coll[x.id]) return; coll[x.id]--; f.seen[x.id] = 1; const p = me(); p.dust += itemPrice(x); save(); sfx.coin(); this.toast('⭐ +' + itemPrice(x)); this.refreshHud(); this.openCollection(); };
    const grid = (kind, list, have) => h('div', { class: 'grid coll' }, ...list.map(x => { const known = have[x.id] || f.seen[x.id];
      return h('div', { class: 'cell' + (known ? '' : ' none') }, img(x.id, 'coll-pic'), h('div', { class: 'cname' }, known ? nm(x) : '???'), h('div', { class: 'cname' }, known ? '×' + (have[x.id] || 0) : ''),
        have[x.id] ? h('button', { class: 'btn tiny gold', onclick: () => sell(kind, x) }, t(L('⭐{n} 팔기', 'Sell ⭐{n}'), { n: itemPrice(x) })) : null); }));
    const count = (list, have) => list.filter(x => have[x.id] || f.seen[x.id]).length;
    this.open('🐟 ' + L('낚시·곤충·화석·보석 수집함', 'Fish, Bugs, Fossils & Gems'), h('div', {},
      h('h3', {}, '🎣 ' + L('물마을 낚시', 'Water Village fishing') + ` (${count(FISH, f.fish)}/6)`), grid('fish', FISH, f.fish),
      h('p', { class: 'small' }, L('🐟 물고기는 놀이터에서 펫에게 간식으로 줄 수 있어요 (친밀도 쑥!). 남으면 별가루로 팔아도 돼요.', '🐟 Feed fish to pets at the playground for big friendship! Or sell extras for star dust.')),
      h('h3', {}, '🦋 ' + L('풀마을 곤충', 'Grass Village bugs') + ` (${count(BUGS, f.bugs ||= {})}/6)`), grid('bugs', BUGS, f.bugs),
      h('p', { class: 'small' }, t(L('🦋 풀마을에서 잠자리채로 곤충을 잡아요 (하루 {n}마리). 반짝이는 황금 나비는 아주 가끔 나타나요!', '🦋 Catch bugs with a net in Grass Village ({n} a day). The golden butterfly shows up only rarely!'), { n: BUG_PER_DAY })),
      h('h3', {}, '💎 ' + L('광산 보석', 'Mine gems') + ` (${GEMS.filter(g => (f.gems || {})[g.id] || f.seen[g.id]).length}/${GEMS.length})`),
      h('div', { class: 'grid coll' }, ...GEMS.map(g => { const n = (f.gems || {})[g.id] || 0, known = n || f.seen[g.id];
        return h('div', { class: 'cell' + (known ? '' : ' none') }, h('img', { class: 'coll-pic', src: encodeURI(mineImg(g.id) || ''), alt: '' }), h('div', { class: 'cname' }, known ? gemName(g) : '???'), h('div', { class: 'cname' }, known ? '×' + n : ''),
          n ? h('button', { class: 'btn tiny gold', onclick: () => { f.gems[g.id]--; f.seen[g.id] = 1; me().dust += gemPrice(g); save(); sfx.coin(); this.toast('⭐ +' + gemPrice(g)); this.refreshHud(); this.openCollection(); } }, t(L('⭐{n} 팔기', 'Sell ⭐{n}'), { n: gemPrice(g) })) : null); })),
      h('p', { class: 'small' }, L('땅마을 ⛏️ 광산에 들어가 광석을 캐면 보석이 나와요!', 'Mine ores in the Earth Village mine to find gems!')),
      h('h3', {}, '⛏️ ' + L('땅마을 화석', 'Earth Village fossils') + ` (${count(FOSSILS, f.fossil)}/6)`), grid('fossil', FOSSILS, f.fossil),
      h('p', { class: 'small' }, L('물마을의 🎣 낚시터, 땅마을의 ⛏️ 반짝이는 흙더미를 찾아보세요! 귀한 것일수록 비싸게 팔려요.', 'Find the 🎣 fishing spot in Water Village and ⛏️ sparkly dirt in Earth Village! Rarer finds sell for more.'))), { wide: true, color: 'blue' });
  },

  /** 한 번 누르기 놀이: 움직이는 표시가 초록 칸에 왔을 때 누르기 (3번 놓쳐도 하나는 꼭 줌) */
  timingGame({ title, icon, hint, onDone }) {
    let pos = 0, dir = 1, alive = true, tries = 0, raf = 0;
    const zoneW = 26, zone = 15 + Math.random() * (100 - zoneW - 30);
    const mark = h('div', { class: 'tg-mark' }), bar = h('div', { class: 'tg-bar' }, h('div', { class: 'tg-zone', style: `left:${zone}%;width:${zoneW}%` }), mark);
    const msg = h('div', { class: 'tg-msg' }, hint);
    const finish = good => { alive = false; cancelAnimationFrame(raf); removeEventListener('keydown', key); this.close(true); onDone(good); };
    const press = () => {
      if (!alive) return;
      if (pos >= zone && pos <= zone + zoneW) { sfx.coin(); finish(true); return; }
      tries++; sfx.error?.();
      if (tries >= 3) { msg.textContent = L('괜찮아요! 그래도 하나 잡았어요 😊', 'That\'s okay! You still got one 😊'); setTimeout(() => finish(false), 900); alive = false; }
      else msg.textContent = t(L('아쉬워요! 다시 한 번 ({n}번 남음)', 'So close! Try again ({n} left)'), { n: 3 - tries });
    };
    const key = e => { if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); press(); } };
    addEventListener('keydown', key);
    let last = performance.now();
    const tick = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; pos += dir * dt * 70; if (pos > 100) { pos = 100; dir = -1; } if (pos < 0) { pos = 0; dir = 1; } mark.style.left = pos + '%'; if (alive) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    this.open(icon + ' ' + title, h('div', { class: 'center tg' }, h('div', { class: 'tg-icon' }, icon), msg, bar, h('button', { class: 'btn big', onclick: press }, L('지금!', 'Now!'))), { onClose: () => { alive = false; cancelAnimationFrame(raf); removeEventListener('keydown', key); } });
  },
  goFish() {
    const f = pf(), d = today();
    if (f.catchDay !== d) { f.catchDay = d; f.catchN = 0; }
    if (f.catchN >= CATCH_PER_DAY) { this.toast('🎣 ' + L('오늘은 물고기들이 쉬어요. 내일 또 와요!', 'The fish are resting. Come back tomorrow!'), 3000); return; }
    this.timingGame({ title: L('낚시하기', 'Fishing'), icon: '🎣', hint: L('찌가 초록 칸에 오면 "지금!"', 'Press "Now!" in the green zone'), onDone: good => {
      const fish = good ? pickW(FISH) : FISH[0]; this.gotItem(fish, 'fish');
    } });
  },
  digFossil(onDug) {
    this.timingGame({ title: L('화석 캐기', 'Fossil Dig'), icon: '⛏️', hint: L('삽이 초록 칸에 오면 "지금!"', 'Press "Now!" in the green zone'), onDone: good => {
      const fos = good ? pickW(FOSSILS) : FOSSILS[0]; this.gotItem(fos, 'fossil'); onDug?.();
    } });
  },
  gotBug(x) {
    const f = pf(); f.bugs ||= {}; const isNew = !f.bugs[x.id] && !(f.seen || {})[x.id];
    if (f.bugDay !== today()) { f.bugDay = today(); f.bugN = 0; }
    f.bugs[x.id] = (f.bugs[x.id] || 0) + 1; f.bugN = (f.bugN || 0) + 1;
    const dust = 5 + (isNew ? 20 : 0) + (x.rare ? 30 : 0); me().dust += dust; save(); this.refreshHud();
    this.open((x.rare ? '🌟 ' : isNew ? '🆕 ' : '🎉 ') + bugName(x), h('div', { class: 'center' }, img(x.id, 'got-pic'),
      h('p', { class: 'big' }, (x.rare ? L('와! 황금 나비예요! ', 'Wow, a golden butterfly! ') : isNew ? L('처음 잡았어요! ', 'First one! ') : '') + '✨+' + dust),
      h('p', {}, f.bugN >= BUG_PER_DAY ? '🦋 ' + L('오늘 곤충 채집은 끝! 내일 또 와요.', 'No more bug catching today!') : t(L('🦋 오늘 더 잡을 수 있어요: {n}마리', '🦋 Bugs left today: {n}'), { n: BUG_PER_DAY - f.bugN })),
      h('p', { class: 'small' }, L('수집함에서 별가루로 바꿀 수 있어요.', 'You can trade them for star dust in the collection.')),
      h('button', { class: 'btn', onclick: () => this.close() }, L('좋아!', 'Yay!'))), { color: 'green' });
  },
  gotItem(x, kind) {
    const f = pf(), coll = kind === 'fish' ? f.fish : f.fossil, isNew = !coll[x.id];
    coll[x.id] = (coll[x.id] || 0) + 1; if (kind === 'fish') f.catchN++;
    const dust = 5 + (isNew ? 20 : 0); me().dust += dust; save(); this.refreshHud();
    this.open((isNew ? '🆕 ' : '🎉 ') + nm(x), h('div', { class: 'center' }, img(x.id, 'got-pic'), h('p', { class: 'big' }, (isNew ? L('처음 찾았어요! ', 'First one! ') : '') + '✨+' + dust),
      kind === 'fish' ? h('p', {}, f.catchN >= CATCH_PER_DAY ? '🎣 ' + L('오늘 낚시는 끝! 내일 또 와요.', 'No more fishing today!') : t(L('🎣 오늘 남은 낚시: {n}번', '🎣 Fishing left today: {n}'), { n: CATCH_PER_DAY - f.catchN })) : null,
      h('button', { class: 'btn', onclick: () => this.close() }, L('좋아!', 'Yay!'))), { color: 'blue' });
  },

  // ---------- 우체통 ----------
  openMailbox(owner = state.profile) {
    const fam = ff();
    if (owner !== state.profile && !(state.together && owner === state.p2)) { this.sendMail(owner); return; }
    const mine = fam.mail.filter(m => m.to === owner).slice(-30).reverse();
    let gotSnacks = 0;
    for (const m of mine) if (!m.read) { m.read = 1; if (m.snack) { addSnack(m.snack, 1, owner); gotSnacks++; } }
    if (mine.length) save('family', owner);
    const other = owner === 'seoah' ? 'seobin' : 'seoah';
    this.open('📮 ' + t(L('{n}의 우체통', "{n}'s mailbox"), { n: pname(owner) }), h('div', {},
      gotSnacks ? h('p', { class: 'center' }, '🍬 ' + t(L('선물 간식 {n}개를 받았어요!', 'You got {n} snack gifts!'), { n: gotSnacks })) : null,
      mine.length ? h('div', { class: 'mail-list' }, ...mine.map(m => h('div', { class: 'mail' }, img('sticker' + m.sticker, 'mail-sticker'),
        h('div', {}, h('b', {}, pname(m.from)), h('div', { class: 'small' }, new Date(m.t).toLocaleDateString()), m.snack ? h('div', {}, '🎁 ', snackImg(m.snack, 'inline'), ' ' + SNACKS[m.snack].en) : null))))
        : h('p', { class: 'center' }, L('아직 편지가 없어요.', 'No mail yet.')),
      h('div', { class: 'center' }, h('button', { class: 'btn pink', onclick: () => this.sendMail(other) }, '💌 ' + t(L('{n}에게 보내기', 'Send to {n}'), { n: pname(other) })))), { wide: true, color: 'pink' });
  },
  sendMail(to, sticker = null, snack = null) {
    const from = state.together && to === state.profile ? state.p2 : state.profile;
    const p = P(from);
    const body = h('div', {},
      h('h3', {}, '1. ' + L('스티커 고르기', 'Pick a sticker')),
      h('div', { class: 'sticker-row' }, ...[1, 2, 3, 4, 5, 6].map(i => h('button', { class: 'stk' + (sticker === i ? ' on' : ''), onclick: () => this.sendMail(to, i, snack) }, img('sticker' + i, 'stk-pic')))),
      h('h3', {}, '2. ' + L('간식도 같이 보낼까요? (선택)', 'Add a snack? (optional)')),
      h('div', { class: 'grid small-grid' }, ...Object.keys(SNACKS).filter(k => (p.snacks[k] || 0) > 0).map(k => h('button', { class: 'cell' + (snack === k ? ' on' : ''), onclick: () => this.sendMail(to, sticker, snack === k ? null : k) }, snackImg(k), h('div', { class: 'cname' }, '×' + p.snacks[k])))),
      h('div', { class: 'center' }, h('button', { class: 'btn big pink', disabled: sticker ? null : '', onclick: () => {
        if (snack) { if (!p.snacks[snack]) return; p.snacks[snack]--; }
        ff().mail.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), from, to, sticker, snack, t: Date.now() });
        if (ff().mail.length > 60) ff().mail.splice(0, ff().mail.length - 60);
        save('family', from); sfx.coin(); this.close();
        this.toast('💌 ' + t(L('{n}에게 편지를 보냈어요!', 'Sent to {n}!'), { n: pname(to) }), 2800);
        engine?.current?.refreshMailFlags?.();
      } }, '📮 ' + L('보내기', 'Send'))));
    this.open('💌 ' + t(L('{n}에게 편지', 'Mail to {n}'), { n: pname(to) }), body, { wide: true, color: 'pink' });
  },

  // ---------- 우리 깃발 ----------
  openFlag() {
    const fl = ff().flag;
    const canBg = state.profile === 'seoah' || state.together || !['seoah', 'seobin'].includes(state.profile);
    const canEm = state.profile === 'seobin' || state.together || !['seoah', 'seobin'].includes(state.profile);
    const set = (k, v) => { ff().flag[k] = v; save('family'); sfx.pop?.(); engine?.current?.refreshFlag?.(); this.openFlag(); };
    this.open('🚩 ' + L('우리 깃발', 'Our Flag'), h('div', { class: 'center' },
      h('div', { class: 'flag-preview' }, img('flag' + fl.bg, 'flag-bg'), img('emblem' + fl.emblem, 'flag-em')),
      h('h3', {}, '👧 ' + L('서아: 바탕 무늬', 'Seoah: pattern') + (canBg ? '' : ' 🔒')),
      h('div', { class: 'sticker-row' }, ...[1, 2, 3, 4, 5, 6].map(i => h('button', { class: 'stk' + (fl.bg === i ? ' on' : ''), disabled: canBg ? null : '', onclick: () => set('bg', i) }, img('flag' + i, 'stk-pic')))),
      h('h3', {}, '👦 ' + L('서빈: 가운데 스티커', 'Seobin: sticker') + (canEm ? '' : ' 🔒')),
      h('div', { class: 'sticker-row' }, ...[1, 2, 3, 4, 5, 6].map(i => h('button', { class: 'stk' + (fl.emblem === i ? ' on' : ''), disabled: canEm ? null : '', onclick: () => set('emblem', i) }, img('emblem' + i, 'stk-pic')))),
      h('p', { class: 'small' }, L('둘이 고른 깃발이 광장 케이크 받침대 옆에 펄럭여요!', 'Your flag waves next to the plaza cake stand!'))), { wide: true, color: 'green' });
  },

  // ---------- 아빠 깜짝 상자 ----------
  openDadNote(box, found) {
    const note = h('div', { class: 'dad-note', style: funImg('note') ? `background-image:url("${funImg('note')}")` : '' },
      h('div', { class: 'dad-text' }, box.note || L('아빠가 숨겨 둔 상자를 찾아보렴!', 'Find the box Dad hid!')));
    this.open(found ? '🎉 ' + L('아빠의 깜짝 상자를 찾았어요!', 'You found Dad\'s surprise!') : '✉️ ' + L('아빠의 쪽지', 'Note from Dad'), h('div', { class: 'center' }, note,
      found ? h('p', { class: 'big' }, found) : h('p', {}, '🗺️ ' + t(L('{v} 어딘가에 숨어 있어요!', 'Somewhere in {v}!'), { v: t(S.vname, { v: VILLAGE_BY_ID[box.vid]?.en || '' }) }))), { color: 'orange' });
  },
  dadBoxEditor() {
    const fam = ff(), cur = fam.dadBox;
    const sel = h('select', { class: 'inp' }, ...VILLAGES.map(v => h('option', { value: v.id }, t(S.vname, { v: v.en }))));
    const rw = h('select', { class: 'inp' }, h('option', { value: 'dust' }, '✨ ' + L('별가루 100', 'Stardust 100')), h('option', { value: 'egg' }, '🥚 ' + L('알 1개', '1 egg')), h('option', { value: 'snack' }, '🌈 ' + L('무지개 간식 3개', '3 Rainbow Treats')));
    const ta = h('textarea', { class: 'inp', rows: 3, maxlength: 120, placeholder: L('예: 불마을 큰 나무 뒤를 찾아봐!', 'e.g. Look behind the big tree!') });
    // 지도를 눌러 숨길 자리 정하기 (안 누르면 마을 아무 곳)
    const pos = { u: null, v: null };
    const pin = h('div', { class: 'vdot dadpin', style: 'display:none' }, '🎁');
    const map = h('div', { class: 'vmap dad-map', style: `background-image:url("${villageMapImage(sel.value)}")`, onclick: e => {
      const r = map.getBoundingClientRect(); pos.u = +((e.clientX - r.left) / r.width * 100).toFixed(1); pos.v = +((e.clientY - r.top) / r.height * 100).toFixed(1);
      pin.style.display = ''; pin.style.left = pos.u + '%'; pin.style.top = pos.v + '%'; hint.textContent = '🎁 ' + L('여기에 숨겨요! (다른 곳을 누르면 옮겨져요)', 'Hiding here! (tap elsewhere to move)'); } }, pin);
    const hint = h('p', { class: 'small center' }, '👆 ' + L('지도를 눌러 상자를 숨길 자리를 정해요. 안 누르면 마을 아무 곳에 숨겨져요.', 'Tap the map to choose the spot. If you skip, it goes somewhere random.'));
    sel.onchange = () => { map.style.backgroundImage = `url("${villageMapImage(sel.value)}")`; pos.u = pos.v = null; pin.style.display = 'none'; };
    return h('div', { class: 'box' }, h('h3', {}, '🎁 ' + L('아빠의 깜짝 상자', "Dad's surprise box")),
      cur ? h('p', {}, (cur.found ? '✅ ' + t(L('{n}이(가) 찾았어요!', '{n} found it!'), { n: pname(cur.found.by) }) : '⏳ ' + t(L('{v}에 숨겨져 있어요 (아직 못 찾음)', 'Hidden in {v} (not found yet)'), { v: t(S.vname, { v: VILLAGE_BY_ID[cur.vid]?.en }) })) + ' — “' + (cur.note || '') + '”') : null,
      h('div', { class: 'row wrap' }, sel, rw), map, hint, ta,
      h('div', { class: 'row' }, h('button', { class: 'btn pink', onclick: () => {
        ff().dadBox = { id: Date.now().toString(36), vid: sel.value, u: pos.u, v: pos.v, note: ta.value.trim().slice(0, 120), reward: rw.value, found: null };
        save('family'); this.toast('🎁 ' + L('상자를 숨겼어요! 아이들 놀이판에 쪽지가 보여요.', 'Box hidden! The note shows in the Fun menu.'), 3500); this.parentPanel?.('give');
      } }, '🎁 ' + L('숨기기', 'Hide it')), cur ? h('button', { class: 'btn gray', onclick: () => { ff().dadBox = null; save('family'); this.parentPanel?.('give'); } }, L('치우기', 'Remove')) : null));
  },

  // ---------- 간식 가게 (간식마을) ----------
  openSnackShop() {
    const p = me(), f = pf(), d = today(), left = f.snackDay === d ? SNACK_PICKS - (f.snackPicked || []).length : SNACK_PICKS;
    this.open('🍭 ' + L('간식 가게', 'Snack Shop') + ` (⭐ ${p.dust})`, h('div', {},
      h('p', { class: 'center' }, t(L('간식 하나에 ⭐{n}이에요. 간식마을 곳곳에 떨어진 간식은 공짜! (오늘 남은 간식 {m}개)', 'Each snack costs ⭐{n}. Snacks lying around the village are free! ({m} left today)'), { n: SNACK_PRICE, m: left })),
      h('div', { class: 'grid' }, ...Object.entries(SNACKS).filter(([k, s]) => !s.special).map(([k, s]) => h('div', { class: 'cell shop' }, snackImg(k), h('div', { class: 'cname' }, s.en), h('div', { class: 'cname small' }, t(S.ui.have, { n: p.snacks[k] || 0 })),
        h('button', { class: 'btn tiny gold', onclick: () => { if (p.dust < SNACK_PRICE) return this.toast(L('별가루가 모자라요!', 'Not enough stardust!')); p.dust -= SNACK_PRICE; addSnack(k, 1); sfx.coin(); this.refreshHud(); this.openSnackShop(); } }, '⭐ ' + SNACK_PRICE))))), { wide: true, color: 'pink' });
  },

  // ---------- 우리 가족 나무 ----------
  openFamilyTree() {
    const kids = ['seoah', 'seobin'], fam = ff();
    const col = pid => { const p = P(pid), f = p.fun || {}, owned = ownedIds(pid);
      const best = Object.values(p.dex || {}).filter(r => r?.bestie).length;
      const row = (e, a, b) => h('div', { class: 'ft-row' }, h('span', {}, e + ' ' + a), h('b', {}, b));
      return h('div', { class: 'ft-col' }, h('div', { class: 'ft-name' }, pname(pid)),
        row('🐾', L('모은 펫', 'Pets'), owned.length), row('💗', L('단짝 펫', 'Besties'), best), row('📒', L('여권 도장', 'Stamps'), Object.keys(f.stamps || {}).length + '/10'),
        row('🐟', L('잡은 물고기', 'Fish'), Object.values(f.fish || {}).reduce((a, b) => a + b, 0)), row('🦴', L('캔 화석', 'Fossils'), Object.values(f.fossil || {}).reduce((a, b) => a + b, 0)),
        row('🦄', L('탈것', 'Rides'), (p.rides || []).length), row('✨', L('별가루', 'Stardust'), p.dust || 0)); };
    this.open('🌳 ' + L('우리 가족 나무', 'Our Family Tree'), h('div', { class: 'center' },
      h('p', {}, L('서아와 서빈이가 함께 키워 가는 나무예요. 모을수록 광장의 나무가 진짜로 커져요!', 'A tree that really grows on the plaza as Seoah and Seobin collect!')),
      (() => { const tl = treeLevel(); return h('div', { class: 'ft-level' }, h('b', {}, '🌱 ' + L('나무 레벨', 'Tree level') + ' ' + tl.lv + ' / 10'),
        h('div', { class: 'ft-bar' }, h('i', { style: `width:${tl.pct}%` })),
        h('small', {}, tl.lv >= 10 ? L('최고로 자랐어요! 🎉', 'Fully grown! 🎉') : t(L('다음 레벨까지 {n}점 · 펫 1점, 도장 2점, 단짝·탈것 3점, 새 물고기·화석 1점', '{n} points to next level · pet 1, stamp 2, bestie/ride 3, new fish/fossil 1'), { n: tl.next }))); })(),
      h('div', { class: 'ft-cols' }, ...kids.map(col)),
      h('p', { class: 'small' }, '🌟 ' + t(L('가족 별 {n}/5 · 함께 보낸 편지 {m}통', 'Family stars {n}/5 · letters {m}'), { n: F().coopN || 0, m: (fam.mail || []).length }))), { wide: true, color: 'green' });
  },

  // ---------- 사진 액자 (집) ----------
  openFrames(owner = state.profile) {
    const p = P(owner); p.house.frames ||= [];
    const fr = p.house.frames;
    const slot = i => { const x = fr[i];
      return h('button', { class: 'frame-slot', onclick: () => this.pickFramePhoto(owner, i) },
        h('div', { class: 'frame-mini' }, x ? h('img', { class: 'fm-photo', src: x.img }) : h('span', { class: 'fm-empty' }, '+'), img(['frame_wood', 'frame_gold', 'frame_pink'][x?.style ?? 0], 'fm-frame')),
        x ? h('div', { class: 'small' }, L('바꾸기', 'Change')) : h('div', { class: 'small' }, L('사진 걸기', 'Hang a photo'))); };
    this.open('🖼️ ' + L('사진 액자', 'Photo Frames'), h('div', { class: 'center' },
      h('p', {}, L('사진첩의 사진을 벽에 걸어요. (사진은 놀이터나 📷로 찍어요)', 'Hang album photos on your wall. (Take photos at the playground or with 📷)')),
      h('div', { class: 'row center-row' }, slot(0), slot(1), slot(2))), { wide: true, color: 'orange' });
  },
  pickFramePhoto(owner, i, photo = null) {
    const album = P(state.profile).album || [];
    if (!photo) {
      const cur = P(owner).house.frames?.[i];
      if (!album.length && !cur) { this.toast('📷 ' + L('사진첩이 비어 있어요. 먼저 사진을 찍어요!', 'Your album is empty. Take a photo first!'), 3000); return; }
      this.open('🖼️ ' + L('어떤 사진을 걸까요?', 'Which photo?'), h('div', {},
        album.length ? h('div', { class: 'grid photo-grid' }, ...album.slice().reverse().map(a => h('button', { class: 'cell', onclick: () => this.pickFramePhoto(owner, i, a.img) }, h('img', { class: 'album-thumb', src: a.img })))) : h('p', { class: 'center' }, L('사진첩이 비어 있어요.', 'Album is empty.')),
        cur ? h('div', { class: 'center' }, h('button', { class: 'btn gray', onclick: () => { P(owner).house.frames.splice(i, 1); save(owner); engine?.current?.refreshFrames?.(); this.openFrames(owner); } }, L('이 액자 떼기', 'Take down'))) : null), { wide: true, color: 'orange' });
      return;
    }
    this.open('🖼️ ' + L('액자 고르기', 'Pick a frame'), h('div', { class: 'row center-row' }, ...[0, 1, 2].map(st => h('button', { class: 'frame-slot', onclick: async () => {
      const small = await shrinkPhoto(photo, 360);
      const p = P(owner); p.house.frames ||= []; p.house.frames[i] = { img: small, style: st };
      p.house.frames = p.house.frames.filter(Boolean).slice(0, 3); save(owner); sfx.coin();
      engine?.current?.refreshFrames?.(); this.close(); this.toast('🖼️ ' + L('벽에 걸었어요!', 'Hung on the wall!'));
    } }, h('div', { class: 'frame-mini' }, h('img', { class: 'fm-photo', src: photo }), img(['frame_wood', 'frame_gold', 'frame_pink'][st], 'fm-frame'))))), { wide: true, color: 'orange' });
  },
};
let engine = null; import('./engine.js?v=12141724').then(m => { engine = m.engine; });

function snackImg(k, cls = 'big-emoji') {
  const src = (window.ASSET_MANIFEST?.files?.['images/snacks'] || []).find(n => n.split('#')[0].split('/').pop().replace(/\.[^.]+$/, '') === k);
  return src ? h('img', { class: 'egg-pic ' + cls, src: src.startsWith('blob:') ? src : encodeURI(src), draggable: 'false' }) : h('span', { class: cls }, SNACKS[k]?.emoji || '🍪');
}
function shrinkPhoto(src, max) {
  return new Promise(res => { const im = new Image(); im.onload = () => { const r = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.72)); }; im.onerror = () => res(src); im.src = src; });
}

// =====================================================================
// 3D: 마을·광장·집에 놓이는 것
// =====================================================================
function disc(texName, r, color = '#ffffff') {
  const tx = funTex(texName);
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardMaterial({ map: tx, color, transparent: true, roughness: 0.6, emissive: '#000000' }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.receiveShadow = true; return m;
}
export function billboard(texName, size) {
  const tx = funTex(texName); if (!tx) return new THREE.Group();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(size, size, 1); return s; // 또렷하게: 안개·밝기 보정 안 받음
}
export const seeded = str => { let h2 = 2166136261; for (const c of str) h2 = Math.imul(h2 ^ c.charCodeAt(0), 16777619); return () => { h2 = Math.imul(h2 ^ (h2 >>> 15), 2246822507); h2 = Math.imul(h2 ^ (h2 >>> 13), 3266489909); return ((h2 ^= h2 >>> 16) >>> 0) / 4294967296; }; };

/** 마을에 놀이 거리 놓기 (village.build 끝에서 부름) */
export async function addFunToVillage(v, { board }) {
  const vid = v.vid, upd = [];
  // 1) 스탬프 도장대: 게시판 옆
  {
    let sp = board.clone().add(new THREE.Vector3(2.8, 0, 0.6));
    if (!v.free(sp.x, sp.z, 0.8)) sp = v.randomFreeSpot(seeded('stamp' + vid), 6);
    const g = new THREE.Group(); g.position.copy(sp);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.1, 10), new THREE.MeshStandardMaterial({ color: '#9a6a3f', roughness: 0.8 })); post.position.y = 0.55;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 0.16, 18), new THREE.MeshStandardMaterial({ color: '#c98a52', roughness: 0.7 })); top.position.y = 1.15;
    const st = billboard('stamp_' + vid, 1.7); st.position.y = 2.3; st.renderOrder = 5;
    g.add(post, top, st); g.traverse(o => o.isMesh && (o.castShadow = true)); v.scene.add(g); v.addCollider(sp.x, sp.z, 0.4);
    const it = v.addInteract({ pos: sp.clone().add(new THREE.Vector3(0, 0, 1.1)), r: 2, label: '📒 ' + (pf().stamps[vid] ? L('여권 보기', 'Passport') : L('도장 찍기', 'Get stamp')), use: () => { app.ui.stampVillage(vid); it.label = '📒 ' + L('여권 보기', 'Passport'); } });
    upd.push((dt, time) => { st.position.y = 2.3 + Math.sin(time * 2) * 0.1; st.material.rotation = Math.sin(time * 1.2) * 0.12; });
  }
  // 2) 쌍둥이 발판 상자 (하루 한 번, 마을마다): 분홍·파랑 발판에 동시에 올라가면 열림
  if (ff().twin[vid] !== today()) {
    const rnd = seeded('twin' + vid + today()), sp = v.randomFreeSpot(rnd, 9);
    const chest = (await A.decoModel('chest', vid, 1, 1.15, true)) || makeDeco('chest', v.L?.theme || {}, 1.15);
    chest.position.copy(sp); chest.rotation.y = Math.atan2(v.center.x - sp.x, v.center.z - sp.z); v.scene.add(chest); v.addCollider(sp.x, sp.z, 0.7);
    const side = new THREE.Vector3(Math.cos(chest.rotation.y), 0, -Math.sin(chest.rotation.y)), fwd = new THREE.Vector3(Math.sin(chest.rotation.y), 0, Math.cos(chest.rotation.y));
    const pads = [-1, 1].map((s, i) => { const pos = sp.clone().addScaledVector(side, s * 1.7).addScaledVector(fwd, 2.2); const d = disc(i ? 'plate_blue' : 'plate_pink', 0.85); d.position.x = pos.x; d.position.z = pos.z; v.scene.add(d); return { d, pos }; });
    const lbl = A.textSprite('👧👦 ' + L('둘이 같이 올라가요!', 'Stand on both!'), { size: 0.42 }); lbl.position.copy(sp).setY((chest.userData.height || 1) + 1.1); v.scene.add(lbl);
    let open = false, hintT = 0;
    upd.push((dt, time) => {
      if (open) return;
      const actors = [...v.kids, ...(v.ghostKids?.() || [])];
      const on = pads.map(pd => actors.find(k => Math.hypot(k.pos.x - pd.pos.x, k.pos.z - pd.pos.z) < 0.95));
      pads.forEach((pd, i) => { pd.d.material.emissive.set(on[i] ? (i ? '#2a6cff' : '#ff4f9a') : '#000000'); pd.d.material.emissiveIntensity = on[i] ? 0.5 + Math.sin(time * 8) * 0.2 : 0; });
      if (on[0] && on[1] && on[0] !== on[1]) {
        open = true; v.scene.remove(lbl); ff().twin[vid] = today();
        const at = sp.clone().setY((chest.userData.height || 1) + 0.3);
        v.effects.burst('🎉', at, 18, 0.6); sfx.coin(); setTimeout(() => sfx.hatch?.('rare'), 300);
        const k = randomSnack(); let what = '✨ 30 + ' + SNACKS[k].emoji + '×2';
        for (const id of localKids()) { P(id).dust += 30; addSnack(k, 2, id); }
        addCoopStar(); what += ' + 🌟';
        save('family', ...localKids()); app.ui.refreshHud();
        app.ui.toast('👧👦 ' + L('쌍둥이 상자가 열렸어요! ', 'Twin chest opened! ') + what, 3800);
        chest.traverse(o => { if (o.isMesh && o.material?.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.65); } });
      } else if ((on[0] || on[1]) && (hintT -= dt) <= 0) { hintT = 7; app.ui.toast('👧👦 ' + L('한 명 더 반대쪽 발판에 올라가야 열려요!', 'Someone else must stand on the other pad!'), 2500); }
    });
  }
  // 3) 아빠 깜짝 상자
  const box = ff().dadBox;
  if (box && !box.found && box.vid === vid) {
    let sp = null;
    if (box.u != null) { // 아빠가 지도에서 고른 자리 (막혀 있으면 가까운 빈자리로)
      const x0 = toX(box.u), z0 = toZ(box.v);
      for (let r = 0; r < 8 && !sp; r += 0.5) for (let k = 0; k < (r ? 12 : 1) && !sp; k++) { const a = k / 12 * Math.PI * 2, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (v.free(x, z, 0.8)) sp = new THREE.Vector3(x, 0, z); }
    }
    sp ||= v.randomFreeSpot(seeded('dad' + box.id), 10);
    v.dadBoxPos = sp;
    const chest = (await A.decoModel('chest', vid, 2, 1.25, true)) || makeDeco('chest', v.L?.theme || {}, 1.25);
    chest.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.emissive?.set('#ffcc33'); if (o.material.emissive) o.material.emissiveIntensity = 0.25; } });
    chest.position.copy(sp); v.scene.add(chest); v.addCollider(sp.x, sp.z, 0.7);
    const glow = billboard('stamp_light', 0.9); glow.position.copy(sp).setY((chest.userData.height || 1) + 0.9); v.scene.add(glow);
    const it = v.addInteract({ pos: sp.clone().add(new THREE.Vector3(0, 0, 1.3)), r: 2.3, label: '🎁 ' + L('아빠의 깜짝 상자', "Dad's surprise box"), use: kid => {
      v.removeInteract(it); v.scene.remove(glow);
      const by = kid?.profileId || state.profile, fam = ff(); if (!fam.dadBox || fam.dadBox.found) return;
      let what = '';
      for (const id of localKids()) {
        if (box.reward === 'egg') { giveEgg({ el: vid }, id); what = '🥚 ' + t(S.ui.eggName, { v: VILLAGE_BY_ID[vid].en }); }
        else if (box.reward === 'snack') { addSnack('rainbow', 3, id); what = '🌈 ×3'; }
        else { P(id).dust += 100; what = '✨ 100'; }
      }
      v.dadBoxPos = null; fam.dadBox.found = { by, t: Date.now() }; save('family', ...localKids()); app.ui.refreshHud();
      v.effects.burst('🎁', sp.clone().setY(1.5), 20, 0.6); sfx.coin();
      // 찾은 상자는 반짝이며 작아져서 사라짐
      v.colliders = v.colliders.filter(c => !(Math.abs(c.x - sp.x) < 0.01 && Math.abs(c.z - sp.z) < 0.01));
      let k = 0; const s0 = chest.scale.x; const iv = setInterval(() => { k++; const q = Math.max(0, 1 - k / 14); chest.scale.setScalar(s0 * q); chest.rotation.y += 0.35; if (q <= 0) { clearInterval(iv); v.scene.remove(chest); } }, 40);
      app.ui.openDadNote(box, what);
    } });
    upd.push((dt, time) => { glow.position.y = (chest.userData.height || 1) + 0.9 + Math.sin(time * 3) * 0.15; });
  }
  // 4) 물마을 낚시터
  if (vid === 'water') {
    // 진짜 물가 찾기: 땅 위(걸을 수 있는 곳)인데 바로 앞 1.6m가 물인 자리
    const L2 = v.L, polys = [], lines = [];
    for (const bl of L2.blocks || []) if (/water|pool/.test(bl.kind)) polys.push(bl.pts.map(([u, w]) => [toX(u), toZ(w)]));
    for (const r of L2.rivers || []) if (/water/.test(r.kind)) lines.push({ p: r.pts.map(([u, w]) => [toX(u), toZ(w)]), w: (r.w || 6) / 100 * MAP_W / 2 });
    const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
    const segD = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
    const lands = L2.land && L2.landKind === 'water' ? L2.land.map(P => P.map(([u, w]) => [toX(u), toZ(w)])) : null; // 섬 마을: 땅 밖은 바다
    const wet = (x, z) => polys.some(P => inPoly(x, z, P)) || lines.some(l => l.p.some((q, i) => i && segD(x, z, l.p[i - 1], q) < l.w)) || (lands && !lands.some(P => inPoly(x, z, P)));
    const brs = (L2.bridges || []).map(br => [[toX(br.a[0]), toZ(br.a[1])], [toX(br.b[0]), toZ(br.b[1])]]);
    const shore = [];
    for (let x = -MAP_W / 2 + 3; x < MAP_W / 2 - 3; x += 1.5) for (let z = -MAP_D / 2 + 3; z < MAP_D / 2 - 3; z += 1.5) {
      if (brs.some(([A, B]) => segD(x, z, A, B) < 7)) continue; // 다리 옆은 피함
      if (wet(x, z) || !v.inside(x, z, 0.5) || v.isBlocked(x, z, 1) || !v.colliders.every(c => Math.hypot(x - c.x, z - c.z) > c.r + 1)) continue;
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, wx = x + Math.cos(a) * 1.6, wz = z + Math.sin(a) * 1.6;
        if (wet(wx, wz) && wet(x + Math.cos(a) * 3.2, z + Math.sin(a) * 3.2) && !wet(x - Math.cos(a) * 1.2, z - Math.sin(a) * 1.2)) { shore.push([x, z, a]); break; } }
    }
    shore.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1])); // 마을 가운데에서 가까운 물가 (찾기 쉽게)
    const pickS = shore[Math.min(shore.length - 1, Math.floor(seeded('fish' + vid)() * Math.min(6, shore.length)))];
    let spot, waterPt, face = 0;
    if (pickS) { const [x, z, a] = pickS; let e = 0; while (e < 3 && !wet(x + Math.cos(a) * e, z + Math.sin(a) * e)) e += 0.2; // 물이 시작되는 곳
      spot = new THREE.Vector3(x + Math.cos(a) * (e - 0.9), 0, z + Math.sin(a) * (e - 0.9)); waterPt = new THREE.Vector3(x + Math.cos(a) * (e + 3.6), 0, z + Math.sin(a) * (e + 3.6)); face = a; }
    else { spot = v.randomFreeSpot(Math.random, 8); waterPt = spot.clone().add(new THREE.Vector3(0, 0, -2)); }
    // 나무 낚시 발판: 물가에서 물 쪽으로 뻗은 작은 다리
    const dock = new THREE.Group(), plank = new THREE.MeshStandardMaterial({ color: '#b8834f', roughness: 0.9 });
    for (let i = 0; i < 10; i++) { const pk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.42), plank); pk.position.set(0, 0.12, 0.2 + i * 0.45); pk.castShadow = pk.receiveShadow = true; dock.add(pk); }
    for (const sx of [-0.65, 0.65]) for (const zz of [1.6, 4.25]) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8), plank); lg.position.set(sx, -0.15, zz); dock.add(lg); }
    dock.position.copy(spot); dock.rotation.y = Math.PI / 2 - face; v.scene.add(dock);
    const fisher = spot.clone();
    const sign = new THREE.Group(); sign.position.copy(spot).add(new THREE.Vector3(-Math.sin(face) * 1.1, 0, Math.cos(face) * 1.1));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8), new THREE.MeshStandardMaterial({ color: '#8a5a32' })); post.position.y = 0.7;
    const ic = billboard('fish2', 0.9); ic.position.y = 1.75; sign.add(post, ic); v.scene.add(sign);
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshStandardMaterial({ color: '#ff5a5a' })); bob.position.copy(waterPt); v.scene.add(bob);
    v.addInteract({ pos: fisher, r: 2.4, label: '🎣 ' + L('낚시하기', 'Go fishing'), use: () => app.ui.goFish() });
    upd.push((dt, time) => { bob.position.y = 0.08 + Math.sin(time * 3) * 0.05; ic.position.y = 1.75 + Math.sin(time * 2) * 0.06; });
  }
  // 5) 땅마을 화석 캐기: 반짝이는 흙더미 3곳 (하루에 한 번씩)
  if (vid === 'earth') {
    await addMineEntrance(v); // 광산 입구 (탐험가 아저씨 자리)
    const f = pf(), d = today(); if (f.dug.day !== d) f.dug = { day: d, list: [] };
    const rnd = seeded('dig' + d);
    for (let i = 0; i < 3; i++) {
      const sp = v.randomFreeSpot(rnd, 8); if (f.dug.list.includes(i)) continue;
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 10), new THREE.MeshStandardMaterial({ color: '#9b6a3f', roughness: 1, flatShading: true }));
      mound.scale.set(1.3, 0.45, 1.1); mound.position.copy(sp).setY(0.05); mound.receiveShadow = true; v.scene.add(mound);
      const spark = billboard('fossil1', 0.55); spark.position.copy(sp).setY(0.9); v.scene.add(spark);
      // 흙더미 속에 화석(3D)이 살짝 삐져나와 있음 → 캐면 쑥 올라옴
      const fo = await A.fileOr('common/fossil', 0, 1.1, () => null);
      if (fo) { fo.position.copy(sp).setY(-0.15); fo.rotation.set(0.45, i * 2.1, 0.2); v.scene.add(fo); }
      const it = v.addInteract({ pos: sp, r: 2, label: '⛏️ ' + L('화석 캐기', 'Dig for fossils'), use: () => app.ui.digFossil(() => {
        const ff3 = pf(); if (ff3.dug.day !== today()) ff3.dug = { day: today(), list: [] }; ff3.dug.list.push(i); save();
        v.removeInteract(it); v.scene.remove(spark); mound.scale.y = 0.15; v.effects.burst('💨', sp.clone().setY(0.6), 10, 0.4);
        if (fo) { let k = 0; fo.rotation.x = 0; const iv = setInterval(() => { k++; // 쑥 올라와서 빙글 돌고 사라짐
          fo.position.y = Math.min(0.45, -0.15 + k * 0.05); fo.rotation.y += 0.12; if (k > 40) fo.scale.multiplyScalar(0.85);
          if (k > 60) { clearInterval(iv); v.scene.remove(fo); } }, 30); }
      }) });
      upd.push((dt, time) => { spark.position.y = 0.95 + Math.sin(time * 3 + i) * 0.12; spark.material.opacity = 0.6 + Math.sin(time * 5 + i) * 0.4; });
    }
  }
  if (vid === 'ice' || vid === 'grass') upd.push(await addRollGame(v, vid === 'ice' ? 'snowball' : 'watermelon'));
  if (vid === 'snack') upd.push(await addSnackFun(v));
  if (vid === 'grass') upd.push(await addGrassFun(v));
  upd.push(await addVillageFun(v));
  return (dt, time) => upd.forEach(u => u?.(dt, time));
}

// ---------- 간식마을: 하루 8개 떨어진 간식 줍기 + 별가루로 사는 간식 가게 ----------
const SNACK_PICKS = 8, SNACK_PRICE = 8, SHOP_YAW = 0;
const snackSrc3d = k => { const s = (window.ASSET_MANIFEST?.files?.['images/snacks'] || []).find(n => n.split('#')[0].split('/').pop().replace(/\.[^.]+$/, '') === k); return s ? (s.startsWith('blob:') ? s : encodeURI(s)) : null; };
async function addSnackFun(v) {
  const upd = [], f = pf(), d = today(); if (f.snackDay !== d) { f.snackDay = d; f.snackPicked = []; }
  const rnd = seeded('snackpick' + d), kinds = Object.keys(SNACKS).filter(k => !SNACKS[k].special);
  const items = [];
  for (let i = 0; i < SNACK_PICKS; i++) {
    const sp = v.randomFreeSpot(rnd, 6), k = kinds[Math.floor(rnd() * kinds.length)];
    if (f.snackPicked.includes(i)) continue;
    const src = snackSrc3d(k); let spr;
    if (src) { const tx = new THREE.TextureLoader().load(src); tx.colorSpace = THREE.SRGBColorSpace; spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false, fog: false })); spr.scale.set(1.5, 1.5, 1); }
    else { spr = A.textSprite(SNACKS[k].emoji, { bg: null, emoji: true, font: '64px sans-serif' }); spr.scale.set(1.3, 1.3, 1); }
    spr.position.copy(sp).setY(1); v.scene.add(spr);
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 28), new THREE.MeshBasicMaterial({ color: '#ff5fa8', transparent: true, opacity: 0.9, toneMapped: false, side: THREE.DoubleSide, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.copy(sp).setY(0.04); v.scene.add(glow);
    items.push({ i, k, sp, spr, glow, got: false });
  }
  upd.push((dt, time) => {
    for (const it of items) {
      if (it.got) continue;
      it.spr.position.y = 1 + Math.sin(time * 3 + it.i) * 0.18; it.glow.scale.setScalar(1 + Math.sin(time * 4 + it.i) * 0.12);
      const kid = v.kids.find(kk => kk.pos.distanceTo(it.sp) < 1.3); if (!kid) continue;
      it.got = true; v.scene.remove(it.spr); v.scene.remove(it.glow);
      const f2 = pf(); if (f2.snackDay !== today()) { f2.snackDay = today(); f2.snackPicked = []; } f2.snackPicked.push(it.i);
      addSnack(it.k, 1, kid.profileId); sfx.pop?.(); v.effects.spawn?.(SNACKS[it.k].emoji, it.sp.clone().setY(1), { n: 3, size: 0.4, rise: 0.6 });
      const left = items.filter(x => !x.got).length;
      app.ui.toast(`${SNACKS[it.k].emoji} ${SNACKS[it.k].en} +1` + (left ? '  ' + t(L('(남은 간식 {n}개)', '({n} left)'), { n: left }) : '  ' + L('오늘 간식을 다 주웠어요! 🎉', 'All snacks found today! 🎉')), 2200);
      app.ui.refreshHud();
    }
  });
  // 간식 가게: 아빠가 만든 3D(가판대 + 도넛·마카롱 소품) 위에 간식 그림을 진열
  const sp = v.randomFreeSpot(seeded('snackshop'), 9), stall = new THREE.Group();
  const shop = await A.fileOr('common/snack_shop', 0, 3.4, () => null); // 아빠가 만든 곰돌이 간식 가판대 3D
  if (shop) { shop.rotation.y = SHOP_YAW; stall.add(shop); }
  else {
    const standFile = A.models('myhouse/furniture').find(f => /f26\./.test(f)), stand = standFile ? await A.loadFile(standFile, 3) : null;
    if (stand) { stand.rotation.y = Math.PI / 2; stall.add(stand); }
  }
  stall.position.copy(sp); v.snackShopPos = sp; v.scene.add(stall); v.addCollider(sp.x, sp.z, 1.3);
  v.label?.('🍭 ' + L('간식 가게', 'Snack Shop'), sp, 3.4, 0.65);
  const front = sp.clone().add(new THREE.Vector3(0, 0, 2));
  v.addInteract({ pos: front, r: 2.2, label: '🍭 ' + L('간식 사기', 'Buy snacks'), use: () => app.ui.openSnackShop() });
  return (dt, time) => upd.forEach(u => u(dt, time));
}

// ---------- 굴리기 놀이: 얼음마을 눈덩이 · 풀마을 수박 (밀어서 골인 지점까지) ----------
const ROLL_PER_DAY = 3;
async function addRollGame(v, kind) {
  const snow = kind === 'snowball', key = 'roll_' + kind;
  const rnd = seeded(key + v.vid);
  // 출발점과 골인 지점: 12~20m 떨어진 빈자리
  let start = null, goal = null;
  for (let k = 0; k < 60 && !goal; k++) { const a = v.randomFreeSpot(rnd, 8), b = v.randomFreeSpot(rnd, 8); const d = a.distanceTo(b); if (d > 12 && d < 20) { start = a; goal = b; } }
  if (!goal) { start = v.randomFreeSpot(rnd, 8); goal = start.clone().add(new THREE.Vector3(10, 0, 0)); }
  const R0 = snow ? 0.55 : 0.6;
  const ball = await A.fileOr('common/' + kind, 0, R0 * 2, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(R0, 20, 14), new THREE.MeshStandardMaterial({ color: snow ? '#ffffff' : '#3f9b4a' })); m.position.y = R0; const g = new THREE.Group(); g.add(m); return g; });
  const holder = new THREE.Group(), spin = new THREE.Group(); spin.add(ball); ball.position.y -= R0; spin.position.y = R0; holder.add(spin); v.scene.add(holder);
  // 골인 지점: 빛나는 원 + 깃발
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 40), new THREE.MeshBasicMaterial({ color: snow ? '#7fd4ff' : '#ffd23f', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.copy(goal).setY(0.05); v.scene.add(ring);
  const flag = billboard(snow ? 'stamp_ice' : 'stamp_grass', 0.9); flag.position.copy(goal).setY(2.2); v.scene.add(flag);
  // 얼음마을: 골인 자리에 눈사람 받침대. 굴려 넣으면 눈사람이 완성돼요
  let snowman = null;
  if (snow) {
    const stand = await A.fileOr('common/snowman_stand', 0, 0.65, () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.5, 18), new THREE.MeshStandardMaterial({ color: '#cfe6f2', roughness: 1 })); m.position.y = 0.25; m.castShadow = m.receiveShadow = true; g.add(m); return g; });
    stand.position.copy(goal); v.scene.add(stand);
  }
  const buildSnowman = async () => {
    if (snowman) { v.scene.remove(snowman); snowman = null; }
    snowman = await A.fileOr('common/snowman', 0, 2.2, () => {
      const g = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 16), w); b1.position.y = 0.75; const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 16), w); b2.position.y = 1.65;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 10), new THREE.MeshStandardMaterial({ color: '#ff8a2a' })); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.68, 0.55);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.35, 16), new THREE.MeshStandardMaterial({ color: '#4fb3a8' })); hat.position.y = 2.15;
      const sc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 20), new THREE.MeshStandardMaterial({ color: '#e0504a' })); sc.rotation.x = Math.PI / 2; sc.position.y = 1.25;
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: '#222' })); e.position.set(s * 0.17, 1.8, 0.45); g.add(e); }
      g.add(b1, b2, nose, hat, sc); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
    });
    snowman.position.copy(goal).setY(0.55); snowman.scale.setScalar(0.01); v.scene.add(snowman);
    const t0 = performance.now(); const grow = () => { const k = Math.min(1, (performance.now() - t0) / 600); snowman.scale.setScalar(k < 0.75 ? k / 0.75 * 1.15 : 1.15 - (k - 0.75) / 0.25 * 0.15); if (k < 1) requestAnimationFrame(grow); }; requestAnimationFrame(grow);
    v.effects.burst('❄️', goal.clone().setY(2.5), 20, 0.6);
  };
  v.label?.((snow ? '⛄ ' + L('여기로 굴려서 눈사람 만들기!', 'Roll here to build a snowman!') : '🍉 ' + L('여기로 굴려요!', 'Roll it here!')), goal, snow ? 3.6 : 2.9, 0.5);
  const st = { pos: start.clone(), vel: new THREE.Vector3(), size: 1, done: false, cool: 0 };
  holder.position.copy(st.pos);
  v.label?.((snow ? '⛄ ' : '🍉 ') + L('밀어서 굴리기', 'Push to roll'), start, R0 * 2 + 1, 0.45);
  const reset = () => { st.pos.copy(start); st.vel.set(0, 0, 0); st.size = 1; st.done = false; holder.position.copy(st.pos); holder.scale.setScalar(1); };
  const win = kid => {
    const f = pf(), d = today(); if (f.rollDay !== d) { f.rollDay = d; f.rollN = 0; }
    v.effects.burst(snow ? '❄️' : '🍉', goal.clone().setY(1.2), 24, 0.8); sfx.coin();
    if (snow) { buildSnowman(); app.ui.toast('⛄ ' + L('눈사람 완성!', 'Snowman built!'), 2000); }
    if (f.rollN >= ROLL_PER_DAY) { app.ui.toast((snow ? '⛄ ' : '🍉 ') + L('골인! 오늘 선물은 다 받았어요. 내일 또 해요!', 'Goal! No more prizes today.'), 3000); return; }
    f.rollN++;
    let what;
    if (snow) { addSnack('icecream', 2); me().dust += 20; what = '🍦 ×2 · ✨ 20'; }
    else { const a = randomSnack(), b = randomSnack(); addSnack(a, 2); addSnack(b, 1); what = `${SNACKS[a].emoji}×2 ${SNACKS[b].emoji}×1`; }
    save(); app.ui.refreshHud();
    app.ui.toast(`🎉 ${L('골인!', 'Goal!')} ${what}  (${L('오늘', 'today')} ${f.rollN}/${ROLL_PER_DAY})`, 3500);
  };
  return (dt, time) => {
    ring.material.opacity = 0.55 + Math.sin(time * 4) * 0.3; flag.position.y = 2.2 + Math.sin(time * 2) * 0.15;
    if (st.done) { st.cool -= dt; if (st.cool <= 0) reset(); return; }
    const r = R0 * st.size;
    for (const kid of v.kids) { // 아이가 부딪히면 그 방향으로 밀림
      const dx = st.pos.x - kid.pos.x, dz = st.pos.z - kid.pos.z, dist = Math.hypot(dx, dz);
      if (dist < r + kid.radius + 0.15 && (kid.stepMoved || 0) > 0.001) {
        const push = Math.min(9, (kid.stepMoved / Math.max(dt, 0.001)) * 1.25);
        st.vel.set(dx / (dist || 1), 0, dz / (dist || 1)).multiplyScalar(push);
        kid.pos.x = st.pos.x - (dx / (dist || 1)) * (r + kid.radius + 0.15); kid.pos.z = st.pos.z - (dz / (dist || 1)) * (r + kid.radius + 0.15);
      }
    }
    const sp = st.vel.length();
    if (sp > 0.02) {
      const nx = st.pos.x + st.vel.x * dt, nz = st.pos.z + st.vel.z * dt;
      if (v.inside(nx, nz, r) && !v.isBlocked(nx, nz, r * 0.8) && v.colliders.every(c => Math.hypot(nx - c.x, nz - c.z) > c.r + r * 0.7)) { st.pos.x = nx; st.pos.z = nz; }
      else { st.vel.multiplyScalar(-0.4); } // 벽에 부딪히면 튕김
      const axis = new THREE.Vector3(st.vel.z, 0, -st.vel.x).normalize();
      spin.rotateOnWorldAxis(axis, (sp * dt) / r);
      st.vel.multiplyScalar(Math.max(0, 1 - dt * 1.6)); // 천천히 멈춤
      if (snow) { st.size = Math.min(1.8, st.size + sp * dt * 0.03); holder.scale.setScalar(st.size); } // 눈덩이는 굴릴수록 커짐
      holder.position.copy(st.pos);
    }
    if (Math.hypot(st.pos.x - goal.x, st.pos.z - goal.z) < 1.4) { st.done = true; st.cool = 2.5; win(); }
  };
}

/** 광장: 우체통 2개 + 우리 깃발 */
// 가족 나무 크기: 두 아이가 모은 것(펫·단짝·도장·탈것·화석·물고기)을 합친 점수로 자람
export function treeLevel() {
  let sc = 0;
  for (const pid of ['seoah', 'seobin']) { const p = P(pid); if (!p) continue; const f = p.fun || {};
    sc += ownedIds(pid).length + Object.values(p.dex || {}).filter(r => r?.bestie).length * 3 + Object.keys(f.stamps || {}).length * 2 + (p.rides || []).length * 3
      + Object.keys(f.fossil || {}).length + Object.keys(f.fish || {}).length; }
  const STEP = 8, lv = Math.min(10, 1 + Math.floor(sc / STEP));
  return { lv, sc, next: lv >= 10 ? 0 : lv * STEP - sc, pct: lv >= 10 ? 100 : Math.round((sc % STEP) / STEP * 100) };
}
export const treeScale = lv => 0.5 + (lv - 1) * 0.08; // Lv.1 = 작은 나무 → Lv.10 = 1.2배
export const TREEHOUSE_POS = new THREE.Vector3(-13, 0, 9);
// 코드로 만든 임시 나무집: 굵은 줄기 + 나무 발판 + 오두막 + 사다리 + 둥근 잎
function makeTreehouse() {
  const g = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  const bark = M('#8a5a3b'), wood = M('#c98b55'), dark = M('#7a4a2a'), leaf = ['#5fbf5a', '#76cf6a', '#4fae55'];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 4.2, 12), bark); trunk.position.y = 2.1; g.add(trunk);
  for (const a of [0, 2.1, 4.2]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.3, 1.6, 6), bark); r.position.set(Math.cos(a) * 0.8, 0.25, Math.sin(a) * 0.8); r.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); g.add(r); }
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.22, 10), wood); deck.position.y = 3.1; g.add(deck);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; if (i === 2) continue; const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), dark); p.position.set(Math.cos(a) * 2.05, 3.5, Math.sin(a) * 2.05); g.add(p); }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.06, 6, 30), dark); rail.rotation.x = Math.PI / 2; rail.position.y = 3.8; g.add(rail);
  const hut = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.7, 1.9), M('#e9b77d')); hut.position.set(-0.2, 4.05, -0.3); g.add(hut);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.06), dark); door.position.set(-0.2, 3.7, 0.66); g.add(door);
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), M('#ffe9a8', { emissive: '#ffd36b', emissiveIntensity: 0.6 })); win.position.set(0.95, 4.25, -0.3); win.rotation.y = Math.PI / 2; g.add(win);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.3, 4), M('#d9584a')); roof.position.set(-0.2, 5.55, -0.3); roof.rotation.y = Math.PI / 4; g.add(roof);
  const flagP = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), dark); flagP.position.set(-0.2, 6.6, -0.3); g.add(flagP);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), M('#ffd23f', { side: THREE.DoubleSide })); flag.position.set(0.05, 6.85, -0.3); g.add(flag);
  // 사다리 (앞쪽)
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.3, 0.08), dark); r.position.set(s * 0.32, 1.55, 2.25); r.rotation.x = -0.12; g.add(r); }
  for (let i = 0; i < 7; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.07, 0.1), wood); st.position.set(0, 0.3 + i * 0.44, 2.37 - i * 0.05); g.add(st); }
  // 잎: 오두막 위·옆을 감싸는 둥근 덩어리
  for (const [x, y, z, r] of [[0.6, 6.0, -1.2, 1.5], [-1.6, 5.4, -1.0, 1.3], [1.8, 5.1, 0.3, 1.1], [-0.4, 6.6, -1.8, 1.2], [-2.0, 4.4, 0.6, 0.9]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), M(leaf[(x * 7 + z * 3 & 3) % 3] || leaf[0], { flatShading: true })); b.position.set(x, y, z); g.add(b); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.height = 7.2; g.userData.radius = 2.4; return g;
}
export async function addFunToPlaza(pl) {
  const upd = [];
  pl.mailFlags = {};
  for (const owner of ['seoah', 'seobin']) {
    const hp = pl.houseSpots[owner], pos = hp.clone().add(new THREE.Vector3(owner === 'seoah' ? 3.6 : -3.6, 0, 3.4));
    const mb = await A.fileOr('common/mailbox', 0, 1.6, () => makeMailbox(owner === 'seoah' ? '#ff8fa8' : '#7fb6ff'));
    if (mb.userData.fromFile && owner === 'seobin') mb.traverse(o => { if (o.isMesh && o.material?.color) { o.material = o.material.clone(); const c = o.material.color, hsl = {}; c.getHSL(hsl); if (hsl.s > 0.25 && (hsl.h < 0.08 || hsl.h > 0.9)) c.setHSL(0.6, hsl.s, hsl.l); } });
    mb.position.copy(pos); mb.rotation.y = 0; pl.scene.add(mb); pl.addCollider(pos.x, pos.z, 0.45);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.22), new THREE.MeshStandardMaterial({ color: '#ffd23f' }));
    flag.position.copy(pos).add(new THREE.Vector3(0.4, 1.55, 0)); pl.scene.add(flag); pl.mailFlags[owner] = flag;
    pl.addInteract({ pos: pos.clone().add(new THREE.Vector3(0, 0, 1.1)), r: 1.9, label: '📮 ' + t(L('{n}의 우체통', "{n}'s mailbox"), { n: pname(owner) }), use: () => app.ui.openMailbox(owner) });
  }
  pl.refreshMailFlags = () => { for (const o of ['seoah', 'seobin']) { const unread = ff().mail.some(m => m.to === o && !m.read); pl.mailFlags[o].rotation.z = unread ? 0 : -Math.PI / 2; pl.mailFlags[o].position.y = unread ? 1.55 : 1.35; } };
  pl.refreshMailFlags();
  // 우리 가족 나무: 둘이 모은 것들을 한눈에
  { const FT = new THREE.Vector3(0, 0, -15);
    const tr = await A.fileOr('common/family_tree', 0, 6, () => null);
    if (tr) { tr.position.copy(FT); tr.scale.multiplyScalar(treeScale(treeLevel().lv)); pl.scene.add(tr); pl.addCollider(FT.x, FT.z, 1.4); pl.label?.('🌳 ' + L('우리 가족 나무', 'Family Tree') + ' Lv.' + treeLevel().lv, FT, (tr.userData.height || 6) * treeScale(treeLevel().lv) + 0.5, 0.6);
      pl.addInteract({ pos: FT.clone().add(new THREE.Vector3(0, 0, 2.6)), r: 2.6, label: '🌳 ' + L('우리 가족 나무 보기', 'Look at the Family Tree'), use: () => app.ui.openFamilyTree() }); } }
  // 우리 깃발 (분수 옆)
  const fpos = new THREE.Vector3(-5, 0, 2.5);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6, 16, 1), new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, alphaTest: 0.05, roughness: 0.8 }));
  cloth.position.copy(fpos).setY(1.35); pl.scene.add(cloth); pl.addCollider(fpos.x - 0.9, fpos.z, 0.35);
  const base = cloth.geometry.attributes.position.array.slice();
  pl.refreshFlag = async () => { const tx = await flagTexture(); if (tx) { cloth.material.map = tx; cloth.material.needsUpdate = true; } };
  await pl.refreshFlag();
  pl.addInteract({ pos: fpos.clone().add(new THREE.Vector3(0, 0, 1.4)), r: 2, label: '🚩 ' + L('우리 깃발', 'Our Flag'), use: () => app.ui.openFlag() });
  upd.push((dt, time) => { // 깃발 펄럭 (깃대 쪽은 가만히)
    const p = cloth.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { const x = base[i], k = Math.max(0, (x + 0.75) / 2.05); p[i + 2] = Math.sin(time * 4 + x * 2.2) * 0.12 * k; }
    cloth.geometry.attributes.position.needsUpdate = true;
    cloth.rotation.y = Math.atan2((pl.camPos?.x ?? 0) - fpos.x, (pl.camPos?.z ?? 10) - fpos.z) * 0.6;
  });
  // 아빠 쪽지가 있으면 광장 들어올 때 한 번 알려 줌
  const box = ff().dadBox;
  if (box && !box.found && !funUI._dadToldId) { funUI._dadToldId = box.id; setTimeout(() => app.ui.toast('✉️ ' + t(L('아빠의 깜짝 상자가 {v}에 숨어 있어요!', 'Dad hid a surprise in {v}!'), { v: t(S.vname, { v: VILLAGE_BY_ID[box.vid]?.en || '' }) }), 4500), 1500); }
  return (dt, time) => upd.forEach(u => u(dt, time));
}
function makeMailbox(color) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 10), new THREE.MeshStandardMaterial({ color: '#8a5a32' })); post.position.y = 0.55;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.75), new THREE.MeshStandardMaterial({ color: '#fff3df' })); box.position.y = 1.3;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.78, 16, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color })); roof.rotation.x = Math.PI / 2; roof.rotation.z = Math.PI / 2; roof.position.y = 1.5;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.04), new THREE.MeshStandardMaterial({ color })); door.position.set(0, 1.3, 0.39);
  g.add(post, box, roof, door); g.traverse(o => o.isMesh && (o.castShadow = true));
  g.userData.radius = 0.5; g.userData.height = 1.75; return g;
}
async function flagTexture() {
  const fl = ff().flag, a = funImg('flag' + fl.bg), b = funImg('emblem' + fl.emblem); if (!a) return null;
  const load = s => new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = s; });
  const [ia, ib] = await Promise.all([load(a), b ? load(b) : null]);
  const c = document.createElement('canvas'); c.width = c.height = 384; const g = c.getContext('2d');
  if (ia) g.drawImage(ia, 0, 0, 384, 384);
  if (ib) g.drawImage(ib, 384 * 0.42, 384 * 0.2, 384 * 0.34, 384 * 0.34);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}

/** 집 벽 사진 액자 (interior가 부름) */
export async function makeFrames(owner) {
  const g = new THREE.Group(), fr = P(owner).house.frames || [];
  const slots = [[-4.1, 2.2], [-2.1, 2.3], [4.2, 2.2]];
  const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = s; });
  for (let i = 0; i < 3; i++) {
    const x = fr[i] || null, empty = !x; // 빈 액자도 걸어 둠 (아이들이 찾기 쉽게)
    const frameSrc = funImg(['frame_wood', 'frame_gold', 'frame_pink'][x?.style || 0]);
    const [ph, fi] = await Promise.all([x ? load(x.img) : null, frameSrc ? load(frameSrc) : null]);
    const W = 300, H = fi ? Math.round(300 * fi.height / fi.width) : 380;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d');
    if (empty) { const rx = W * 0.16, ry = H * 0.24, rw = W * 0.68, rh = H * 0.64;
      cx.fillStyle = '#fff8ec'; cx.fillRect(rx, ry, rw, rh); cx.setLineDash([10, 8]); cx.lineWidth = 5; cx.strokeStyle = '#d9b98f'; cx.strokeRect(rx + 12, ry + 12, rw - 24, rh - 24);
      cx.textAlign = 'center'; cx.fillStyle = '#c79a66'; cx.font = 'bold 64px sans-serif'; cx.fillText('📷', W / 2, ry + rh * 0.5); cx.font = 'bold 30px sans-serif'; cx.fillText(LANG === 'ko' ? '사진 걸기' : 'Add photo', W / 2, ry + rh * 0.78);
      if (!fi) { cx.setLineDash([]); cx.lineWidth = 22; cx.strokeStyle = '#a8754a'; cx.strokeRect(11, 11, W - 22, H - 22); } }
    if (ph) { const rx = W * 0.16, ry = H * 0.24, rw = W * 0.68, rh = H * 0.64, s = Math.max(rw / ph.width, rh / ph.height); cx.save(); cx.beginPath(); cx.rect(rx, ry, rw, rh); cx.clip(); cx.drawImage(ph, rx + (rw - ph.width * s) / 2, ry + (rh - ph.height * s) / 2, ph.width * s, ph.height * s); cx.restore(); }
    if (fi) cx.drawImage(fi, 0, 0, W, H);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const w = 1.25, hgt = w * H / W;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.05, roughness: 0.7 }));
    m.position.set(slots[i][0], slots[i][1], -4.5 + 0.05); g.add(m);
  }
  return g;
}

// ---------- 펫 기차놀이: 우리 팀이 파트너 뒤로 줄줄이 ----------
export async function setupTrain(w) {
  for (const k of w.kids) { for (const p of k.train || []) w.scene.remove(p.root); k.train = []; }
  for (const kid of w.kids) {
    const p = P(kid.profileId); if (!pf(p).train) continue;
    const ids = (p.team || []).filter(id => id !== p.partner).slice(0, 5);
    let lead = kid.partner || kid;
    lead.follower ||= new Follower(0.45);
    for (const id of ids) {
      const pet = await new Pet(id, { owner: kid.profileId }).load();
      pet.pos.copy(lead.pos).add(new THREE.Vector3(0, 0, 1.4)); pet.follower = new Follower(0.45);
      w.scene.add(pet.root); kid.train.push(pet); pet.leader = lead; lead = pet;
    }
  }
}
export function trainUpdate(w, dt, time) {
  for (const kid of w.kids) {
    if (!kid.train?.length) continue;
    const head = kid.partner || kid; if (head !== kid) head.follower.record(time, head.pos);
    for (const pet of kid.train) { pet.followUpdate(dt, pet.leader, w, time); pet.follower.record(time, pet.pos); pet.tick(dt); }
  }
}
