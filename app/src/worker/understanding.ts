/**
 * AI の理解を直す対話の API。
 *
 * - GET    /understanding        … 今ある決まりと、最近の対話
 * - POST   /understanding/chat   … AI に話しかける。AI が決まりを足したり消したりする
 * - DELETE /understanding/:id    … 決まりを自分で取り消す
 *
 * 決まりは、月の切り替えで目標を決める AI に「必ず従う」として渡される（quests.ts の buildContext）。
 */
import { monthOf } from "@main-quest/core";
import { Hono } from "hono";
import { AiUnavailableError, callStructured, monthCostJpy } from "./ai/client";
import { budgetState, JPY_PER_USD, MODELS } from "./ai/pricing";
import { UNDERSTANDING_SYSTEM, UnderstandingOutput, understandingUserPrompt } from "./ai/understandingPrompt";
import type { AppBindings } from "./env";
import { buildContext } from "./quests";
import { todayFor } from "./user";

export const understandingRoutes = new Hono<AppBindings>();

const TOPIC = "understanding";
/** AI に渡す、直近の対話の数（多いほど費用がかかる） */
const HISTORY = 10;

async function rulesOf(db: D1Database, userId: string) {
  const { results } = await db
    .prepare("SELECT id, text, created_at FROM understandings WHERE user_id = ? AND active = 1 ORDER BY id")
    .bind(userId)
    .all<{ id: number; text: string; created_at: string }>();
  return results;
}

async function historyOf(db: D1Database, userId: string, limit: number) {
  const { results } = await db
    .prepare("SELECT id, role, content FROM chat_messages WHERE user_id = ? AND topic = ? ORDER BY id DESC LIMIT ?")
    .bind(userId, TOPIC, limit)
    .all<{ id: number; role: "user" | "assistant"; content: string }>();
  return results.reverse();
}

understandingRoutes.get("/understanding", async (c) => {
  const userId = c.get("userId");
  const [rules, messages] = await Promise.all([rulesOf(c.env.DB, userId), historyOf(c.env.DB, userId, 30)]);
  return c.json({ rules, messages });
});

understandingRoutes.post("/understanding/chat", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const body = await c.req.json<{ text?: unknown }>().catch(() => ({}) as Record<string, unknown>);
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text === "" || text.length > 2000) return c.json({ error: "invalid_body" }, 400);

  const today = await todayFor(db, userId, c.env.TIME_ZONE);
  const month = monthOf(today);
  // 対話は月の切り替え以外の AI なので、450円を超えたら止める
  const cost = await monthCostJpy(db, userId, month, JPY_PER_USD);
  const state = budgetState(cost.jpy);
  if (state === "stop_extras" || state === "over") return c.json({ error: "budget" }, 400);

  const [context, rules, history] = await Promise.all([
    buildContext(db, userId, today),
    rulesOf(db, userId),
    historyOf(db, userId, HISTORY),
  ]);

  let out: UnderstandingOutput;
  try {
    out = await callStructured({
      env: c.env,
      userId,
      month,
      purpose: "understanding",
      model: MODELS.think,
      effort: "medium",
      system: UNDERSTANDING_SYSTEM,
      user: understandingUserPrompt({ context, rules, history, message: text }),
      schema: UnderstandingOutput,
      maxTokens: 4000,
    });
  } catch (err) {
    console.error("understanding failed:", err);
    return c.json({ error: err instanceof AiUnavailableError ? "ai_unavailable" : "ai_failed" }, 503);
  }

  const ids = new Set(rules.map((r) => r.id));
  const remove = out.remove.filter((id) => ids.has(id));
  const add = out.add.map((t) => t.trim()).filter((t) => t !== "" && t.length <= 300);
  await db.batch([
    db.prepare("INSERT INTO chat_messages (user_id, topic, role, content) VALUES (?, ?, 'user', ?)").bind(userId, TOPIC, text),
    db
      .prepare("INSERT INTO chat_messages (user_id, topic, role, content) VALUES (?, ?, 'assistant', ?)")
      .bind(userId, TOPIC, out.reply),
    ...remove.map((id) =>
      db.prepare("UPDATE understandings SET active = 0 WHERE id = ? AND user_id = ?").bind(id, userId),
    ),
    ...add.map((t) => db.prepare("INSERT INTO understandings (user_id, text) VALUES (?, ?)").bind(userId, t)),
  ]);
  return c.json({
    reply: out.reply,
    added: add,
    removed: rules.filter((r) => remove.includes(r.id)).map((r) => r.text),
    rules: await rulesOf(db, userId),
  });
});

understandingRoutes.delete("/understanding/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "invalid_id" }, 400);
  await c.env.DB.prepare("UPDATE understandings SET active = 0 WHERE id = ? AND user_id = ?").bind(id, c.get("userId")).run();
  return c.json({ rules: await rulesOf(c.env.DB, c.get("userId")) });
});
