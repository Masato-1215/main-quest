/**
 * 通知の API。
 *
 * - GET    /push/settings  … 毎朝の時刻、登録した端末の数、サーバーの公開鍵
 * - PUT    /push/settings  … 毎朝の時刻を変える
 * - POST   /push/subscribe … この端末で通知を受け取る
 * - DELETE /push/subscribe … この端末で通知を受け取るのをやめる
 * - POST   /push/test      … 試しに通知を送る
 */
import { isValidTime } from "@main-quest/core";
import { Hono } from "hono";
import type { AppBindings } from "../env";
import { notifyUser, vapidKeys } from "./store";

export const pushRoutes = new Hono<AppBindings>();

pushRoutes.get("/push/settings", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const [user, count, keys] = await Promise.all([
    db.prepare("SELECT notify_time FROM users WHERE id = ?").bind(userId).first<{ notify_time: string }>(),
    db.prepare("SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = ?").bind(userId).first<{ n: number }>(),
    vapidKeys(db),
  ]);
  return c.json({ notifyTime: user?.notify_time ?? "07:00", devices: count?.n ?? 0, publicKey: keys.publicKey });
});

pushRoutes.put("/push/settings", async (c) => {
  const body = await c.req.json<{ notifyTime?: unknown }>().catch(() => ({}) as Record<string, unknown>);
  if (typeof body.notifyTime !== "string" || !isValidTime(body.notifyTime)) return c.json({ error: "invalid_time" }, 400);
  await c.env.DB.prepare("UPDATE users SET notify_time = ? WHERE id = ?").bind(body.notifyTime, c.get("userId")).run();
  return c.json({ notifyTime: body.notifyTime });
});

const B64URL = /^[A-Za-z0-9_-]+$/;

pushRoutes.post("/push/subscribe", async (c) => {
  const body = await c.req
    .json<{ endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }>()
    .catch(() => ({}) as Record<string, never>);
  const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
  const p256dh = typeof body.keys?.p256dh === "string" ? body.keys.p256dh : "";
  const auth = typeof body.keys?.auth === "string" ? body.keys.auth : "";
  let https = false;
  try {
    https = new URL(endpoint).protocol === "https:";
  } catch {
    // 下で弾く
  }
  if (!https || endpoint.length > 2000 || !B64URL.test(p256dh) || !B64URL.test(auth)) {
    return c.json({ error: "invalid_subscription" }, 400);
  }
  await c.env.DB.prepare(
    `INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth) VALUES (?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
  )
    .bind(endpoint, c.get("userId"), p256dh, auth)
    .run();
  return c.json({ ok: true });
});

pushRoutes.delete("/push/subscribe", async (c) => {
  const body = await c.req.json<{ endpoint?: unknown }>().catch(() => ({}) as Record<string, unknown>);
  if (typeof body.endpoint !== "string") return c.json({ error: "invalid_body" }, 400);
  await c.env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?")
    .bind(body.endpoint, c.get("userId"))
    .run();
  return c.json({ ok: true });
});

pushRoutes.post("/push/test", async (c) => {
  const sent = await notifyUser(
    c.env.DB,
    c.get("userId"),
    { title: "SYSTEM", body: "通知の接続を確認しました。", url: "/" },
    c.env.APP_ORIGIN,
  );
  return c.json({ sent });
});
