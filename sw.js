/* Presupuesto: funciona sin conexión y abre al instante.
   Sirve la copia de la versión instalada sin esperar a la red. El navegador busca una versión nueva al abrir;
   al terminar de bajarla, la app ofrece actualizar (main.js). La sincronización con la nube no pasa por aquí.
   Cada publicación debe cambiar la versión de CACHE: sin ese cambio, los dispositivos siguen con la copia anterior. */
const CACHE_PREFIX = 'presupuesto:' + new URL(self.registration.scope).pathname + ':';
const CACHE = CACHE_PREFIX + '1.10.302';
const CORE = ["./","./index.html","./manifest.webmanifest","./favicon-16.png","./favicon-32.png","./icon.svg","./apple-touch-icon.png","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./app.css","./sync-core.js","./app/i18n.js","./app/bootstrap.js","./vendor/chart.umd.js","./vendor/number-flow.js","./app/finance.js","./app/storage.js","./app/utils.js","./app/dates.js","./app/state.js","./app/domain.js","./app/ui.js","./app/sound.js","./app/dashboard.js","./app/movements.js","./app/budget.js","./app/goals.js","./app/shopping.js","./app/analysis.js","./app/appearance.js","./app/data.js","./app/sync.js","./app/profiles.js","./app/settings.js","./app/mobile.js","./app/desktop.js","./app/main.js","./fonts.css","./fonts/geist/geist-latin-variable.woff2","./fonts/geist/OFL.txt","./fonts/inter/inter-latin-variable.woff2","./fonts/inter/OFL.txt","./fonts/jetbrains-mono/jetbrains-mono-variable.ttf","./fonts/jetbrains-mono/OFL.txt"];

// Los packs de iconos opcionales pesan 455 KB: solo se bajan con la versión nueva si la anterior ya los usaba.
const PACKS = ['./app/icons-ph.js', './app/icons-mc.js'];
const fresh = url => new Request(url, {cache: 'reload'});
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    const used = (await Promise.all(PACKS.map(async url => await caches.match(url) && url))).filter(Boolean);
    await c.addAll(CORE.map(fresh));
    await Promise.all(used.map(url => c.add(fresh(url)).catch(() => {})));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const navigation = req.mode === 'navigate';
    const cache = await caches.open(CACHE).catch(() => null);
    const cached = await cache?.match(req, {ignoreSearch: navigation}).catch(() => null);
    if (cached) return cached;
    const network = await fetch(req, {cache: 'no-cache'}).catch(() => null);
    if (network?.ok && cache){
      const copy = network.clone();
      e.waitUntil(cache.put(req, copy).catch(() => {}));
    }
    if (network && (!navigation || network.status < 500)) return network;
    return navigation && await cache?.match('./index.html') || network || Response.error();
  })());
});
