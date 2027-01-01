// 通知を受け取って表示する。ページの保存（オフライン表示）はしない。
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* 中身がなくても、通知は必ず出す */ }
  e.waitUntil(registration.showNotification(m.title ?? 'CAMPUS', { body: m.body ?? '', tag: m.tag ?? 'campus', icon: 'icons/Icon-192.png' }));
});
addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => {
    const open = all.find((c) => c.url.startsWith(registration.scope));
    return open ? open.focus() : clients.openWindow(registration.scope);
  }));
});
