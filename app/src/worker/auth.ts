/**
 * ログイン（12月版）。
 *
 * 利用者は1人なので、パスワード1つで入る。入れたら、ランダムな合言葉を
 * HttpOnly の Cookie に入れて端末に覚えさせる（JavaScript からは読めない）。
 * iPhone のホーム画面アプリを開くたびにログインし直さなくていいよう、有効期限は長めにする。
 * 公開するときは、この仕組みを本格的な登録・ログインに差し替える。
 */
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { randomToken, safeEqual, sha256Hex } from "./crypto";
import type { AppBindings } from "./env";

export const SESSION_COOKIE = "mq_session";
const SESSION_DAYS = 365;
/** 15分間に何回までパスワードを間違えてよいか */
const MAX_FAILURES = 10;

export const authRoutes = new Hono<AppBindings>();

authRoutes.post("/login", async (c) => {
  const db = c.env.DB;

  const recent = await db
    .prepare(
      "SELECT COUNT(*) AS n FROM login_failures WHERE failed_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-15 minutes')",
    )
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= MAX_FAILURES) {
    return c.json({ error: "too_many_attempts" }, 429);
  }

  const body = await c.req.json<{ password?: unknown }>().catch(() => ({ password: undefined }));
  const password = typeof body.password === "string" ? body.password : "";
  if (!c.env.APP_PASSWORD || !(await safeEqual(password, c.env.APP_PASSWORD))) {
    await db.prepare("INSERT INTO login_failures DEFAULT VALUES").run();
    return c.json({ error: "invalid_password" }, 401);
  }

  const userId = c.env.OWNER_USER_ID;
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.batch([
    db
      .prepare("INSERT INTO users (id, time_zone) VALUES (?, ?) ON CONFLICT(id) DO NOTHING")
      .bind(userId, c.env.TIME_ZONE),
    db
      .prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
      .bind(await sha256Hex(token), userId, expires.toISOString()),
    db.prepare("DELETE FROM login_failures"),
  ]);

  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === "https:",
    sameSite: "Lax",
    path: "/",
    expires,
  });
  return c.json({ userId });
});

authRoutes.post("/logout", async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?")
      .bind(await sha256Hex(token))
      .run();
  }
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
  return c.json({ ok: true });
});

/** ログインしていなければ 401 を返す。していれば userId を後の処理に渡す */
export const requireLogin = createMiddleware<AppBindings>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return c.json({ error: "unauthorized" }, 401);

  const row = await c.env.DB.prepare(
    "SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
  )
    .bind(await sha256Hex(token))
    .first<{ user_id: string }>();
  if (!row) return c.json({ error: "unauthorized" }, 401);

  c.set("userId", row.user_id);
  await next();
});
