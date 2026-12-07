self.addEventListener('push', event => {
  let payload = {title: '새 알림', body: ''};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (error) {
      payload = {title: '새 알림', body: event.data.text()};
    }
  }
  const options = payload.type === 'ISSUE_URGENT_SET'
    ? {body: payload.body, requireInteraction: true, vibrate: [200, 100, 200], tag: 'issue-urgent', renotify: true}
    : {body: payload.body};
  options.data = {storeId: payload.storeId, issueId: payload.issueId, type: payload.type};
  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = event.notification.data || {};
  const params = new URLSearchParams();
  if (Number.isSafeInteger(target.storeId) && target.storeId > 0) params.set('storeId', target.storeId);
  if (Number.isSafeInteger(target.issueId) && target.issueId > 0) params.set('issueId', target.issueId);
  if (typeof target.type === 'string') params.set('notificationType', target.type);
  const url = '/?' + params.toString();
  event.waitUntil(
    self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(clientList => {
      for (const client of clientList) {
        if ('focus' in client && 'navigate' in client) return client.navigate(url).then(next => next && next.focus());
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    })
  );
});
