// 10초 펫 우당탕 달리기: 서아·서빈이 응원할 펫을 하나씩 고르고, 2마리는 깜짝 출전. 매번 속도가 바뀌고 딴짓·구르기·역전!
import { LANG, t } from './strings.js?v=12100123';
import { P, today } from './save.js?v=12100123';
import { ownedIds, state, sibling, save, petInfo, PETS, rand } from './game.js?v=12100123';
import { sfx } from './audio.js?v=12100123';
import { petThumb } from './ui.js?v=12100123';
import { pf } from './fun.js?v=12100123';
import { PROFILES } from './config.js?v=12100123';
import { app } from './app.js?v=12100123';

const L = (ko, en) => (LANG === 'ko' ? ko : en);
export const RACE_PER_DAY = 3;
const WIN_DUST = 15, SECOND_DUST = 5;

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
const pname = pid => petInfo(pid)?.en || pid;
// 받침에 맞춰 이/가, 은/는 고르기 (영어면 그대로)
const josa = (w, a, b) => { const c = (w || '').charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 ? ((c - 0xac00) % 28 ? a : b) : ''); };
const kidName = id => { const p = PROFILES.find(x => x.id === id); return p ? `${p.emoji} ${p.en}` : ''; };
export function raceLeft(f = pf()) { return f.raceDay === today() ? Math.max(0, RACE_PER_DAY - (f.raceN || 0)) : RACE_PER_DAY; }

// 달리다 생기는 일 (딴짓·구르기·부스터)
const EVENTS = [
  { id: 'nap', ico: '💤', ko: '{pj} 꾸벅꾸벅 졸아요!', en: '{p} dozed off!', dur: 1.0, speed: 0 },
  { id: 'sniff', ico: '🌸', ko: '{pj} 꽃 냄새를 맡아요~', en: '{p} stops to smell a flower~', dur: 0.8, speed: 0.1 },
  { id: 'roll', ico: '🌀', ko: '{pj} 데굴데굴 굴러요!', en: '{p} is rolling!', dur: 0.9, speed: 1.9, spin: true },
  { id: 'zoom', ico: '💨', ko: '{p} 슝~ 부스터!', en: '{p} zooms ahead!', dur: 0.8, speed: 2.1 },
  { id: 'trip', ico: '💫', ko: '{pj} 꽈당! 그래도 일어나요!', en: '{p} tripped! Back up!', dur: 0.7, speed: 0 },
];

export const raceUI = {
  openRace() {
    const f = pf();
    if (f.raceDay !== today()) { f.raceDay = today(); f.raceN = 0; }
    if (!raceLeft(f)) {
      this.open('🏁 ' + L('펫 달리기 시합', 'Pet Race'), h('div', { class: 'center' }, h('div', { class: 'qe-big' }, '🏁'), h('p', {}, L('오늘 시합은 다 했어요. 내일 또 달려요!', 'All races done for today. Race again tomorrow!'))), { color: 'orange' });
      return;
    }
    // 출전 선수: 일반 등급 펫 중 4마리 (되도록 서로 다른 마을)
    const common = PETS.filter(p => p.grade === 'common').sort(() => Math.random() - 0.5), pick = [];
    for (const p of common) { if (pick.length < 4 && !pick.some(q => q.el === p.el)) pick.push(p); }
    for (const p of common) { if (pick.length < 4 && !pick.includes(p)) pick.push(p); }
    this.raceRunners = pick.map(p => ({ pid: p.id, who: [] }));
    this.raceAsked = false;
    this.racePick(state.profile);
  },
  racePick(who) {
    const sib = sibling();
    const body = h('div', {},
      h('p', { class: 'center' }, L('오늘의 선수 4마리!', "Today's 4 runners!") + ' ' + t(L('{k}, 누구를 응원할까요?', '{k}, who will you cheer for?'), { k: kidName(who) })),
      h('div', { class: 'grid race-pick' }, ...this.raceRunners.map(r => h('button', { class: 'cell', onclick: () => {
        r.who.push(who);
        if (who === state.profile && sib && !this.raceAsked) this.raceAskSibling(sib);
        else this.raceGo();
      } }, petThumb(r.pid, { size: 84 }), h('div', { class: 'cname' }, pname(r.pid)),
        r.who.length ? h('small', {}, r.who.map(w => PROFILES.find(p => p.id === w)?.emoji || '').join(' ') + ' ' + L('응원 중', 'cheering')) : null))));
    this.open('🏁 ' + L('펫 달리기 시합', 'Pet Race') + ` (${raceLeft()}/${RACE_PER_DAY})`, body, { wide: true, color: 'orange' });
  },
  raceAskSibling(sib) {
    this.raceAsked = true;
    const body = h('div', { class: 'center' },
      h('p', {}, t(L('{k}도 같이 응원할래요?', 'Is {k} cheering too?'), { k: kidName(sib) })),
      h('div', { class: 'row' },
        h('button', { class: 'btn big', onclick: () => this.racePick(sib) }, '🙋 ' + L('같이 할래!', 'Yes, together!')),
        h('button', { class: 'btn gray', onclick: () => this.raceGo() }, L('혼자 할래', 'Just me'))));
    this.open('🏁 ' + L('펫 달리기 시합', 'Pet Race'), body, { color: 'orange' });
  },
  raceGo() {
    const runners = this.raceRunners.sort(() => Math.random() - 0.5);
    const f = pf(); f.raceN = (f.raceN || 0) + 1; save();
    this.close(true); app.go.race(runners);
  },
  raceResult(finish) {
    const lines = [];
    const emo = w => PROFILES.find(p => p.id === w)?.emoji || '';
    finish.forEach((r, i) => {
      for (const who of r.who || []) {
        const n = i === 0 ? WIN_DUST : i === 1 ? SECOND_DUST : 1;
        P(who).dust += n; save(who);
        lines.push(t(L('{k} 응원한 {p}: {r}등 · 별가루 +{n}', "{k} cheered {p}: #{r} · +{n} star dust"), { k: LANG === 'ko' ? josa(kidName(who), '이가', '가') : kidName(who), p: pname(r.pid), r: i + 1, n }));
      }
    });
    this.refreshHud();
    const win = finish[0];
    const body = h('div', { class: 'center race-result' },
      h('div', { class: 'qe-big' }, win.who?.length ? '🏆' : '🎉'),
      petThumb(win.pid, { size: 120 }),
      h('div', { class: 'qe-title' }, t(L('{p} 1등!', '{p} wins!'), { p: pname(win.pid) })),
      h('ol', { class: 'race-rank' }, ...finish.map(r => h('li', {}, pname(r.pid) + ((r.who || []).length ? ' ' + r.who.map(emo).join('') : '')))),
      ...lines.map(x => h('div', { class: 'quiz-msg' }, x)),
      raceLeft() ? h('button', { class: 'btn big', onclick: () => { this.raceAgain = true; this.openRace(); } }, '🏁 ' + t(L('한 번 더! (오늘 {n}번 남음)', 'Again! ({n} left today)'), { n: raceLeft() }))
        : h('div', { class: 'qe-title' }, '🌙 ' + L('오늘의 펫 달리기는 끝났어요~', "Today's pet races are all done~")),
      raceLeft() ? h('button', { class: 'btn pink', onclick: () => this.close() }, app.backLabel()) : h('p', { class: 'small' }, L('잠시 후 돌아가요…', 'Heading back…')));
    this.raceAgain = false;
    // 결과 창을 닫으면 언제나 원래 있던 곳으로 (경기장에 남지 않게)
    this.open('🏁 ' + L('시합 결과', 'Race Results'), body, { color: 'orange', onClose: () => { if (!this.raceAgain) setTimeout(() => app.go.back(), 0); } });
    if (!raceLeft()) setTimeout(() => { if (body.isConnected) this.close(); }, 4000);
  },
};
