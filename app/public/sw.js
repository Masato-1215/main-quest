// Service Worker。ホーム画面アプリとして動くためのものと、毎朝の通知の受け取り。
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// 通知が届いたら、必ず表示する（iPhone は表示しないと通知の権限を外されることがある）
self.addEventListener("push", (event) => {
  let data = { title: "SYSTEM", body: "クエストが届きました。", url: "/" };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    // 中身が読めなくても、決まった文で表示する
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "main-quest",
      data: { url: data.url },
    }),
  );
});

// 通知をタップしたら、開いているアプリを前に出す。なければ開く
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
