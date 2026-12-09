// 업데이트가 바로 보이도록: 게임 코드(html·js·css·목록)는 항상 서버에서 새로 확인하고, 인터넷이 끊겼을 때만 저장본을 씀.
// 3D·그림·음악 같은 큰 파일은 브라우저 기본 저장 방식을 그대로 씀.
const CACHE = 'seoabeen-code-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const code = req.mode === 'navigate' || /\.(html|js|mjs|css|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (!code) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-cache' }); // 서버에 바뀌었는지 물어봄 (안 바뀌었으면 아주 작은 응답)
      if (res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
      return res;
    } catch (err) {
      const hit = await caches.match(req); if (hit) return hit;
      throw err;
    }
  })());
});
