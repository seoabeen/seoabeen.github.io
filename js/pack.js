// 온라인(클로드 페이지)용 묶음 파일 읽기
// 집 PC에서는 pack/index.json 이 없어서 아무 일도 안 함 → 원래처럼 assets/ 파일을 바로 읽음
// 온라인에서는 수백 개 파일을 몇 개의 .bin 묶음에 담아 두고, 필요한 부분만 꺼내 씀
//  - 그림·소리(작음): 처음에 한 번 받아서 blob: 주소로 바꿔 둠 (manifest 안의 경로를 바꿔치기)
//  - 3D(큼): 필요할 때 그 파일 부분만 받아옴 (Range 요청, 안 되면 묶음 전체를 받아 기억)

export const pack = { on: false, index: null, urls: new Map() };
const bufs = new Map(), rangeOk = { v: null };
const src = name => pack.index?.urls?.[name] || 'pack/' + name; // 온라인: 페이지에 올린 묶음(asset) 주소
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4', glb: 'model/gltf-binary' };

async function whole(name, onBytes) {
  if (bufs.has(name)) return bufs.get(name);
  const p = (async () => {
    const r = await fetch(src(name));
    if (!r.ok) throw new Error('pack ' + name);
    if (!onBytes || !r.body) return r.arrayBuffer();
    const total = +r.headers.get('content-length') || 0, reader = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onBytes(got, total); }
    const out = new Uint8Array(got); let o = 0; for (const c of parts) { out.set(c, o); o += c.length; } return out.buffer;
  })();
  bufs.set(name, p); return p;
}
async function part(name, off, len) {
  if (bufs.has(name)) return (await bufs.get(name)).slice(off, off + len);
  if (rangeOk.v !== false) {
    try {
      const r = await fetch(src(name), { headers: { Range: `bytes=${off}-${off + len - 1}` } });
      if (r.status === 206) { rangeOk.v = true; return await r.arrayBuffer(); }
      if (r.ok) { rangeOk.v = false; const b = await r.arrayBuffer(); bufs.set(name, Promise.resolve(b)); return b.slice(off, off + len); }
    } catch { rangeOk.v = false; }
  }
  return (await whole(name)).slice(off, off + len);
}

/** 온라인이면 묶음 목록을 읽고, 그림·소리 묶음을 받아 blob 주소를 만들고, manifest 경로를 바꿔 둠 */
export async function initPack(progress) {
  try { const r = await fetch('pack/index.json', { cache: 'no-cache' }); if (!r.ok) return false; pack.index = await r.json(); } catch { return false; }
  pack.on = true;
  const eager = pack.index.eager || [];
  const totalBytes = eager.reduce((s, n) => s + (pack.index.sizes?.[n] || 0), 0); let doneBytes = 0;
  for (const name of eager) {
    const buf = await whole(name, (got) => progress?.(doneBytes + got, totalBytes));
    doneBytes += pack.index.sizes?.[name] || buf.byteLength;
    for (const [path, [pn, off, len]] of Object.entries(pack.index.files)) {
      if (pn !== name) continue;
      const ext = path.split('.').pop().toLowerCase();
      pack.urls.set(path, URL.createObjectURL(new Blob([buf.slice(off, off + len)], { type: MIME[ext] || 'application/octet-stream' })) + '#' + path); // #뒤에 원래 경로: 파일 이름으로 찾는 코드가 그대로 동작
    }
    bufs.delete(name); // 다 꺼냈으니 원본 묶음은 메모리에서 비움
  }
  // manifest 안의 그림·소리 경로 → blob 주소
  const swap = v => (typeof v === 'string' && pack.urls.has(v) ? pack.urls.get(v) : v);
  const walk = o => { for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object') walk(v); else o[k] = swap(v); } };
  if (window.ASSET_MANIFEST) walk(window.ASSET_MANIFEST);
  if (window.PET_DATA) walk(window.PET_DATA);
  return true;
}
/** 경로 → 실제로 쓸 주소 (온라인이면 blob, 아니면 그대로) */
export const packUrl = path => pack.urls.get(path) || path;
/** 3D 파일이 묶음 안에 있으면 그 내용(ArrayBuffer), 아니면 null */
export function packedFile(url) {
  const e = pack.on && pack.index.files[url];
  return e ? part(e[0], e[1], e[2]) : null;
}
