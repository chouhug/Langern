// 離線快取
// - App 自己的檔案（html、js、圖示）：有網路就先拿最新版，沒網路或太慢（3 秒）才用快取，所以上傳新版後重新打開就會更新
// - 字體、Firebase 程式庫：先用快取，背景更新（這些很少變）
// - 登入和資料庫的連線（googleapis 等）一律直接走網路，不快取
const CACHE = 'n5-v151';
const CORE = ['./', './index.html', './lang.js', './sync.js', './core.js', './ui.js', './it.html', './es.html', './de.html', './ru.html', './en.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
// 英文介面的對照表：不放進 CORE（中文介面用不到），用過英文介面才整組存起來，之後每個語言離線也能用英文
const EN = ['ui', 'lang', 'ja', 'it', 'es', 'de', 'ru', 'en'].map(x => `./i18n-${x}.js`);
const keepEn = async c => { for (const u of EN) if (!await c.match(u)) await c.add(new Request(u, { cache: 'no-cache' })).catch(() => {}); };
// 換新版時：舊快取有英文對照表（＝用過英文介面）就在新快取也存一份，抓不到新的先用舊的
const moveEn = async () => {
  const old = (await caches.keys()).filter(k => k !== CACHE), c = await caches.open(CACHE);
  for (const k of old) {
    const o = await caches.open(k);
    if (!await o.match('./i18n-ui.js')) continue;
    await keepEn(c);
    for (const u of EN) { const hit = await o.match(u); if (hit && !await c.match(u)) await c.put(u, hit); }
  }
};
const CACHE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(moveEn().catch(() => {}).then(() => caches.keys()).then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !CACHE_HOSTS.includes(url.hostname)) return;
  if (url.hostname === 'www.gstatic.com' && !url.pathname.startsWith('/firebasejs/')) return;
  if (sameOrigin) {
    if (url.pathname.endsWith('/i18n-ui.js')) e.waitUntil(caches.open(CACHE).then(keepEn));   // 正在用英文介面
    // 網路優先：no-cache 會跟 GitHub 確認檔案有沒有變，沒變就很快回應
    e.respondWith(caches.open(CACHE).then(async c => {
      const net = fetch(req, { cache: 'no-cache' }).then(res => { if (res && res.ok) c.put(req, res.clone()); return res; });
      const slow = new Promise(r => setTimeout(r, 3000));
      try {
        const res = await Promise.race([net, slow.then(() => c.match(req).then(hit => hit || net))]);
        return res || await c.match(req) || net;
      } catch (err) {
        const hit = await c.match(req);
        if (hit) return hit;
        throw err;
      }
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req);
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
