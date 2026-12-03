self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'Pengingat ujian', body: 'Ada ujian yang akan segera dimulai.' };
  }

  const title = typeof payload.title === 'string' ? payload.title : 'Pengingat ujian';
  const appUrl = new URL('.', self.registration.scope).href;
  const appIcon = new URL('app-icon.svg', self.registration.scope).href;
  const options = {
    body: typeof payload.body === 'string' ? payload.body : 'Ujian akan segera dimulai.',
    icon: appIcon,
    badge: appIcon,
    tag: typeof payload.tag === 'string' ? payload.tag : 'focus-study-exam',
    data: { url: appUrl },
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) return client.focus();
    }
    return self.clients.openWindow(event.notification.data?.url || new URL('.', self.registration.scope).href);
  })());
});
