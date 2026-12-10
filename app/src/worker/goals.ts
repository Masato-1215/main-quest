/**
 * 目標の取り込みと読み出しの API。
 *
 * 取り込みは「上書き」：
 * - ロードマップ … その人の最終ゴール・年・四半期の目標を全部消して、入れ直す
 * - 月の目標 … その月の目標と作業回数を消して、入れ直す
 * - 習慣 … 同じ名前の習慣がまだなければ足す（あれば、画面で直した内容を守るため触らない）
 * - 基本の作業回数・メモ … ロードマップに書かれていれば入れ直す
 * 消すのと入れるのを1回のまとまり（batch）で実行するので、途中で失敗しても半端に残らない。
 */
import {
  habitsFromRoadmap,
  monthOf,
  monthlyPlanToGoals,
  parseMonthlyPlan,
  parseRoadmap,
  roadmapToGoals,
  type GoalRow,
  type MonthlyPlan,
} from "@main-quest/core";
import { Hono } from "hono";
import { reassign } from "./calendar";
import type { AppBindings } from "./env";
import { monthPlanOf } from "./month";
import { todayFor } from "./user";

export const goalRoutes = new Hono<AppBindings>();

goalRoutes.post("/import/roadmap", async (c) => {
  const body = await c.req.json().catch(() => undefined);
  const parsed = parseRoadmap(body);
  if (!parsed.ok) return c.json({ error: "invalid_json", details: parsed.errors }, 400);

  const db = c.env.DB;
  const userId = c.get("userId");
  const goals = roadmapToGoals(parsed.value);
  const habits = habitsFromRoadmap(parsed.value);

  await db.batch([
    db
      .prepare("DELETE FROM goals WHERE user_id = ? AND level IN ('final', 'yearly', 'quarterly')")
      .bind(userId),
    ...goals.map((g) => insertGoal(db, userId, g)),
    ...habits.map((h) =>
      db
        .prepare(
          "INSERT INTO habits (user_id, name, axis, note, goal_text, supports_axis) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, name) DO NOTHING",
        )
        .bind(userId, h.name, h.axis, h.note, h.goalText, h.supportsAxis),
    ),
    db.prepare("DELETE FROM default_sessions WHERE user_id = ?").bind(userId),
    ...parsed.value.monthly_sessions.map((s) =>
      db
        .prepare("INSERT INTO default_sessions (user_id, axis, count) VALUES (?, ?, ?)")
        .bind(userId, s.axis, s.count),
    ),
    db
      .prepare(
        "INSERT INTO roadmap_notes (user_id, notes_json) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET notes_json = excluded.notes_json, imported_at = excluded.imported_at",
      )
      .bind(userId, JSON.stringify(parsed.value.notes)),
  ]);

  const count = (level: string) => goals.filter((g) => g.level === level).length;
  return c.json({
    final: count("final"),
    yearly: count("yearly"),
    quarterly: count("quarterly"),
    habits: habits.map((h) => h.name),
    monthlySessions: parsed.value.monthly_sessions,
  });
});

goalRoutes.post("/import/monthly", async (c) => {
  const body = await c.req.json().catch(() => undefined);
  const parsed = parseMonthlyPlan(body);
  if (!parsed.ok) return c.json({ error: "invalid_json", details: parsed.errors }, 400);

  const db = c.env.DB;
  const userId = c.get("userId");
  const plan = parsed.value;
  const goals = await saveMonthlyPlan(db, userId, plan, await todayFor(db, userId, c.env.TIME_ZONE));
  return c.json({ month: plan.month, goals, sessions: plan.sessions });
});

/**
 * 月の目標と作業回数を、その月の分だけ入れ直す。取り込みと、月初に AI が作るときの両方で使う。
 * 回数の配分が変わるので、その月の今日以降の作業日を割り振り直す。入れた目標の数を返す
 */
export async function saveMonthlyPlan(db: D1Database, userId: string, plan: MonthlyPlan, today: string) {
  const goals = monthlyPlanToGoals(plan);
  await db.batch([
    db
      .prepare("DELETE FROM goals WHERE user_id = ? AND level = 'monthly' AND period = ?")
      .bind(userId, plan.month),
    db.prepare("DELETE FROM monthly_sessions WHERE user_id = ? AND month = ?").bind(userId, plan.month),
    ...goals.map((g) => insertGoal(db, userId, g)),
    ...plan.sessions.map((s) =>
      db
        .prepare("INSERT INTO monthly_sessions (user_id, month, axis, count) VALUES (?, ?, ?, ?)")
        .bind(userId, plan.month, s.axis, s.count),
    ),
  ]);
  await reassign(db, userId, plan.month, today);
  return goals.length;
}

/** 取り込んだ目標を全部返す（進み具合の画面は後の PR。今は取り込みの確認用） */
goalRoutes.get("/goals", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const [goals, sessions, habits, defaults] = await db.batch([
    db
      .prepare(
        "SELECT id, level, axis, period, title, measure, sessions, status FROM goals WHERE user_id = ? ORDER BY period, axis, sort_order",
      )
      .bind(userId),
    db.prepare("SELECT month, axis, count FROM monthly_sessions WHERE user_id = ? ORDER BY month").bind(userId),
    db
      .prepare("SELECT id, name, axis, note, goal_text, supports_axis FROM habits WHERE user_id = ? AND active = 1")
      .bind(userId),
    db.prepare("SELECT axis, count FROM default_sessions WHERE user_id = ?").bind(userId),
  ]);
  const today = await todayFor(db, userId, c.env.TIME_ZONE);
  return c.json({
    plan: await monthPlanOf(db, userId, monthOf(today)),
    goals: goals?.results ?? [],
    sessions: sessions?.results ?? [],
    habits: habits?.results ?? [],
    defaultSessions: defaults?.results ?? [],
  });
});

function insertGoal(db: D1Database, userId: string, g: GoalRow) {
  return db
    .prepare(
      "INSERT INTO goals (user_id, level, axis, period, title, measure, sessions, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(userId, g.level, g.axis, g.period, g.title, g.measure, g.sessions, g.sortOrder);
}
