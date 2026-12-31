// Shows the reminders that the server sends, and opens the app when one is tapped.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (x) {}
  // One tag, so that a new reminder takes the place of the last one instead of piling up
  e.waitUntil(self.registration.showNotification(m.title || 'You have tasks to do', { body: m.body || '', icon: 'icon-192.png', tag: 'tasks', renotify: true }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('/')));
});
