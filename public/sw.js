// Insight* — service worker de notificações (estilo rede social)
const LOGO = '/assets/net/logo.png';
const BADGE = '/assets/net/push-badge.png';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      // limpa versões antigas dos caches do Notebook
      caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('nb-') && !NB_CACHES.includes(k)).map((k) => caches.delete(k)))),
    ])
  );
});

// ------------------------------------------------------------------ Notebook sem internet
// Só o Notebook usa isto: a página /notebook (rede primeiro, cópia se cair) e os
// arquivos estáticos do Next (nome com hash, nunca mudam). Nada de API ou dados:
// as notas ficam no IndexedDB do próprio app.
const NB_PAGE = 'nb-page-v1';
const NB_STATIC = 'nb-static-v1';
const NB_CACHES = [NB_PAGE, NB_STATIC];
const NB_STATIC_MAX = 400;

async function trimStatic() {
  const cache = await caches.open(NB_STATIC);
  const keys = await cache.keys();
  if (keys.length > NB_STATIC_MAX) await Promise.all(keys.slice(0, keys.length - NB_STATIC_MAX).map((k) => cache.delete(k)));
}

async function cacheStatic(urls) {
  const cache = await caches.open(NB_STATIC);
  await Promise.all(
    urls.map(async (u) => {
      try {
        if (await cache.match(u)) return;
        const res = await fetch(u, { credentials: 'same-origin' });
        if (res.ok) await cache.put(u, res);
      } catch {
        /* sem rede agora: fica para a próxima */
      }
    })
  );
  await trimStatic();
}

self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type !== 'nb-warm') return;
  const urls = (Array.isArray(d.urls) ? d.urls : []).filter((u) => typeof u === 'string' && u.startsWith(self.location.origin + '/_next/static/')).slice(0, 300);
  event.waitUntil(
    Promise.all([
      cacheStatic(urls),
      fetch('/notebook', { credentials: 'same-origin' })
        .then((res) => (res.ok ? caches.open(NB_PAGE).then((c) => c.put('/notebook', res)) : null))
        .catch(() => null),
    ])
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // arquivos do build: cache primeiro
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.open(NB_STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        // guarda só o que o Notebook já pediu uma vez (evita encher com o site todo)
        if (res.ok && (await caches.match('/notebook', { cacheName: NB_PAGE }))) cache.put(req, res.clone()).then(trimStatic);
        return res;
      })
    );
    return;
  }

  // a página do Notebook: rede primeiro, cópia guardada se não houver conexão
  if (req.mode === 'navigate' && (url.pathname === '/notebook' || url.pathname === '/notebook/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(NB_PAGE).then((c) => c.put('/notebook', copy));
          }
          return res;
        })
        .catch(async () => (await caches.match('/notebook', { cacheName: NB_PAGE })) || Response.error())
    );
  }
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'Insight*', body: event.data.text(), url: '/' };
  }

  const title = payload.title || 'Insight*';
  const options = {
    // balão: só o essencial; ao expandir aparece a imagem grande
    body: payload.body || 'Tem novidade no Insight*.',
    icon: payload.icon || LOGO, // foto de quem gerou a notificação
    badge: BADGE, // ícone monocromático da barra de status (Android)
    image: payload.image || undefined, // imagem grande ao expandir
    tag: payload.tag || 'insight-notification',
    renotify: true,
    timestamp: payload.timestamp || Date.now(),
    actions: Array.isArray(payload.actions) ? payload.actions.slice(0, 2) : [],
    data: { url: payload.url || '/' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  let targetUrl = event.notification.data?.url || '/';
  // "Responder" abre o post já no campo de resposta
  if (event.action === 'reply' && targetUrl.startsWith('/post/')) targetUrl += '#responder';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
