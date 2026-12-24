// SensorLab · uso sem internet
// Página: busca a versão da rede e, se ela falhar ou demorar, usa a cópia guardada.
// Demais arquivos: usa a cópia guardada; se não houver, busca na rede e guarda.
const CACHE = 'sensorlab-1.12.0-id2';
const ESSENCIAIS = ['./index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
const ESPERA = 4000; // ms até desistir da rede e abrir a cópia

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ESSENCIAIS.map(u => new Request(u, { cache:'no-cache' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Só apaga caches do SensorLab: o endereço github.io pode ter outros projetos
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('sensorlab-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function pagina(e) {
  const c = await caches.open(CACHE);
  const rede = fetch(e.request, { cache:'no-cache' }).then(async r => {
    if (r.ok) await c.put('./index.html', r.clone());
    return r;
  });
  e.waitUntil(rede.catch(() => {}));
  const copia = await c.match('./index.html');
  if (!copia) return rede;
  const limite = new Promise(ok => setTimeout(() => ok(copia.clone()), ESPERA));
  return Promise.race([rede.then(r => r.ok ? r : copia).catch(() => copia), limite]);
}

async function arquivo(e) {
  const c = await caches.open(CACHE);
  const copia = await c.match(e.request);
  if (copia) return copia;
  const r = await fetch(e.request);
  if (r.ok || r.type === 'opaque') e.waitUntil(c.put(e.request, r.clone()).catch(() => {}));
  return r;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), base = new URL('./', self.location);
  const fonte = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (e.request.mode === 'navigate') {
    if (u.pathname === base.pathname || u.pathname === base.pathname + 'index.html') e.respondWith(pagina(e));
  } else if (fonte || (u.origin === base.origin && u.pathname.startsWith(base.pathname))) e.respondWith(arquivo(e));
});
