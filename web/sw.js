// Shows the reminders that the server sends, and opens the app when one is tapped.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => e.waitUntil(remind(e.data)));
// While the last reminder is still on the screen, the new one takes its place without a sound. It can't be left out
// altogether: an iPhone stops all reminders after three pushes that show nothing.
async function remind(data) {
  let m = {}; try { m = data.json(); } catch (x) {}
  const tag = 'tasks', at = Date.now(), list = () => self.registration.getNotifications({ tag }).catch(() => []);
  const quiet = (await list()).length > 0;
  await self.registration.showNotification(m.title || 'You have tasks to do', { body: m.body || '', icon: 'icon-192.png', tag, renotify: !quiet, silent: quiet, data: { at } });
  // iPhones ignore the tag and would pile them up, so the older ones are closed here
  const all = await list(), mine = n => n.data && n.data.at === at;
  if (all.some(mine)) for (const n of all) if (!mine(n)) n.close();
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('/')));
});
