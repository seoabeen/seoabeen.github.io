// 조작: 터치(가상 조이스틱) + 마우스 + 키보드
// 혼자 놀기: 화면 왼쪽 = 조이스틱, 오른쪽 끌기 = 카메라 돌리기, 마우스 휠 = 확대/축소
// 같이 놀기: 화면 왼쪽 절반 = 서아, 오른쪽 절반 = 서빈
const keys = new Set();
const KEYMAP = {
  0: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], act: ['KeyE'] },
  1: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], act: ['Enter', 'NumpadEnter'] },
};

export const input = {
  together: false,
  sticks: [null, null],
  actions: [false, false],
  jumps: [false, false],
  camDX: 0, camDY: 0, zoom: 0,
  tapHandlers: [], keyHandlers: [],

  init(el) {
    this.el = el;
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
      keys.add(e.code);
      for (const i of [0, 1]) {
        const who = this.together ? i : 0;
        if (KEYMAP[i].act.includes(e.code)) this.actions[who] = true;
      }
      this.keyHandlers.forEach(f => f(e.code));
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', e => keys.delete(e.code));
    window.addEventListener('blur', () => keys.clear());
    el.addEventListener('wheel', e => { this.zoom += e.deltaY; e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
    this.knobs = [0, 1].map(() => {
      const b = document.createElement('div'); b.className = 'stick'; b.innerHTML = '<div class="knob"></div>';
      document.body.appendChild(b); return b;
    });
    const downs = new Map();
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture?.(e.pointerId);
      const camDrag = !this.together && (e.button === 2 || (e.pointerType !== 'mouse' && e.clientX > innerWidth * 0.55));
      const i = this.together && e.clientX > innerWidth / 2 ? 1 : 0;
      downs.set(e.pointerId, { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), i, moved: false, cam: camDrag });
      if (!camDrag && !this.sticks[i]) this.sticks[i] = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, active: false };
    });
    el.addEventListener('pointermove', e => {
      const d = downs.get(e.pointerId); if (!d) return;
      d.cx = e.clientX; d.cy = e.clientY;
      // 두 손가락 벌리기/오므리기 = 확대/축소 (혼자 할 때)
      if (!this.together && downs.size === 2) {
        const [p1, p2] = [...downs.values()], dist = Math.hypot((p1.cx ?? p1.x) - (p2.cx ?? p2.x), (p1.cy ?? p1.y) - (p2.cy ?? p2.y));
        if (this.pinchD) this.zoom += (this.pinchD - dist) * 4;
        this.pinchD = dist; p1.moved = p2.moved = true;
        if (this.sticks[0]) { this.sticks[0] = null; this.drawStick(0); }
        return;
      }
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) d.moved = true;
      if (d.cam) { this.camDX += e.clientX - d.lx; this.camDY += e.clientY - d.ly; d.lx = e.clientX; d.ly = e.clientY; return; }
      const s = this.sticks[d.i];
      if (s && s.id === e.pointerId) {
        const dx = e.clientX - s.ox, dy = e.clientY - s.oy, m = Math.hypot(dx, dy), R = 60;
        if (d.moved) s.active = true;
        s.x = m > R ? dx / m : dx / R; s.y = m > R ? dy / m : dy / R;
        if (m > R * 1.6) { s.ox = e.clientX - (dx / m) * R * 1.6; s.oy = e.clientY - (dy / m) * R * 1.6; }
        this.drawStick(d.i);
      }
    });
    const up = e => {
      const d = downs.get(e.pointerId); if (!d) return;
      downs.delete(e.pointerId); if (downs.size < 2) this.pinchD = 0;
      const s = this.sticks[d.i];
      if (s && s.id === e.pointerId) { this.sticks[d.i] = null; this.drawStick(d.i); }
      if (!d.moved && performance.now() - d.t < 400) this.tapHandlers.forEach(f => f(e.clientX, e.clientY, d.i));
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  },

  drawStick(i) {
    const s = this.sticks[i], b = this.knobs[i];
    if (!s || !s.active) { b.style.display = 'none'; return; }
    b.style.display = 'block'; b.style.left = s.ox + 'px'; b.style.top = s.oy + 'px';
    b.firstChild.style.transform = `translate(${s.x * 40}px, ${s.y * 40}px)`;
  },

  axis(i) {
    let x = 0, z = 0;
    const maps = this.together ? [KEYMAP[i]] : [KEYMAP[0], KEYMAP[1]];
    if (i === 0 || this.together) for (const m of maps) {
      if (m.up.some(k => keys.has(k))) z -= 1; if (m.down.some(k => keys.has(k))) z += 1;
      if (m.left.some(k => keys.has(k))) x -= 1; if (m.right.some(k => keys.has(k))) x += 1;
    }
    const s = this.sticks[i];
    if (s && s.active) { x += s.x; z += s.y; }
    const m = Math.hypot(x, z);
    if (m > 1) { x /= m; z /= m; }
    return { x, z, mag: Math.min(1, m), run: keys.has('ShiftLeft') && !this.together };
  },

  takeAction(i) { const a = this.actions[i]; this.actions[i] = false; return a; },
  takeJump(i) { const a = this.jumps[i]; this.jumps[i] = false; return a; },
  takeCam() {
    let dy = this.camDY; this.camDY = 0;
    if (keys.has('PageUp') || keys.has('KeyR')) dy -= 6; if (keys.has('PageDown') || keys.has('KeyF')) dy += 6; // 키보드로 위아래 시점
    const d = this.camDX, z = this.zoom; this.camDX = 0; this.zoom = 0; return { d, dy, z };
  },
  onTap(f) { this.tapHandlers.push(f); },
  onKey(f) { this.keyHandlers.push(f); },
  clear() { this.sticks = [null, null]; this.actions = [false, false]; this.jumps = [false, false]; keys.clear(); this.knobs?.forEach(b => (b.style.display = 'none')); },
};
