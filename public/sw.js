/* CREAR PHVA · Service Worker — muestra push y abre la app al tocar */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: 'CREAR PHVA', body: event.data && event.data.text() }; }
  event.waitUntil(self.registration.showNotification(data.title || 'CREAR PHVA', {
    body: data.body || '', icon: '/icon-192.png', badge: '/icon-192.png',
    data: { url: data.url || '/app' }, tag: data.tag, renotify: !!data.tag, vibrate: [60, 30, 60],
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/app';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { c.postMessage({ type: 'navigate', url }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
