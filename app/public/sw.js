// Service Worker。ホーム画面アプリとして動くための最小限。
// 毎朝の通知（push イベント）は、通知のプルリクエストでここに足す。
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
