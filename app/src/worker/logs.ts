/**
 * クエスト以外にやったことの記録の API（土日に小説を書いた、クエスト以外の勉強をした など）。
 *
 * - GET    /logs?date=YYYY-MM-DD … その日の記録
 * - POST   /logs                 … 軸を選んで記録する（同じ日・同じ軸はまとめて1件）
 * - PUT    /logs/:id             … 時間とメモ（任意）
 * - DELETE /logs/:id             … 取り消す
 *
 * 記録できるのは、クエストの記録と同じく「今日」と「まだ判定していない昨日」。
 * 今月の進捗の回数にすぐ数え、経験値は翌朝の判定で足す（judge.ts）。
 */
import { isLogAxis } from "@main-quest/core";
import { Hono } from "hono";
import type { AppBindings } from "./env";
import { isOpen } from "./reports";

export const logRoutes = new Hono<AppBindings>();

const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function logsOf(db: D1Database, userId: string, date: string) {
  const { results } = await db
    .prepare("SELECT id, date, axis, minutes, memo FROM extra_logs WHERE user_id = ? AND date = ? ORDER BY id")
    .bind(userId, date)
    .all<{ id: number; date: string; axis: string; minutes: number | null; memo: string | null }>();
  return results;
}

logRoutes.get("/logs", async (c) => {
  const date = c.req.query("date") ?? "";
  if (!DATE.test(date)) return c.json({ error: "invalid_date" }, 400);
  return c.json({ date, logs: await logsOf(c.env.DB, c.get("userId"), date) });
});

logRoutes.post("/logs", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const body = await c.req.json<{ date?: unknown; axis?: unknown }>().catch(() => ({}) as Record<string, unknown>);
  const date = typeof body.date === "string" ? body.date : "";
  const axis = typeof body.axis === "string" ? body.axis : "";
  if (!DATE.test(date) || !isLogAxis(axis)) return c.json({ error: "invalid_body" }, 400);
  if (!(await isOpen(db, userId, c.env.TIME_ZONE, date))) return c.json({ error: "closed" }, 400);
  await db
    .prepare("INSERT INTO extra_logs (user_id, date, axis) VALUES (?, ?, ?) ON CONFLICT(user_id, date, axis) DO NOTHING")
    .bind(userId, date, axis)
    .run();
  return c.json({ date, logs: await logsOf(db, userId, date) });
});

logRoutes.put("/logs/:id", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const log = await findOpenLog(c.env.DB, userId, c.env.TIME_ZONE, Number(c.req.param("id")));
  if (typeof log === "string") return c.json({ error: log }, log === "not_found" ? 404 : 400);
  const body = await c.req.json<{ minutes?: unknown; memo?: unknown }>().catch(() => ({}) as Record<string, unknown>);
  const minutes =
    typeof body.minutes === "number" && Number.isFinite(body.minutes) && body.minutes >= 0 && body.minutes <= 1440 ? body.minutes : null;
  const memo = typeof body.memo === "string" && body.memo.trim() !== "" ? body.memo.trim().slice(0, 500) : null;
  await db.prepare("UPDATE extra_logs SET minutes = ?, memo = ? WHERE id = ? AND user_id = ?").bind(minutes, memo, log.id, userId).run();
  return c.json({ date: log.date, logs: await logsOf(db, userId, log.date) });
});

logRoutes.delete("/logs/:id", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const log = await findOpenLog(db, userId, c.env.TIME_ZONE, Number(c.req.param("id")));
  if (typeof log === "string") return c.json({ error: log }, log === "not_found" ? 404 : 400);
  await db.prepare("DELETE FROM extra_logs WHERE id = ? AND user_id = ?").bind(log.id, userId).run();
  return c.json({ date: log.date, logs: await logsOf(db, userId, log.date) });
});

/** 自分の記録で、まだ締め切られていない日のものか */
async function findOpenLog(db: D1Database, userId: string, timeZone: string, id: number) {
  if (!Number.isInteger(id)) return "not_found" as const;
  const log = await db
    .prepare("SELECT id, date FROM extra_logs WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .first<{ id: number; date: string }>();
  if (!log) return "not_found" as const;
  if (!(await isOpen(db, userId, timeZone, log.date))) return "closed" as const;
  return log;
}
