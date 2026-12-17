/**
 * 今日のクエストの API。
 *
 * - GET  /quests/today    … 今日のクエスト（まだなければ null）
 * - POST /quests/today    … 前日までを判定し、今日のクエストを作る（もうあれば、作り直さずにそれを返す）
 * - POST /quests/today/redo … 空の日・ルールで作って記録前の日だけ、作り直す
 * - POST /quests/:id/done … ワンタップで完了（done: false で取り消し）
 * - POST /quests/:id/amount … やった量をそのまま決める（−／＋ボタン。ワンタップの完了もこれで目標の数にする）
 *
 * クエストは1日1回、AI を使わずルール（core の dailyQuests）で作る。利用者は断ったり差し替えたりできない。
 */
import { canRedoQuests, clampAmount, dailyQuests, isTrialDay, monthOf, SPARE, spareAxis, tapAmount, type StatKey } from "@main-quest/core";
import { Hono } from "hono";
import { monthCostJpy } from "./ai/client";
import { BUDGET, budgetState, JPY_PER_USD } from "./ai/pricing";
import type { QuestContext } from "./ai/questPrompt";
import { ensureWorkDays } from "./calendar";
import type { AppBindings, Env } from "./env";
import { lastJudgement, settle } from "./judge";
import { ensureMonthSafe } from "./month";
import { isOpen } from "./reports";
import { monthBalance } from "./status";
import { todayFor } from "./user";

export const questRoutes = new Hono<AppBindings>();

questRoutes.get("/quests/today", async (c) => {
  const userId = c.get("userId");
  const today = await todayFor(c.env.DB, userId, c.env.TIME_ZONE);
  return c.json({ today, day: await loadDay(c.env.DB, userId, today), last: await lastJudgement(c.env.DB, userId, today) });
});

/** 昨日の分（報告の締め切り前なら報告できる） */
questRoutes.get("/quests/yesterday", async (c) => {
  const userId = c.get("userId");
  const today = await todayFor(c.env.DB, userId, c.env.TIME_ZONE);
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  const date = d.toISOString().slice(0, 10);
  return c.json({ date, day: await loadDay(c.env.DB, userId, date) });
});

questRoutes.post("/quests/today", async (c) => {
  const userId = c.get("userId");
  const today = await todayFor(c.env.DB, userId, c.env.TIME_ZONE);
  // 前日までを判定し（罰クエストの数が決まる）、月が変わっていれば今月の目標を作ってから、今日のクエストを作る
  await settle(c.env.DB, userId, today);
  await ensureMonthSafe(c.env, userId, today);
  const day = (await loadDay(c.env.DB, userId, today)) ?? (await createDay(c.env, userId, today));
  return c.json({ today, day, last: await lastJudgement(c.env.DB, userId, today) });
});

/**
 * 今日のクエストを作り直す。クエストが1つもない日か、ルールで作って記録前の日だけ
 * （決まりは core の canRedoQuests）。罰クエストの数は前日の判定から同じに決まる
 */
questRoutes.post("/quests/today/redo", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const today = await todayFor(db, userId, c.env.TIME_ZONE);
  const row = await db
    .prepare(
      `SELECT d.source, d.judged_at IS NOT NULL AS judged,
              (SELECT COUNT(*) FROM quests q WHERE q.user_id = d.user_id AND q.date = d.date) AS quests,
              (SELECT COUNT(*) FROM reports r WHERE r.user_id = d.user_id AND r.date = d.date) AS reports
       FROM quest_days d WHERE d.user_id = ? AND d.date = ?`,
    )
    .bind(userId, today)
    .first<{ source: "ai" | "fallback" | "rule"; judged: number; quests: number; reports: number }>();
  if (!row) return c.json({ error: "no_day" }, 400);
  const ok = canRedoQuests({ questCount: row.quests, source: row.source, reportCount: row.reports, judged: row.judged === 1 });
  if (!ok) return c.json({ error: "cannot_redo" }, 400);

  await db.batch([
    db.prepare("DELETE FROM quests WHERE user_id = ? AND date = ?").bind(userId, today),
    db.prepare("DELETE FROM quest_days WHERE user_id = ? AND date = ?").bind(userId, today),
  ]);
  const day = await createDay(c.env, userId, today);
  return c.json({ today, day, last: await lastJudgement(db, userId, today) });
});

/**
 * ワンタップの完了。目標までの残りを「タップの記録」として足す。done: false なら、タップの記録だけを消す
 * （数やメモを入れた記録は残す）。判定は翌朝、この記録の数から今までどおりに行う
 */
questRoutes.post("/quests/:id/done", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ done?: unknown }>().catch(() => ({ done: undefined }));
  if (!Number.isInteger(id) || typeof body.done !== "boolean") return c.json({ error: "invalid_body" }, 400);

  const quest = await db
    .prepare(
      `SELECT q.date, q.target, COALESCE((SELECT SUM(r.actual) FROM reports r WHERE r.quest_id = q.id), 0) AS actual
       FROM quests q WHERE q.id = ? AND q.user_id = ?`,
    )
    .bind(id, userId)
    .first<{ date: string; target: number; actual: number }>();
  if (!quest) return c.json({ error: "not_found" }, 404);
  if (!(await isOpen(db, userId, c.env.TIME_ZONE, quest.date))) return c.json({ error: "closed" }, 400);

  if (body.done) {
    const amount = tapAmount(quest.target, quest.actual);
    if (amount > 0) {
      await db
        .prepare("INSERT INTO reports (user_id, quest_id, date, actual, source) VALUES (?, ?, ?, ?, 'tap')")
        .bind(userId, id, quest.date, amount)
        .run();
    }
  } else {
    await db.prepare("DELETE FROM reports WHERE user_id = ? AND quest_id = ? AND source = 'tap'").bind(userId, id).run();
  }
  return c.json({ date: quest.date, day: await loadDay(db, userId, quest.date) });
});

/**
 * やった量を決める。数字やメモの記録の数は 0 にして（メモは残す）、この量を1件の記録として置き直す。
 * 量は 0〜目標の2倍に収める。判定は翌朝、この量から行う
 */
questRoutes.post("/quests/:id/amount", async (c) => {
  const userId = c.get("userId");
  const db = c.env.DB;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ actual?: unknown }>().catch(() => ({ actual: undefined }));
  if (!Number.isInteger(id) || typeof body.actual !== "number" || !Number.isFinite(body.actual)) {
    return c.json({ error: "invalid_body" }, 400);
  }
  const quest = await db
    .prepare("SELECT date, target FROM quests WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .first<{ date: string; target: number }>();
  if (!quest) return c.json({ error: "not_found" }, 404);
  if (!(await isOpen(db, userId, c.env.TIME_ZONE, quest.date))) return c.json({ error: "closed" }, 400);

  const amount = clampAmount(body.actual, quest.target);
  await db.batch([
    db.prepare("UPDATE reports SET actual = 0 WHERE user_id = ? AND quest_id = ? AND source <> 'tap'").bind(userId, id),
    db.prepare("DELETE FROM reports WHERE user_id = ? AND quest_id = ? AND source = 'tap'").bind(userId, id),
    ...(amount > 0
      ? [
          db
            .prepare("INSERT INTO reports (user_id, quest_id, date, actual, source) VALUES (?, ?, ?, ?, 'tap')")
            .bind(userId, id, quest.date, amount),
        ]
      : []),
  ]);
  return c.json({ date: quest.date, day: await loadDay(db, userId, quest.date) });
});

questRoutes.get("/usage", async (c) => {
  const userId = c.get("userId");
  const month = monthOf(await todayFor(c.env.DB, userId, c.env.TIME_ZONE));
  const cost = await monthCostJpy(c.env.DB, userId, month, JPY_PER_USD);
  return c.json({ month, costJpy: cost.jpy, calls: cost.calls, ...BUDGET, state: budgetState(cost.jpy) });
});

/**
 * 今日のクエストを作って保存する。AI は使わず、今月の目標・作業日・軸の回転からルールで作る。
 * 作業日がまだ入っていない月は、決めた曜日から自動で入れる。予備日は遅れている軸に当てる
 */
export async function createDay(env: Env, userId: string, today: string) {
  const db = env.DB;
  await ensureWorkDays(db, userId, today);
  const ctx = await buildContext(db, userId, today);
  let workAxis = ctx.workAxis;
  if (workAxis === "予備") workAxis = spareAxis((await monthBalance(db, userId, today)).axes) ?? SPARE;

  const drafts = dailyQuests({
    workAxis,
    habits: ctx.habits.map((h) => ({ name: h.name, axis: h.axis, goalText: h.goal })),
    monthGoals: ctx.monthGoals,
    penaltyCount: ctx.penaltyCount,
  });
  const user = await db.prepare("SELECT start_date FROM users WHERE id = ?").bind(userId).first<{ start_date: string | null }>();
  const message = isTrialDay(today, user?.start_date ?? null)
    ? `試運転中です。記録は経験値・判定・ペナルティに反映されません（本番は ${user?.start_date} から）。`
    : ctx.penaltyCount > 0
      ? "前日のクエストは未達成です。ペナルティを適用します。"
      : "本日のクエストが届きました。";

  await db.batch([
    db
      .prepare(
        "INSERT INTO quest_days (user_id, date, work_axis, penalty_count, message, source) VALUES (?, ?, ?, ?, ?, 'rule') ON CONFLICT(user_id, date) DO NOTHING",
      )
      .bind(userId, today, workAxis, ctx.penaltyCount, message),
    ...drafts.map((q, i) =>
      db
        .prepare(
          "INSERT INTO quests (user_id, date, kind, axis, title, target, unit, reason, stats_json, sort_order, goal_title) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM quests WHERE user_id = ? AND date = ? AND sort_order = ?)",
        )
        .bind(userId, today, q.kind, q.axis, q.title, q.target, q.unit, q.reason, JSON.stringify(q.stats), i, q.goalTitle, userId, today, i),
    ),
  ]);
  return loadDay(db, userId, today);
}

export async function loadDay(db: D1Database, userId: string, date: string) {
  const [dayRows, questRows] = await db.batch([
    db
      .prepare(
        "SELECT date, work_axis, penalty_count, message, source, judged_at IS NOT NULL AS judged FROM quest_days WHERE user_id = ? AND date = ?",
      )
      .bind(userId, date),
    db
      .prepare(
        `SELECT q.id, q.kind, q.axis, q.title, q.target, q.unit, q.reason, q.stats_json, q.goal_title,
                COALESCE((SELECT SUM(r.actual) FROM reports r WHERE r.quest_id = q.id), 0) AS actual,
                (SELECT r.memo FROM reports r WHERE r.quest_id = q.id AND r.memo IS NOT NULL ORDER BY r.id DESC LIMIT 1) AS memo
         FROM quests q WHERE q.user_id = ? AND q.date = ? ORDER BY q.sort_order`,
      )
      .bind(userId, date),
  ]);
  const day = dayRows?.results[0] as Record<string, unknown> | undefined;
  if (!day) return null;
  const quests = ((questRows?.results ?? []) as Record<string, unknown>[]).map(({ stats_json, ...q }) => ({
    ...q,
    stats: JSON.parse(stats_json as string) as StatKey[],
  }));
  return { ...day, judged: day.judged === 1, quests };
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export async function buildContext(db: D1Database, userId: string, today: string): Promise<QuestContext> {
  const month = monthOf(today);
  const year = today.slice(0, 4);
  const quarter = `${year}-Q${Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1}`;

  const [work, prevDay, goals, monthly, defaults, doneDays, habits, notes, recent] = await db.batch([
    db.prepare("SELECT axis FROM work_days WHERE user_id = ? AND date = ?").bind(userId, today),
    db
      .prepare(
        "SELECT date, penalty_next FROM quest_days WHERE user_id = ? AND judged_at IS NOT NULL AND date < ? ORDER BY date DESC LIMIT 1",
      )
      .bind(userId, today),
    db
      .prepare("SELECT level, axis, period, title, measure FROM goals WHERE user_id = ? AND status = 'active' ORDER BY period, axis, sort_order")
      .bind(userId),
    db.prepare("SELECT axis, count FROM monthly_sessions WHERE user_id = ? AND month = ?").bind(userId, month),
    db.prepare("SELECT axis, count FROM default_sessions WHERE user_id = ?").bind(userId),
    db
      .prepare("SELECT axis, COUNT(*) AS n FROM work_days WHERE user_id = ? AND date LIKE ? AND date < ? GROUP BY axis")
      .bind(userId, `${month}-%`, today),
    db.prepare("SELECT name, axis, note, goal_text FROM habits WHERE user_id = ? AND active = 1 ORDER BY id").bind(userId),
    db.prepare("SELECT notes_json FROM roadmap_notes WHERE user_id = ?").bind(userId),
    db
      .prepare("SELECT date, title, target, unit FROM quests WHERE user_id = ? AND date < ? ORDER BY date DESC, sort_order LIMIT 30")
      .bind(userId, today),
  ]);
  type Row = Record<string, unknown>;
  const rows = (r: D1Result | undefined) => (r?.results ?? []) as Row[];

  const workRow = rows(work)[0];
  const allGoals = rows(goals) as { level: string; axis: string; period: string; title: string; measure: string | null }[];
  // 今の期間に目標がなければ、次に来る期間を使う（12月はロードマップが1月から始まるため）
  const pick = (level: string, current: string) => {
    const periods = allGoals.filter((g) => g.level === level && g.period >= current).map((g) => g.period).sort();
    const period = periods[0];
    return allGoals.filter((g) => g.level === level && g.period === period);
  };
  const quota = (rows(monthly).length ? rows(monthly) : rows(defaults)) as { axis: string; count: number }[];
  const done = new Map(rows(doneDays).map((r) => [r.axis as string, r.n as number]));

  // 罰クエストの数は、最後に判定した日の結果から。月が変わっていたら 0（月が変わったらリセット）
  const prev = rows(prevDay)[0] as { date: string; penalty_next: number | null } | undefined;
  const penaltyCount = prev && monthOf(prev.date) === month ? (prev.penalty_next ?? 0) : 0;

  return {
    today,
    weekday: WEEKDAYS[new Date(`${today}T00:00:00Z`).getUTCDay()]!,
    workAxis: workRow ? ((workRow.axis as string | null) ?? "予備") : null,
    penaltyCount,
    monthGoals: allGoals.filter((g) => g.level === "monthly" && g.period === month),
    monthQuota: quota.map((q) => ({ ...q, done: done.get(q.axis) ?? 0 })),
    quarterGoals: pick("quarterly", quarter),
    yearGoals: pick("yearly", year),
    finalGoals: allGoals.filter((g) => g.level === "final"),
    habits: (rows(habits) as { name: string; axis: string | null; note: string | null; goal_text: string | null }[]).map(
      (h) => ({ name: h.name, axis: h.axis, note: h.note, goal: h.goal_text }),
    ),
    notes: JSON.parse((rows(notes)[0]?.notes_json as string | undefined) ?? "[]") as string[],
    recent: rows(recent) as QuestContext["recent"],
  };
}
