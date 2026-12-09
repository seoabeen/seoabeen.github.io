// 아빠 메뉴 > 마을 배치 편집기: 마을 그림 위에서 집·분수·나무·물가 점들을 끌어서 옮기고 저장
import { getLayout, defaultLayout, villageMapImage } from './layout.js?v=12100123';
import { F } from './save.js?v=12100123';
import { save } from './game.js?v=12100123';
import { S, t } from './strings.js?v=12100123';
import { VILLAGE_BY_ID, BUILDINGS } from './config.js?v=12100123';
import { sfx } from './audio.js?v=12100123';
import { app } from './app.js?v=12100123';

const EMO = {
  tree: '🌳', rock: '🪨', bush: '🌿', crystal: '💎', lamp: '💡', chest: '🧰', mushroom: '🍄', flowers: '🌼', lollipop: '🍭', snowman: '⛄',
  flame: '🔥', volcano: '🌋', robot: '🤖', gear: '⚙️', coil: '🌀', balloon: '🎈', windmill: '🌬️', umbrella: '⛱️', coral: '🪸', cart: '🛒',
  logs: '🪵', firepit: '🏕️', mound: '⛏️', palm: '🌴', cactus: '🌵',
};
const ADDABLE = ['tree', 'rock', 'bush', 'crystal', 'lamp', 'flowers', 'chest', 'mushroom', 'palm', 'cactus', 'logs', 'snowman', 'lollipop', 'egg'];
const KIND_LINE = { water: '#2f9be0', lava: '#ff5a1a', choco: '#7a3f22', pool: '#7ad0a0', hill: '#ffffff', metal: '#46505c', void: '#2a8ad0', ice: '#9fd8f2', dirt: '#a8603a', flowers: '#ff8fb8', sand: '#e8c070', oasis: '#5fae4f', rockfloor: '#c99a6a' };
const clone = o => JSON.parse(JSON.stringify(o));
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v); } e.append(...kids.filter(x => x != null)); return e; };

export function openLayoutEditor(vid, ui) {
  document.getElementById('editor')?.remove();
  let L = getLayout(vid), sel = null, drag = false, addType = '', showLines = true, dirty = false;
  const v = VILLAGE_BY_ID[vid], E = S.ed;

  const img = el('img', { src: villageMapImage(vid), draggable: 'false' });
  img.onerror = () => { img.style.display = 'none'; };
  const cv = el('canvas');
  const stage = el('div', { class: 'ed-stage' }, img, cv);
  const addSel = el('select', { onchange: () => { addType = addSel.value; } }, el('option', { value: '' }, E.addNone), ...ADDABLE.map(k => el('option', { value: k }, (k === 'egg' ? '🥚 ' + E.eggSpot : (EMO[k] || '') + ' ' + k))));
  const plaza = el('input', { type: 'range', min: 4, max: 20, step: 0.5, value: L.plazaR || 10, oninput: () => { L.plazaR = +plaza.value; dirty = true; draw(); } });
  const info = el('span', { class: 'ed-info' }, E.hint);
  const btn = (txt, fn, cls = '') => el('button', { class: 'btn small ' + cls, onclick: () => { sfx.button(); fn(); } }, txt);
  const close = () => { if (dirty && !confirm(E.unsaved)) return; wrap.remove(); };
  const wrap = el('div', { id: 'editor', translate: 'no' },
    el('div', { class: 'ed-top' },
      el('b', {}, '🗺️ ' + t(S.vname, { v: v.en }) + (F().layouts?.[vid] ? ' · ' + E.custom : '')),
      btn(E.save, () => { const f = F(); f.layouts ??= {}; const o = clone(L); delete o.theme; f.layouts[vid] = o; save('family'); dirty = false; ui.toast(E.saved, 3000); }, 'green'),
      btn(E.visit, () => { if (dirty) { ui.toast(E.saveFirst); return; } wrap.remove(); ui.close(true); app.go.village(vid); }),
      btn(E.reset, () => { if (!confirm(E.resetAsk)) return; const f = F(); if (f.layouts) delete f.layouts[vid]; save('family'); L = defaultLayout(vid); plaza.value = L.plazaR; sel = null; dirty = false; draw(); ui.toast(E.resetDone); }, 'gray'),
      btn(E.copy, () => {
        const o = clone(L); delete o.theme; const txt = JSON.stringify(o);
        navigator.clipboard?.writeText(`${vid}: ${txt}`).catch(() => {});
        const a = el('a', { href: URL.createObjectURL(new Blob([txt], { type: 'application/json' })), download: `layout_${vid}.json` }); document.body.append(a); a.click(); a.remove();
        ui.toast(E.copied, 4500);
      }, 'gray'),
      btn('✕', close, 'gray')),
    el('div', { class: 'ed-tools' },
      el('label', {}, E.add + ' ', addSel),
      btn(E.del, () => { if (sel?.del) { sel.del(); sel = null; dirty = true; draw(); } else ui.toast(E.cantDel); }, 'pink'),
      el('label', {}, E.plaza + ' ', plaza),
      el('label', {}, el('input', { type: 'checkbox', checked: '', onchange: e => { showLines = e.target.checked; draw(); } }), ' ' + E.show),
      info),
    stage);
  document.body.append(wrap);

  // ---- 끌 수 있는 점 목록 ----
  function handles() {
    const H = [];
    const point = (pt, label, size = 22, del = null, extra = {}) => pt && H.push({ get: () => pt, set: (u, vv) => { pt[0] = u; pt[1] = vv; }, label, size, del, ...extra });
    // 선·면의 꼭짓점 (작은 점)
    const verts = (list, kindOf, min) => (list || []).forEach(o => { const pts = o.pts || o; pts.forEach((p, i) => point(p, '', 9, pts.length > min ? () => pts.splice(i, 1) : null, { vert: true, color: KIND_LINE[kindOf(o)] || '#fff' })); });
    if (showLines) {
      verts(L.land, () => 'oasis', 3); verts(L.blocks, o => o.kind, 3); verts(L.areas, o => o.kind, 3);
      verts(L.rivers, o => o.kind, 2); verts(L.walls, () => 'dirt', 2); verts(L.paths, () => 'sand', 2);
      (L.bridges || []).forEach((b, i) => { point(b.a, '🌉', 16, () => L.bridges.splice(i, 1)); point(b.b, '🌉', 16, () => L.bridges.splice(i, 1)); });
    }
    (L.deco || []).forEach((d, i) => H.push({ get: () => [d[1], d[2]], set: (u, vv) => { d[1] = u; d[2] = vv; }, label: EMO[d[0]] || '•', size: 18, del: () => L.deco.splice(i, 1) }));
    (L.spots || []).forEach((p, i) => point(p, '🥚', 18, () => L.spots.splice(i, 1)));
    (L.houses || []).forEach((p, i) => point(p, '🏠' + (i + 1), 26, null, { name: BUILDINGS[i] }));
    point(L.fountain, '⛲', 26); point(L.entry, '🚪', 26); point(L.playground, '🎠', 24); point(L.board, '📋', 22); point(L.nest, '🪺', 22); point(L.bench, '🪑', 20);
    for (const [k, e] of [['explorer', '🧭'], ['elder', '👴'], ['postman', '📮']]) point(L.npcs?.[k], e, 22);
    return H;
  }

  // ---- 그리기 ----
  let W = 0, Hh = 0;
  function fit() {
    const r = stage.getBoundingClientRect();
    W = Math.round(r.width); Hh = Math.round(r.height);
    cv.width = W * devicePixelRatio; cv.height = Hh * devicePixelRatio; cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    draw();
  }
  const X = u => u / 100 * W, Y = vv => vv / 100 * Hh;
  function path(g, pts, close) { g.beginPath(); pts.forEach(([u, vv], i) => i ? g.lineTo(X(u), Y(vv)) : g.moveTo(X(u), Y(vv))); if (close) g.closePath(); }
  function draw() {
    const g = cv.getContext('2d'); g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); g.clearRect(0, 0, W, Hh);
    g.lineCap = g.lineJoin = 'round';
    // 걸을 수 있는 테두리
    const [u0, v0, u1, v1] = L.bounds || [3, 6, 97, 96];
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.strokeRect(X(u0), Y(v0), X(u1) - X(u0), Y(v1) - Y(v0)); g.setLineDash([]);
    if (showLines) {
      for (const p of L.land || []) { path(g, p, true); g.fillStyle = 'rgba(120,220,120,.18)'; g.fill(); g.strokeStyle = '#3fbf5f'; g.lineWidth = 2; g.stroke(); }
      for (const a of L.areas || []) { path(g, a.pts, true); g.strokeStyle = KIND_LINE[a.kind] || '#fff'; g.setLineDash([4, 4]); g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
      for (const p of L.paths || []) { path(g, p.pts); g.strokeStyle = 'rgba(255,240,200,.55)'; g.lineWidth = p.w / 100 * W; g.stroke(); }
      for (const b of L.blocks || []) { path(g, b.pts, true); g.fillStyle = (KIND_LINE[b.kind] || '#f00') + '88'; g.fill(); g.strokeStyle = '#ff3355'; g.lineWidth = 2; g.stroke(); }
      for (const r of L.rivers || []) { path(g, r.pts); g.strokeStyle = (KIND_LINE[r.kind] || '#f00') + 'aa'; g.lineWidth = r.w / 100 * W; g.stroke(); path(g, r.pts); g.strokeStyle = '#ff3355'; g.lineWidth = 1.5; g.stroke(); }
      for (const w of L.walls || []) { path(g, w.pts); g.strokeStyle = '#7a3f1a'; g.lineWidth = Math.max(4, w.w / 100 * W); g.stroke(); }
      for (const b of L.bridges || []) { path(g, [b.a, b.b]); g.strokeStyle = 'rgba(255,210,80,.9)'; g.lineWidth = b.w / 100 * W; g.stroke(); }
    }
    if (L.fountain) { g.beginPath(); g.arc(X(L.fountain[0]), Y(L.fountain[1]), L.plazaR / 100 * W, 0, 7); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.stroke(); }
    for (const hd of handles()) {
      const [u, vv] = hd.get(), x = X(u), y = Y(vv), on = sel && sel.get() === hd.get();
      if (hd.vert) { g.fillStyle = hd.color; g.strokeStyle = on ? '#ff0' : '#fff'; g.lineWidth = on ? 3 : 1.5; g.fillRect(x - 5, y - 5, 10, 10); g.strokeRect(x - 5, y - 5, 10, 10); continue; }
      const r = hd.size / 2 + 3;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = on ? 'rgba(255,230,80,.95)' : 'rgba(255,255,255,.85)'; g.fill(); g.strokeStyle = on ? '#ff8a00' : 'rgba(0,0,0,.35)'; g.lineWidth = on ? 3 : 1; g.stroke();
      g.font = `${hd.size * 0.75}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#222';
      g.fillText(hd.label, x, y + 1);
    }
  }

  // ---- 끌기 / 추가 ----
  const toUV = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)), Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100))]; };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); const [u, vv] = toUV(e), r = cv.getBoundingClientRect();
    let best = null, bd = 1e9;
    for (const hd of handles()) { const [hu, hv] = hd.get(); const d = Math.hypot((hu - u) / 100 * r.width, (hv - vv) / 100 * r.height); const lim = hd.vert ? 10 : hd.size / 2 + 6; if (d < lim && d < bd) { best = hd; bd = d; } }
    if (best) { sel = best; drag = true; cv.setPointerCapture(e.pointerId); info.textContent = (best.label || '•') + (best.name ? ' ' + best.name : '') + `  (${u.toFixed(1)}, ${vv.toFixed(1)})`; draw(); return; }
    if (addType) {
      if (addType === 'egg') (L.spots ??= []).push([+u.toFixed(1), +vv.toFixed(1)]);
      else (L.deco ??= []).push([addType, +u.toFixed(1), +vv.toFixed(1), 1]);
      dirty = true; sfx.pop?.(); draw(); return;
    }
    sel = null; draw();
  });
  cv.addEventListener('pointermove', e => { if (!drag || !sel) return; const [u, vv] = toUV(e); sel.set(+u.toFixed(1), +vv.toFixed(1)); dirty = true; info.textContent = `${sel.label || '•'}  (${u.toFixed(1)}, ${vv.toFixed(1)})`; draw(); });
  cv.addEventListener('pointerup', () => { drag = false; });
  const onKey = e => { if (!document.body.contains(wrap)) { removeEventListener('keydown', onKey); return; } if ((e.key === 'Delete' || e.key === 'Backspace') && sel?.del) { sel.del(); sel = null; dirty = true; draw(); } };
  addEventListener('keydown', onKey);
  new ResizeObserver(fit).observe(stage);
  img.complete ? fit() : (img.onload = fit, fit());
}
