// 앱 파일을 폰에 저장해 두고, 인터넷이 없어도 열리게 하는 파일이에요.
// 앱을 고칠 때마다 아래 버전 이름을 바꿔요.
const V = 'study-log-1.1.0';
const FILES = ['./', './index.html', './style.css', './app.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 저장해 둔 파일을 먼저 보여 주고, 그사이 새 파일을 받아 다음번에 쓰게 해요.
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const net = fetch(r).then(async res => {
    if (res && res.ok) { const c = await caches.open(V); await c.put(r, res.clone()); }
    return res;
  }).catch(() => null);
  e.waitUntil(net.then(() => {}));
  e.respondWith((async () => {
    const c = await caches.open(V);
    const hit = await c.match(r, { ignoreSearch: true });
    if (hit) return hit;
    const res = await net;
    if (res) return res;
    if (r.mode === 'navigate') { const idx = await c.match('./index.html'); if (idx) return idx; }
    return new Response('지금은 인터넷에 연결되어 있지 않아요.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});
