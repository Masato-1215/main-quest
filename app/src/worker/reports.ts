/**
 * 報告の API。
 *
 * 1. POST /reports/extract … 報告の文（音声入力でも文字でも）から、AI がクエストごとの数とメモを抜き出す。保存はしない
 * 2. POST /reports         … 利用者が確認・修正した数とメモを保存する
 *
 * 報告できるのは「今日」と「昨日」のクエストのうち、まだ判定していない日。
 * 昨日の分の締め切りは、翌朝の判定のとき。
 */
import { monthOf } from "@main-quest/core";
import { Hono } from "hono";
import { callStructured, monthCostJpy } from "./ai/client";
import { EXTRACT_SYSTEM, ExtractOutput, extractUserPrompt } from "./ai/extractPrompt";
import { budgetState, JPY_PER_USD, MODELS } from "./ai/pricing";
import type { AppBindings } from "./env";
import { todayFor } from "./user";

export const reportRoutes = new Hono<AppBindings>();

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 報告を受け付ける日か（今日か昨日で、まだ判定していない日） */
async function isOpen(db: D1Database, userId: string, timeZone: string, date: string) {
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

reportRoutes.post("/reports/extract", async (c) => {
  const userId = c.get("userId");
  const body = await c.req.json<{ date?: unknown; text?: unknown }>().catch(() => ({}) as Record<string, unknown>);
  const date = typeof body.date === "string" ? body.date : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!DATE.test(date) || text === "" || text.length > 4000) return c.json({ error: "invalid_body" }, 400);
  if (!(await isOpen(c.env.DB, userId, c.env.TIME_ZONE, date))) return c.json({ error: "closed" }, 400);

  const quests = await questsOf(c.env.DB, userId, date);
  if (quests.length === 0) return c.json({ entries: [] });

  // 予算を超えていたら AI を使わず、空の下書きを返す（画面で手で入れる）
  const month = monthOf(date);
  const cost = await monthCostJpy(c.env.DB, userId, month, JPY_PER_USD);
  if (budgetState(cost.jpy) === "over") return c.json({ entries: [], ai: false });

  try {
    const out = await callStructured({
      env: c.env,
      userId,
      month,
      purpose: "extract",
      model: MODELS.extract,
      effort: "low",
      system: EXTRACT_SYSTEM,
      user: extractUserPrompt(quests, text),
      schema: ExtractOutput,
      maxTokens: 4000,
    });
    const ids = new Set(quests.map((q) => q.id));
    const entries = out.entries
      .filter((e) => ids.has(e.quest_id) && Number.isFinite(e.actual) && e.actual >= 0)
      .map((e) => ({ quest_id: e.quest_id, actual: e.actual, memo: e.memo.trim() }));
    return c.json({ entries, ai: true });
  } catch (err) {
    console.error("extract failed:", err);
    return c.json({ entries: [], ai: false });
  }
});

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
