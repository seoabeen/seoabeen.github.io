// 기기끼리 실시간 같이 놀기 (온라인 페이지 전용)
// 같은 페이지를 연 다른 기기(PC·아이패드)의 아이 위치를 받아서, 같은 마을에 있으면 화면에 보여 줌.
// 저장되는 건 없고 "지금 열려 있는 사람"끼리만 주고받아요. 집에서 실행하는 버전은 그냥 혼자 놀기.
import { PROFILES, VILLAGE_BY_ID } from './config.js?v=12250825';
import { S, t, LANG } from './strings.js?v=12250825';
import { app } from './app.js?v=12250825';
const L = (ko, en) => (LANG === 'ko' ? ko : en);

const IDS = new Set(PROFILES.map(p => p.id));
const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);

export const net = {
  room: null, peers: [], lastPub: 0, listeners: new Set(), here: null, pillKey: '',

  async init() {
    if (!window.claude?.use) return;
    const room = await Promise.race([Promise.resolve(window.claude.use('room')).catch(() => null), new Promise(r => setTimeout(() => r(null), 10000))]);
    if (!room) return;
    this.room = room;
    room.onPeers(ch => { this.peers = ch.peers; this.changed(); }, () => { this.room = null; this.peers = []; this.changed(); });
  },
  changed() { this.listeners.forEach(f => { try { f(); } catch { /* */ } }); this.renderPill(); },
  onChange(f) { this.listeners.add(f); return () => this.listeners.delete(f); },

  /** 내 상태 보내기 (초당 15번까지) */
  publish(p, force = false) {
    if (!this.room) return;
    const now = performance.now();
    if (!force && now - this.lastPub < 66) return;
    this.lastPub = now;
    this.room.presence({ g: 'seoabeen', ...p }).catch(() => {});
  },
  myPeer() { return this.peers.find(p => p.sameTab)?.peer || null; },
  /** 다른 기기들 (이 게임을 하고 있는 쪽만) */
  others() { return this.peers.filter(p => !p.sameTab && p.kind === 'viewer' && p.presence?.g === 'seoabeen'); },

  /** 다른 기기의 아이들 → [{ peer, sc, kid: {p,x,z,y,mx,mz,pet,j} }] (값은 믿지 않고 숫자·이름만 골라 씀) */
  remoteKids() {
    const out = [];
    for (const peer of this.others()) {
      const pr = peer.presence; if (!Array.isArray(pr.k)) continue;
      for (const e of pr.k.slice(0, 2)) {
        if (!e || !IDS.has(e.p)) continue;
        out.push({ peer: peer.peer, sc: typeof pr.sc === 'string' ? pr.sc : '', kid: { p: e.p, x: num(e.x), z: num(e.z), y: num(e.y), mx: num(e.mx), mz: num(e.mz), j: Math.max(0, Math.min(3, num(e.j))), pet: typeof e.pet === 'string' ? e.pet.slice(0, 40) : null } });
      }
    }
    return out;
  },

  placeName(sc) {
    if (sc === 'plaza') return S.zone.plaza;
    if (sc?.startsWith('v:') && VILLAGE_BY_ID[sc.slice(2)]) return t(S.vname, { v: VILLAGE_BY_ID[sc.slice(2)].en });
    if (sc === 'x:Mine') return L('광산', 'Mine');
    return S.net.elsewhere;
  },

  /** 화면 위 작은 표시: "🟢 👦 Seobeen · Plaza ▶" — 누르면 친구가 있는 곳으로 가요 */
  canGo(sc) { return sc === 'plaza' || sc === 'x:Mine' || (sc?.startsWith('v:') && !!VILLAGE_BY_ID[sc.slice(2)]); },
  goTo(sc) {
    if (!this.canGo(sc) || sc === this.here) return;
    try { app.ui?.close?.(true); } catch { /* */ }
    if (sc === 'plaza') app.go?.plaza(); else if (sc === 'x:Mine') app.go?.mine(); else app.go?.village(sc.slice(2));
  },
  renderPill() {
    let el = document.getElementById('net-pill');
    const list = this.remoteKids();
    if (!list.length) { el?.remove(); this.pillKey = ''; return; }
    const key = this.here + '|' + list.map(r => r.peer + r.kid.p + r.sc).join(',') + LANG;
    if (el && key === this.pillKey) return; // 바뀐 게 없으면 그대로 (누르는 중에 다시 그리지 않게)
    this.pillKey = key;
    if (!el) { el = document.createElement('div'); el.id = 'net-pill'; document.body.appendChild(el); }
    el.replaceChildren(...list.map(r => {
      const prof = PROFILES.find(p => p.id === r.kid.p), same = r.sc === this.here, go = !same && this.canGo(r.sc);
      const d = document.createElement(go ? 'button' : 'div'); d.className = 'net-row' + (go ? ' go' : '');
      d.textContent = `🟢 ${prof?.emoji || ''} ${prof?.en || ''} · ` + (same ? L('같이 있어요!', 'Right here!') : this.placeName(r.sc) + (go ? L('  ▶ 가기', '  ▶ Go') : ''));
      if (go) d.onclick = e => { e.stopPropagation(); this.goTo(r.sc); };
      return d;
    }));
  },
};
