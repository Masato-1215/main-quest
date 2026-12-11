/**
 * 記録の API（任意）。ふだんはクエストのワンタップの完了（quests.ts）で足りる。
 *
 * - POST /reports … 途中までの数や、メモを残す
 *
 * 記録できるのは「今日」と「昨日」のクエストのうち、まだ判定していない日。
 * 昨日の分の締め切りは、翌朝の判定のとき。
 */
import { Hono } from "hono";
import type { AppBindings } from "./env";
import { todayFor } from "./user";

export const reportRoutes = new Hono<AppBindings>();

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 報告を受け付ける日か（今日か昨日で、まだ判定していない日） */
export async function isOpen(db: D1Database, userId: string, timeZone: string, date: string) {
  const today = await todayFor(db, userId, timeZone);
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  if (date !== today && date !== d.toISOString().slice(0, 10)) return false;
  const judged = await db
    .prepare("SELECT 1 FROM quest_days WHERE user_id = ? AND date = ? AND judged_at IS NOT NULL")
    .bind(userId, date)
    .first();
  return judged === null;
}

async function questsOf(db: D1Database, userId: string, date: string) {
  const { results } = await db
    .prepare("SELECT id, title, target, unit FROM quests WHERE user_id = ? AND date = ? ORDER BY sort_order")
    .bind(userId, date)
    .all<{ id: number; title: string; target: number; unit: string }>();
  return results;
}

reportRoutes.post("/reports", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const body = await c.req
    .json<{ date?: unknown; text?: unknown; entries?: unknown }>()
    .catch(() => ({}) as Record<string, unknown>);
  const date = typeof body.date === "string" ? body.date : "";
  if (!DATE.test(date) || !Array.isArray(body.entries)) return c.json({ error: "invalid_body" }, 400);
  if (!(await isOpen(db, userId, c.env.TIME_ZONE, date))) return c.json({ error: "closed" }, 400);

  const ids = new Set((await questsOf(db, userId, date)).map((q) => q.id));
  const entries = (body.entries as Record<string, unknown>[]).filter(
    (e) =>
      typeof e === "object" &&
      e !== null &&
      ids.has(e.quest_id as number) &&
      typeof e.actual === "number" &&
      Number.isFinite(e.actual) &&
      e.actual >= 0,
  );
  if (entries.length === 0) return c.json({ error: "no_entries" }, 400);
  const text = typeof body.text === "string" && body.text.trim() !== "" ? body.text.trim() : null;

  await db.batch(
    entries.map((e) =>
      db
        .prepare("INSERT INTO reports (user_id, quest_id, date, actual, memo, raw_text) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(
          userId,
          e.quest_id,
          date,
          e.actual,
          typeof e.memo === "string" && e.memo.trim() !== "" ? e.memo.trim() : null,
          text,
        ),
    ),
  );
  return c.json({ saved: entries.length });
});
