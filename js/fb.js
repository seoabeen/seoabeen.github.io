// 로그인 없이 어디서나: Firebase(구글)에 저장 + 실시간 같이 놀기
// firebase-config.js 에 설정이 들어 있으면, 게임이 쓰는 저장(db)·같이 놀기(room) 연결을 Firebase로 이어 줌.
// (클로드 페이지에서 쓰던 것과 같은 모양으로 만들어서 게임 코드는 그대로 씀)
// 아이들은 아무것도 안 해도 돼요: 화면 뒤에서 '익명 로그인'으로 혼자 접속해요.
const CFG = window.FIREBASE_CONFIG;
// 가족 비밀 코드: 파일에 넣지 않고 기기마다 한 번만 받아서 기억 (아빠가 보내 준 '#fam=코드' 링크로 열면 자동)
const FAM = (() => {
  try {
    const m = location.hash.match(/fam=([A-Za-z0-9]{4,64})/);
    if (m) localStorage.setItem('seoabeen.fam', m[1]); // 링크의 코드는 그대로 둠 → 아이패드 '홈 화면에 추가' 아이콘에도 코드가 같이 저장돼요
    let c = localStorage.getItem('seoabeen.fam');
    if (!c && CFG?.apiKey && !window.claude) {
      c = (prompt('가족 비밀 코드를 넣어 주세요 (아빠가 알려 준 숫자)\n그냥 닫으면 이 기기에만 저장돼요.') || '').trim();
      if (/^[A-Za-z0-9]{4,64}$/.test(c)) localStorage.setItem('seoabeen.fam', c); else c = null;
    }
    return c || window.FAMILY_CODE || null;
  } catch { return null; }
})();
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

if (CFG?.apiKey && CFG?.databaseURL && FAM && !window.claude) {
  const ready = (async () => {
    const [{ initializeApp }, { getAuth, signInAnonymously }, D] = await Promise.all([
      import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
    const app = initializeApp(CFG);
    await signInAnonymously(getAuth(app));
    // 짧은 코드(예: 4173)는 그대로 쓰지 않고 긴 이름으로 바꿔서 저장 위치로 씀
    let fam = FAM;
    if (FAM.length < 20) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('seoabeen-pet:' + FAM)); fam = 'h' + [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
    return { D, db: D.getDatabase(app), fam };
  })();
  ready.catch(e => console.warn('firebase 연결 실패 → 이 기기에만 저장', e));
  let FAMP = null; ready.then(r => { FAMP = r.fam; }).catch(() => {});
  const base = p => `families/${FAMP}/${p}`;

  // ---- 저장: db.doc('saves/seoah') 처럼 씀 ----
  const makeDb = ({ D, db }) => ({
    doc(path) {
      const r = D.ref(db, base(path));
      const wrap = s => ({ exists: s.exists(), data: () => s.val(), metadata: { hasPendingWrites: false } });
      return {
        get: async () => wrap(await D.get(r)),
        set: v => D.set(r, v),
        onSnapshot(cb, err) { return D.onValue(r, s => cb(wrap(s)), e => err?.(e)); },
      };
    },
  });

  // ---- 같이 놀기: 지금 열려 있는 기기끼리 위치 주고받기 ----
  const makeRoom = ({ D, db }) => {
    const me = Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4);
    const roomRef = D.ref(db, base('room')), myRef = D.ref(db, base('room/' + me));
    D.onDisconnect(myRef).remove();
    let mine = {}, last = '', lastT = 0, peers = [];
    const hs = new Set();
    const send = (force) => {
      const json = JSON.stringify(mine), now = Date.now();
      if (!force && json === last && now - lastT < 20000) return Promise.resolve(); // 안 바뀌었으면 20초마다 한 번만
      last = json; lastT = now;
      return D.set(myRef, { p: json, ts: D.serverTimestamp() });
    };
    setInterval(() => send(), 5000);
    D.onValue(roomRef, s => {
      const v = s.val() || {}, now = Date.now(), list = [];
      for (const [peer, e] of Object.entries(v)) {
        if (peer !== me && typeof e?.ts === 'number' && now - e.ts > 90000) continue; // 오래 소식 없는 기기는 뺌
        let presence = {}; try { presence = JSON.parse(e?.p || '{}') || {}; } catch { /* */ }
        list.push(Object.freeze({ peer, presence: Object.freeze(presence), sameTab: peer === me, isMe: peer === me, kind: 'viewer', by: null, guest: false, updatedAt: now }));
      }
      peers = Object.freeze(list);
      hs.forEach(h => h({ peers, joined: [], left: [], updated: [] }));
    });
    return {
      presence(patch) { mine = { ...mine }; for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; } return send(); },
      onPeers(h) { hs.add(h); setTimeout(() => h({ peers, joined: [], left: [], updated: [] }), 0); return () => hs.delete(h); },
      peers: () => peers,
      connected: () => true,
    };
  };

  let dbApi = null, roomApi = null;
  window.claude = {
    use: async name => {
      const r = await ready.catch(() => null); if (!r) return null; FAMP = r.fam;
      if (name === 'db') return (dbApi ||= makeDb(r));
      if (name === 'room') return (roomApi ||= makeRoom(r));
      return null;
    },
  };
}
