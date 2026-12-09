// 별가루 소품: 모자 1 / 얼굴 1 / 목 1. 3D 착탄 지점에 붙여서 펫과 같이 움직임
import * as THREE from 'three';
import { SHOP_ITEMS } from './config.js?v=12100123';
import { S, t } from './strings.js?v=12100123';
import { models, loadFile } from './assets.js?v=12100123';

const clay = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.05, ...extra });

// assets/accessories 폴더에 3D 소품을 넣으면 가게에 자동으로 추가됨
export function shopList() {
  const extra = [];
  for (const slot of ['hat', 'face', 'neck']) {
    models('accessories/' + slot).forEach((f, i) => extra.push({ id: 'file:' + f, slot, en: t(S.ui.special[slot], { n: i + 1 }), price: 150, file: f }));
  }
  return SHOP_ITEMS.concat(extra);
}
export const itemById = id => shopList().find(x => x.id === id);

function build(item) {
  const g = new THREE.Group(), c = item.color;
  switch (item.shape) {
    case 'cone': { const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 20), clay(c)); m.position.y = 0.25; g.add(m); const p = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), clay('#ffffff')); p.position.y = 0.52; g.add(p); break; }
    case 'beanie': { const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), clay(c)); g.add(m); const b = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.05, 8, 24), clay('#ffffff')); b.rotation.x = Math.PI / 2; g.add(b); const p = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), clay('#ffffff')); p.position.y = 0.3; g.add(p); break; }
    case 'flower': { for (let i = 0; i < 5; i++) { const pt = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), clay('#ff9ad5')); pt.position.set(Math.cos(i * 1.256) * 0.1, 0.05, Math.sin(i * 1.256) * 0.1); g.add(pt); } const ctr = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), clay(c)); ctr.position.y = 0.07; g.add(ctr); g.position.x = 0.15; break; }
    case 'crown': { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 20, 1, true), clay(c, { metalness: 0.4, roughness: 0.3, side: THREE.DoubleSide })); r.position.y = 0.07; g.add(r); for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), clay(c, { metalness: 0.4, roughness: 0.3 })); s.position.set(Math.cos(i * 1.256) * 0.21, 0.2, Math.sin(i * 1.256) * 0.21); g.add(s); } const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), clay('#59c2ff', { emissive: '#59c2ff', emissiveIntensity: 0.4 })); gem.position.set(0, 0.08, 0.22); g.add(gem); break; }
    case 'tophat': { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 24), clay(c)); g.add(b); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.32, 24), clay(c)); t.position.y = 0.17; g.add(t); const band = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.06, 24), clay('#ff5a8a')); band.position.y = 0.06; g.add(band); break; }
    case 'glasses': { for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 20), clay(c)); r.position.x = s * 0.12; g.add(r); } const br = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), clay(c)); g.add(br); break; }
    case 'hearts': { const shape = new THREE.Shape(); shape.moveTo(0, -0.08); shape.bezierCurveTo(-0.14, 0.02, -0.07, 0.12, 0, 0.05); shape.bezierCurveTo(0.07, 0.12, 0.14, 0.02, 0, -0.08); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }), clay(c, { transparent: true, opacity: 0.9 })); m.position.x = s * 0.12; g.add(m); } break; }
    case 'blush': { for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), clay(c, { transparent: true, opacity: 0.75 })); m.position.set(s * 0.2, -0.06, 0); g.add(m); } break; }
    case 'scarf': { const t = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.07, 10, 28), clay(c)); t.rotation.x = Math.PI / 2; g.add(t); const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.25, 0.05), clay(c)); tail.position.set(0.12, -0.12, 0.24); tail.rotation.z = 0.2; g.add(tail); g.position.z = -0.2; break; }
    case 'bowtie': { for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 4), clay(c)); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.07; g.add(w); } const k = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), clay(c)); g.add(k); break; }
    case 'bell': { const col = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 28), clay('#e94e4e')); col.rotation.x = Math.PI / 2; col.position.z = -0.2; g.add(col); const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), clay(c, { metalness: 0.5, roughness: 0.25 })); b.position.y = -0.06; g.add(b); break; }
  }
  return g;
}

/** 펫 모델에 지금 입고 있는 소품 붙이기 */
export async function dressPet(petGroup, wear = {}) {
  (petGroup.userData.accs || []).forEach(a => a.parent?.remove(a));
  petGroup.userData.accs = [];
  const A = petGroup.userData.anchorsCalc; if (!A) return;
  const h = petGroup.userData.height || 1;
  const k = Math.max(0.35, h / 1.0) * 0.9;
  for (const slot of ['hat', 'face', 'neck']) {
    const id = wear[slot]; if (!id) continue;
    const item = itemById(id); if (!item) continue;
    const m = item.file ? ((await loadFile(item.file, 0.3 * k)) || new THREE.Group()) : build(item);
    if (!item.file) m.scale.multiplyScalar(k);
    const p = A[slot].clone();
    if (slot === 'hat') p.y -= 0.04 * k;
    if (slot === 'face') p.z += 0.02 * k;
    m.position.add(p);
    petGroup.add(m); petGroup.userData.accs.push(m);
  }
}

export function previewItem(item) { return item.file ? null : build(item); }
