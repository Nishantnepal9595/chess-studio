/* Chess Studio offline cache. Bump VERSION when files change. */
const VERSION = 'cs-v4-9';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'pieces.js', 'chesslib.js', 'sound.js', 'core.js', 'play.js', 'explain.js', 'review.js', 'analysis.js',
  'puzzles.js', 'openings.js', 'learn.js', 'home.js', 'openings.json', 'puzzles.json', 'sf/stockfish.js', 'sf/stockfish.wasm', 'sf/stockfish-mt.js', 'sf/stockfish-mt.wasm',
  'sf/stockfish-full.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && !k.startsWith('cs-engine')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Multi-core Stockfish needs a "cross-origin isolated" page. Hosts like Cloudflare Pages send these headers
// from the _headers file; on hosts that can't (GitHub Pages), this worker adds them itself.
function isolate(r){
  if (!r || r.status === 0 || r.type === 'opaque') return r;
  const h = new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(r.body, {status: r.status, statusText: r.statusText, headers: h});
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // sync and chess.com always go to the network
  if (u.pathname.includes('/sf/full/')) return;                              // the big engine is cached by the app itself
  // app files: answer from the cache at once, refresh it in the background
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, {ignoreSearch: true});
    const net = fetch(e.request, {cache: 'no-cache'}).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return isolate(hit ? hit : await net);
  }));
});
