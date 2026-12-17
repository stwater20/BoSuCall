// 離線快取：App 外殼 stale-while-revalidate；資料 network-first（離線時用上次的資料）
const V = 'bsc-v3';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'assets/css/style.css', 'assets/icon.svg', 'assets/img/icon-192.png',
  'assets/js/app.js', 'assets/js/ui.js', 'assets/js/icons.js', 'assets/js/store.js', 'assets/js/data.js', 'assets/js/checker.js',
  'assets/js/detect.js', 'assets/js/sharecard.js', 'assets/js/content.js', 'assets/js/engine.js', 'assets/js/numbering.js', 'assets/js/scan.js',
  'assets/js/views/home.js', 'assets/js/views/check.js', 'assets/js/views/intel.js', 'assets/js/views/learn.js', 'assets/js/views/me.js',
  'data/known.json', 'data/reports.json', 'data/gov/meta.json', 'data/gov-rumors.json',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  const put = (r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); } return r; };
  if (u.pathname.includes('/data/')) {
    e.respondWith(fetch(e.request).then(put).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => {
    const net = fetch(e.request).then(put).catch(() => hit || caches.match('index.html'));
    return hit || net;
  }));
});
