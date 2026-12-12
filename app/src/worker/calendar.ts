/**
 * 作業日のカレンダーの API。
 *
 * 作業日は、決めた曜日（既定は月〜金）から自動で入る（ensureWorkDays）。手で付け外しするのは任意。
 * 作業日を付けたり外したりするたびに、その月の「今日以降」の作業日に軸を割り振り直す。
 * 昨日までの日は、もうクエストが出て判定も済んでいるので動かさない。
 */
import { addDays, assignAxes, formatWeekdays, monthOf, parseWeekdays, patternDays, type Assignment } from "@main-quest/core";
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

/**
 * 作業する曜日を変える（/calendar/:date より先に置く）。明日以降の今月の作業日を、新しい曜日で入れ直す
 * （今日の分は、もうクエストが出ているかもしれないので動かさない）
 */
calendarRoutes.put("/calendar/pattern", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const body = await c.req.json<{ weekdays?: unknown }>().catch(() => ({ weekdays: undefined }));
  if (!Array.isArray(body.weekdays) || !body.weekdays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) {
    return c.json({ error: "invalid_body" }, 400);
  }
  const weekdays = formatWeekdays(body.weekdays as number[]);
  const today = await todayFor(db, userId, c.env.TIME_ZONE);
  const month = monthOf(today);
  const tomorrow = addDays(today, 1);
  const days = patternDays({ month, from: tomorrow, weekdays: parseWeekdays(weekdays) });
  await db.batch([
    db.prepare("UPDATE users SET work_weekdays = ? WHERE id = ?").bind(weekdays, userId),
    db.prepare("DELETE FROM work_days WHERE user_id = ? AND date >= ? AND date LIKE ?").bind(userId, tomorrow, `${month}-%`),
    ...days.map((d) =>
      db.prepare("INSERT INTO work_days (user_id, date, axis) VALUES (?, ?, NULL) ON CONFLICT(user_id, date) DO NOTHING").bind(userId, d),
    ),
  ]);
  await reassign(db, userId, month, today);
  return c.json(await loadMonth(db, userId, month, today));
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

/**
 * 曜日のパターンから、今月の作業日を自動で入れる。今日以降に作業日が1つもない月だけ
 * （月が変わった朝や、まだ予定を作っていないとき）。手で付けた予定は動かさない
 */
export async function ensureWorkDays(db: D1Database, userId: string, today: string) {
  const month = monthOf(today);
  const [user, future] = await db.batch([
    db.prepare("SELECT work_weekdays FROM users WHERE id = ?").bind(userId),
    db.prepare("SELECT 1 FROM work_days WHERE user_id = ? AND date >= ? AND date LIKE ? LIMIT 1").bind(userId, today, `${month}-%`),
  ]);
  if ((future?.results.length ?? 0) > 0) return;
  const weekdays = parseWeekdays(((user?.results[0] as { work_weekdays?: string } | undefined)?.work_weekdays) ?? "");
  const days = patternDays({ month, from: today, weekdays });
  if (days.length === 0) return;
  await db.batch(
    days.map((d) =>
      db.prepare("INSERT INTO work_days (user_id, date, axis) VALUES (?, ?, NULL) ON CONFLICT(user_id, date) DO NOTHING").bind(userId, d),
    ),
  );
  await reassign(db, userId, month, today);
}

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
  const [{ days, quotas, quotaSource }, user, logs] = await Promise.all([
    readMonth(db, userId, month),
    db.prepare("SELECT work_weekdays FROM users WHERE id = ?").bind(userId).first<{ work_weekdays: string }>(),
    // クエスト以外にやったこと。作業日でない日でも、その日は作業した日として見せる
    db
      .prepare("SELECT date, axis FROM extra_logs WHERE user_id = ? AND date LIKE ? ORDER BY date, id")
      .bind(userId, `${month}-%`)
      .all<{ date: string; axis: string }>(),
  ]);
  return { month, today, days, quotas, quotaSource, weekdays: parseWeekdays(user?.work_weekdays ?? ""), logs: logs.results };
}
