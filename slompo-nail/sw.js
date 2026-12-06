const VERSAO = 'slompo-2026-12-05a';
const SHELL = ['./', 'index.html', 'app.css', 'core.js', 'views.js', 'actions.js', 'config.js', 'vendor/supabase.js', 'vendor/qrcode.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'agendar.html'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(SHELL))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('slompo-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // fontes do Google: cache primeiro
  if (u.host.includes('fonts.g')) { e.respondWith(caches.open(VERSAO + '-fonts').then(c => c.match(e.request).then(r => r || fetch(e.request).then(resp => { c.put(e.request, resp.clone()); return resp; })))); return; }
  if (u.origin !== location.origin) return;
  // página pública de agendamento e script SQL: rede primeiro
  if (u.pathname.endsWith('agendar.html') || u.pathname.endsWith('.sql')) { e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }))); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(resp => {
    if (resp.ok) { const c = resp.clone(); caches.open(VERSAO).then(x => x.put(e.request, c)); }
    return resp;
  }).catch(() => caches.match('index.html'))));
});
