// 하트, 쿨쿨, 반짝이, 연기 같은 작은 효과
import * as THREE from 'three';
import { GFX } from './gfx.js?v=12211619';
import { textSprite } from './assets.js?v=12211619';

const texCache = {};
function emojiSprite(ch, size) {
  if (!texCache[ch]) {
    const sp = textSprite(ch, { bg: null, emoji: true, font: '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif', pad: 8 });
    texCache[ch] = sp.material;
  }
  const s = new THREE.Sprite(texCache[ch].clone());
  s.scale.set(size, size, 1); s.renderOrder = 11;
  return s;
}

export class Effects {
  constructor(scene) { this.scene = scene; this.items = []; this.fx = []; }
  /** 펫 등장 연출: 일반·희귀는 뿅, 전설은 별빛 기둥, 신화는 연막, 천상은 하늘빛 기둥 + 별 고리 */
  summon(pet, grade = 'common') {
    const pos = pet.pos.clone(), h = pet.height || 1;
    pet.root.scale.setScalar(0.01);
    const big = grade === 'legend' || grade === 'mythic' || grade === 'celestial';
    const col = { legend: 0xffd54f, mythic: 0xb57cff, celestial: 0x7fd4ff }[grade];
    const delay = big ? 0.55 : 0;
    if (col) {
      const geo = new THREE.CylinderGeometry(0.55, 0.8, 14, 32, 1, true);
      const mat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
      const beam = new THREE.Mesh(geo, mat); beam.position.copy(pos).setY(7); this.scene.add(beam);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.2, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      ring.rotation.x = -Math.PI / 2; ring.position.copy(pos).setY(0.06); this.scene.add(ring);
      this.fx.push({ t: 0, life: 2.4, step: (t) => {
        mat.opacity = t < 0.4 ? t / 0.4 * 0.32 : Math.max(0, 0.32 * (1 - (t - 0.9) / 1.5));
        beam.scale.set(1 - Math.min(0.6, t * 0.3), 1, 1 - Math.min(0.6, t * 0.3)); beam.rotation.y += 0.05;
        ring.scale.setScalar(1 + t * 0.9); ring.material.opacity = Math.max(0, 0.45 - t * 0.2);
      }, end: () => { this.scene.remove(beam, ring); geo.dispose(); mat.dispose(); ring.geometry.dispose(); ring.material.dispose(); } });
      if (grade === 'mythic') { this.spawn('💨', pos.clone().setY(0.4), { n: 10, size: 0.9, spread: 1.6, rise: 0.5, life: 1.6 }); }
      if (grade === 'celestial') for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; this.spawn('⭐', pos.clone().add(new THREE.Vector3(Math.cos(a) * 1.6, 0.3 + Math.random(), Math.sin(a) * 1.6)), { size: 0.4, rise: 1.4, life: 1.6, spread: 0 }); }
      this.spawn('🌟', pos.clone().setY(3), { n: 8, size: 0.45, spread: 1.5, rise: -1.2, life: 1.4 });
    }
    // 펫이 통! 하고 커지며 등장
    this.fx.push({ t: 0, life: delay + 0.6, step: (t) => {
      const k = Math.max(0, (t - delay) / 0.6);
      const s = k <= 0 ? 0.01 : k < 0.7 ? (k / 0.7) * 1.18 : 1.18 - (k - 0.7) / 0.3 * 0.18;
      pet.root.scale.setScalar(Math.max(0.01, s));
    }, end: () => { pet.root.scale.setScalar(1); this.sparkle(pos.clone().setY(h * 0.6), big ? 12 : 6); if (big) this.hearts(pos.clone().setY(h + 0.3), 3); } });
  }
  spawn(ch, pos, { n = 1, size = 0.45, rise = 1.2, life = 1.2, spread = 0.4, vel = null } = {}) {
    if (n > 1 && (GFX === 'low' || GFX === 'xlow')) n = Math.ceil(n / (GFX === 'xlow' ? 3 : 2));   // 가볍게: 반짝이 수 줄이기
    for (let i = 0; i < n; i++) {
      const s = emojiSprite(ch, size);
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * 0.2, (Math.random() - 0.5) * spread));
      this.scene.add(s);
      this.items.push({ s, t: 0, life: life * (0.8 + Math.random() * 0.4), rise, vel: vel ? vel.clone().add(new THREE.Vector3((Math.random() - .5) * 2, Math.random() * 2, (Math.random() - .5) * 2)) : null, size });
    }
  }
  hearts(pos, n = 3) { this.spawn('💗', pos, { n, size: 0.4 }); }
  sparkle(pos, n = 6) { this.spawn('✨', pos, { n, size: 0.4, spread: 1.2, rise: 0.6 }); }
  burst(ch, pos, n = 14, size = 0.5) { this.spawn(ch, pos, { n, size, life: 1.4, vel: new THREE.Vector3(0, 3, 0), spread: 0.3 }); }
  update(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; f.step(Math.min(f.t, f.life)); if (f.t >= f.life) { f.end?.(); this.fx.splice(i, 1); } }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.t += dt;
      if (it.vel) { it.vel.y -= 6 * dt; it.s.position.addScaledVector(it.vel, dt); }
      else it.s.position.y += it.rise * dt;
      const k = it.t / it.life;
      it.s.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      if (k >= 1) { this.scene.remove(it.s); it.s.material.dispose(); this.items.splice(i, 1); }
    }
  }
}

// 머리 위 "쿨쿨" 표시처럼 계속 붙어 있는 아이콘
export function attachIcon(obj, ch, height, size = 0.45) {
  const s = emojiSprite(ch, size); s.position.y = height + size * 0.6; obj.add(s); return s;
}
