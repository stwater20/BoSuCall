// 離線快取：頁面 network-first（拿到最新的預先產生 HTML），靜態資源 stale-while-revalidate，資料 network-first
const V = 'bsc-v9';
const SHELL = [
  '/', '/manifest.webmanifest', '/assets/css/style.css', '/assets/icon.svg', '/assets/img/icon-192.png',
  '/assets/js/app.js', '/assets/js/ui.js', '/assets/js/icons.js', '/assets/js/store.js', '/assets/js/data.js', '/assets/js/checker.js',
  '/assets/js/detect.js', '/assets/js/sharecard.js', '/assets/js/content.js', '/assets/js/engine.js', '/assets/js/numbering.js', '/assets/js/scan.js',
  '/assets/js/views/home.js', '/assets/js/views/check.js', '/assets/js/views/intel.js', '/assets/js/views/learn.js', '/assets/js/views/me.js', '/assets/js/views/numbers.js', '/assets/js/views/call.js', '/assets/js/callcheck.js',
  '/data/known.json', '/data/reports.json', '/data/gov/meta.json', '/data/gov-rumors.json',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; const u = new URL(req.url);
  if (u.origin !== location.origin || req.method !== 'GET') return;
  const put = (r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((ca) => ca.put(req, c)); } return r; };
  if (req.mode === 'navigate') {
    // 首頁網址可能帶著從其他 App 分享進來的文字（?text=）：只向伺服器要乾淨的 /，內容留在裝置上
    const page = u.origin + u.pathname;
    const put = (r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((ca) => ca.put(page, c)); } return r; };
    // 離線時：先找這頁的快取，再退回 App 外殼（任何路徑都能由前端路由畫出來）
    e.respondWith(fetch(u.pathname === '/' && u.search ? page : req).then(put).catch(() => caches.match(page).then((hit) => hit || caches.match('/'))));
    return;
  }
  if (u.pathname.startsWith('/data/')) {
    e.respondWith(fetch(req).then(put).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {
    const net = fetch(req).then(put).catch(() => hit);
    return hit || net;
  }));
});
