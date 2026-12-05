/* sw.js — Sailing Travel : mode hors ligne.
   À PLACER À CÔTÉ de index.html (même dossier sur GitHub Pages). Sert l'appli et ses bibliothèques depuis le cache quand il n'y a pas de réseau.
   Ne met JAMAIS en cache : prévisions météo, géocodage, tuiles de carte, profondeurs, balisage (conditions d'usage des serveurs de tuiles). */
const VERSION = 'sailing-travel-v1';
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js',
  'https://cdn.jsdelivr.net/npm/world-atlas@2/land-10m.json',
  'https://cdn.jsdelivr.net/npm/world-atlas@2/land-50m.json'
];
const CACHEABLE_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.all(['./', './index.html'].map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => 0)));
    await Promise.all(LIBS.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => 0)));    // un échec isolé n'empêche pas l'installation
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k); await self.clients.claim(); })());
});

async function networkFirst(req) {
  const c = await caches.open(VERSION);
  try { const r = await fetch(req); if (r && r.ok) c.put(req, r.clone()); return r; }
  catch (_) { return (await c.match(req, { ignoreSearch: true })) || (await c.match('./index.html')) || (await c.match('./')) || new Response('Hors ligne : ouvrez l’appli une fois avec Internet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
}
async function cacheFirst(req) {
  const c = await caches.open(VERSION), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
  return r;
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url), same = u.origin === self.location.origin;
  if (req.mode === 'navigate' || (same && /(\/|index\.html)$/.test(u.pathname))) { e.respondWith(networkFirst(req)); return; }
  if (same || CACHEABLE_HOSTS.includes(u.host)) e.respondWith(cacheFirst(req).catch(() => new Response('', { status: 504 })));
  /* tout le reste (Open-Meteo, tuiles, GEBCO, OpenSeaMap…) : réseau direct, sans cache */
});
