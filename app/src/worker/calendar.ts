/**
 * 作業日のカレンダーの API。
 *
 * 作業日を付けたり外したりするたびに、その月の「今日以降」の作業日に軸を割り振り直す。
 * 昨日までの日は、もうクエストが出て判定も済んでいるので動かさない。
 */
import { assignAxes, type Assignment } from "@main-quest/core";
import { Hono } from "hono";
import type { AppBindings } from "./env";
import { todayFor } from "./user";

export const calendarRoutes = new Hono<AppBindings>();

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

calendarRoutes.get("/calendar", async (c) => {
  const userId = c.get("userId");
  const today = await todayFor(c.env.DB, userId, c.env.TIME_ZONE);
  const month = c.req.query("month") ?? today.slice(0, 7);
  if (!MONTH.test(month)) return c.json({ error: "invalid_month" }, 400);
  return c.json(await loadMonth(c.env.DB, userId, month, today));
});

calendarRoutes.put("/calendar/:date", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const date = c.req.param("date");
  if (!DATE.test(date)) return c.json({ error: "invalid_date" }, 400);

  const today = await todayFor(db, userId, c.env.TIME_ZONE);
  if (date < today) return c.json({ error: "past_date" }, 400);

  const body = await c.req.json<{ work?: unknown }>().catch(() => ({ work: undefined }));
  if (typeof body.work !== "boolean") return c.json({ error: "invalid_body" }, 400);

  if (body.work) {
    await db
      .prepare("INSERT INTO work_days (user_id, date, axis) VALUES (?, ?, NULL) ON CONFLICT(user_id, date) DO NOTHING")
      .bind(userId, date)
      .run();
  } else {
    await db.prepare("DELETE FROM work_days WHERE user_id = ? AND date = ?").bind(userId, date).run();
  }

  const month = date.slice(0, 7);
  await reassign(db, userId, month, today);
  return c.json(await loadMonth(db, userId, month, today));
});

/** その月の今日以降の作業日に、軸を割り振り直して保存する */
export async function reassign(db: D1Database, userId: string, month: string, today: string) {
  const { days, quotas } = await readMonth(db, userId, month);
  const locked = days.filter((d) => d.date < today);
  const open = days.filter((d) => d.date >= today).map((d) => d.date);
  const result = assignAxes({ days: open, quotas, locked });
  if (result.length === 0) return;
  await db.batch(
    result.map((a) =>
      db.prepare("UPDATE work_days SET axis = ? WHERE user_id = ? AND date = ?").bind(a.axis, userId, a.date),
    ),
  );
}

/**
 * その月の作業日と、軸ごとの回数の配分を読む。
 * 配分は、月の目標 JSON で決めた回数があればそれ、なければロードマップの基本の回数（例：8・8・4）。
 */
export async function readMonth(db: D1Database, userId: string, month: string) {
  const [days, monthly, defaults] = await db.batch([
    db
      .prepare("SELECT date, axis FROM work_days WHERE user_id = ? AND date LIKE ? ORDER BY date")
      .bind(userId, `${month}-%`),
    db.prepare("SELECT axis, count FROM monthly_sessions WHERE user_id = ? AND month = ?").bind(userId, month),
    db.prepare("SELECT axis, count FROM default_sessions WHERE user_id = ?").bind(userId),
  ]);
  const monthlyQuotas = (monthly?.results ?? []) as unknown as { axis: string; count: number }[];
  const defaultQuotas = (defaults?.results ?? []) as unknown as { axis: string; count: number }[];
  return {
    days: (days?.results ?? []) as unknown as Assignment[],
    quotas: monthlyQuotas.length > 0 ? monthlyQuotas : defaultQuotas,
    quotaSource: monthlyQuotas.length > 0 ? ("monthly" as const) : ("default" as const),
  };
}

async function loadMonth(db: D1Database, userId: string, month: string, today: string) {
  const { days, quotas, quotaSource } = await readMonth(db, userId, month);
  return { month, today, days, quotas, quotaSource };
}
