// Insight* — service worker de notificações (estilo rede social)
const LOGO = '/assets/net/logo.png';
const BADGE = '/assets/net/push-badge.png';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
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
