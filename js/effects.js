// 하트, 쿨쿨, 반짝이, 연기 같은 작은 효과
import * as THREE from 'three';
import { textSprite } from './assets.js';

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
  constructor(scene) { this.scene = scene; this.items = []; }
  spawn(ch, pos, { n = 1, size = 0.45, rise = 1.2, life = 1.2, spread = 0.4, vel = null } = {}) {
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
