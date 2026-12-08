// RentalMundo · service worker v1.1
// Permite instalar la web como app y muestra una página amable sin conexión. No guarda páginas privadas ni datos.
const CACHE = 'rm-v1'
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/offline.html', '/icono-192.png'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return
  e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')))
})

// Aviso de reserva nueva: llega vacío (sin datos del huésped) y abre el panel
self.addEventListener('push', (e) => {
  e.waitUntil(self.registration.showNotification('Reserva nueva en RentalMundo', {
    body: 'Entró una reserva o solicitud. Tocá para verla.', icon: '/icono-192.png', badge: '/icono-192.png',
    tag: 'reserva-nueva', renotify: true, data: { url: '/business/reservas' },
  }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.url || '/business', self.location.origin).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    const w = ws.find((x) => x.url.startsWith(self.location.origin + '/business'))
    return w ? w.navigate(url).then((x) => (x || w).focus()) : self.clients.openWindow(url)
  }))
})
