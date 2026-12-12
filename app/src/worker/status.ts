/**
 * ステータスと、軸ごとの進み具合の API。
 *
 * - GET /status  … レベル・経験値・能力値と、最近の判定
 * - GET /balance … 今月の軸ごとの進み具合と、残りの日数に対するペース、習慣の実施率
 */
import { axisBalance, habitRates, isTrialDay, levelOf, monthOf, monthPace, STAT_KEYS, STATS, xpForLevel } from "@main-quest/core";
import { Hono } from "hono";
import { readMonth } from "./calendar";
import type { AppBindings } from "./env";
import { playerState } from "./judge";
import { todayFor } from "./user";

export const statusRoutes = new Hono<AppBindings>();

statusRoutes.get("/status", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const { state } = await playerState(db, userId);
  const level = levelOf(state.xp);
  const { results: history } = await db
    .prepare(
      `SELECT date, cleared, ratio, xp_delta, penalty_next FROM quest_days
       WHERE user_id = ? AND judged_at IS NOT NULL AND trial = 0 ORDER BY date DESC LIMIT 14`,
    )
    .bind(userId)
    .all<{ date: string; cleared: number; ratio: number; xp_delta: number; penalty_next: number }>();
  return c.json({
    level,
    xp: state.xp,
    levelXp: xpForLevel(level),
    nextLevelXp: xpForLevel(level + 1),
    stats: STAT_KEYS.map((key) => ({ key, label: STATS[key], value: state.stats[key] })),
    history: history.map((h) => ({
      date: h.date,
      cleared: h.cleared === 1,
      ratio: h.ratio,
      xpDelta: h.xp_delta,
      penaltyNext: h.penalty_next,
    })),
  });
});

statusRoutes.get("/balance", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const today = await todayFor(db, userId, c.env.TIME_ZONE);
  const { month, start, axes } = await monthBalance(db, userId, today);
  const { results: habitRows } = await db
    .prepare(
      `SELECT q.axis, q.title, q.date, q.target,
              CASE WHEN EXISTS (SELECT 1 FROM extra_logs e WHERE e.user_id = q.user_id AND e.date = q.date AND e.axis = q.axis)
                   THEN q.target  -- 同じ軸のことを「やったことを記録」していれば、その日はやった日
                   ELSE COALESCE((SELECT SUM(r.actual) FROM reports r WHERE r.quest_id = q.id), 0) END AS actual
       FROM quests q JOIN quest_days d ON d.user_id = q.user_id AND d.date = q.date
       WHERE q.user_id = ? AND q.kind = 'habit' AND q.date LIKE ? AND d.trial = 0 AND q.date >= ?`,
    )
    .bind(userId, `${month}-%`, start ?? `${month}-01`)
    .all<{ axis: string; title: string; date: string; target: number; actual: number }>();
  return c.json({
    month,
    today,
    axes: axes.map((a) => ({ ...a, pace: monthPace({ planned: a.planned, done: a.done, today, month, start }) })),
    habits: habitRates(habitRows, today),
  });
});

/**
 * 今月の軸ごとの進み具合（試運転の日は数えない）。
 * 予備日に遅れている軸を進めた日と、クエスト以外にやったことの記録は、その軸のできた回数に数える
 */
export async function monthBalance(db: D1Database, userId: string, today: string) {
  const month = monthOf(today);
  const [{ days, quotas }, questDays, user, extras] = await Promise.all([
    readMonth(db, userId, month),
    db
      .prepare("SELECT date, goal_ratio, work_axis FROM quest_days WHERE user_id = ? AND date LIKE ?")
      .bind(userId, `${month}-%`)
      .all<{ date: string; goal_ratio: number | null; work_axis: string | null }>(),
    db.prepare("SELECT start_date FROM users WHERE id = ?").bind(userId).first<{ start_date: string | null }>(),
    db
      .prepare("SELECT date, axis FROM extra_logs WHERE user_id = ? AND date LIKE ?")
      .bind(userId, `${month}-%`)
      .all<{ date: string; axis: string }>(),
  ]);
  const start = user?.start_date ?? null;
  const byDate = new Map(questDays.results.map((r) => [r.date, r]));
  const axes = axisBalance({
    quotas,
    today,
    // クエスト以外にやったこと（試運転の日の分は数えない）
    extras: extras.results.filter((e) => !isTrialDay(e.date, start)),
    days: days
      .filter((d) => !isTrialDay(d.date, start))
      .map((d) => ({
        date: d.date,
        axis: d.axis,
        goalRatio: byDate.get(d.date)?.goal_ratio ?? null,
        creditAxis: d.axis === null ? byDate.get(d.date)?.work_axis : null,
      })),
  });
  return { month, start, axes };
}
