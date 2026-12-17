/**
 * 月の切り替え。月が変わった朝（毎朝の処理の中、判定のあと・クエスト作成の前）に1回だけ走る。
 *
 * 1. 先月の数字をまとめる（core の monthReview）
 * 2. AI が、先月の振り返りと、今月の目標・作業回数を作る
 *    - 今月の目標を自分で取り込み済みなら、目標はそのまま使い、振り返りだけを作る
 *    - AI が使えなければ、四半期の目標から決まった形の目標を作る
 * 3. 今月の目標を保存し、作業日を割り振り直す
 */
import { fallbackMonthPlan, firstDayOf, isTrialDay, monthOf, monthReview, parseMonthlyPlan, prevMonth, type MonthlyPlan, type MonthReview } from "@main-quest/core";
import { callStructured, monthCostJpy } from "./ai/client";
import { MONTH_SYSTEM, MonthOutput, monthUserPrompt } from "./ai/monthPrompt";
import { budgetState, JPY_PER_USD, MODELS } from "./ai/pricing";
import { readMonth } from "./calendar";
import type { Env } from "./env";
import { saveMonthlyPlan } from "./goals";
import { buildContext } from "./quests";

export interface MonthPlan {
  month: string;
  source: "ai" | "fallback" | "imported";
  message: string;
  review: (MonthReview & { summary: string; comments: { axis: string; comment: string }[] }) | null;
}

/** 今月の切り替えをまだしていなければする。今回切り替えたら、その内容を返す。失敗しても例外を投げない */
export async function ensureMonthSafe(env: Env, userId: string, today: string): Promise<MonthPlan | null> {
  try {
    return await ensureMonth(env, userId, today);
  } catch (err) {
    console.error("month rollover failed:", err);
    return null;
  }
}

/** 今月の切り替えをまだしていなければする。今回切り替えたら、その内容を返す */
export async function ensureMonth(env: Env, userId: string, today: string): Promise<MonthPlan | null> {
  const db = env.DB;
  const month = monthOf(today);
  const claim = await db
    .prepare("INSERT INTO month_plans (user_id, month, status) VALUES (?, ?, 'pending') ON CONFLICT(user_id, month) DO NOTHING")
    .bind(userId, month)
    .run();
  if (claim.meta.changes !== 1) return null;

  try {
    const plan = await buildMonth(env, userId, month, today);
    await db
      .prepare("UPDATE month_plans SET status = ?, source = ?, message = ?, review_json = ? WHERE user_id = ? AND month = ?")
      .bind(plan ? "done" : "skipped", plan?.source ?? null, plan?.message ?? null, plan?.review ? JSON.stringify(plan.review) : null, userId, month)
      .run();
    return plan;
  } catch (err) {
    // 途中で失敗したら行を消し、次の朝（か次の定時実行）にやり直せるようにする
    await db.prepare("DELETE FROM month_plans WHERE user_id = ? AND month = ? AND status = 'pending'").bind(userId, month).run();
    throw err;
  }
}

async function buildMonth(env: Env, userId: string, month: string, today: string): Promise<MonthPlan | null> {
  const db = env.DB;
  const last = prevMonth(month);
  const [counts, lastDays, lastGoalsRes, lastQuestsRes, defaultsRes] = await db.batch([
    db
      .prepare(
        "SELECT (SELECT COUNT(*) FROM goals WHERE user_id = ?1) AS all_goals, (SELECT COUNT(*) FROM goals WHERE user_id = ?1 AND level = 'monthly' AND period = ?2) AS month_goals",
      )
      .bind(userId, month),
    db
      .prepare(
        `SELECT w.date, w.axis, d.goal_ratio, d.cleared, d.xp_delta, d.work_axis AS credit_axis FROM work_days w
         LEFT JOIN quest_days d ON d.user_id = w.user_id AND d.date = w.date
         WHERE w.user_id = ?1 AND w.date LIKE ?2
         UNION
         SELECT d.date, NULL, d.goal_ratio, d.cleared, d.xp_delta, d.work_axis FROM quest_days d
         WHERE d.user_id = ?1 AND d.date LIKE ?2 AND NOT EXISTS (SELECT 1 FROM work_days w WHERE w.user_id = d.user_id AND w.date = d.date)`,
      )
      .bind(userId, `${last}-%`),
    db.prepare("SELECT axis, title, measure FROM goals WHERE user_id = ? AND level = 'monthly' AND period = ? ORDER BY sort_order").bind(userId, last),
    db
      .prepare(
        `SELECT q.date, q.title, q.target, q.unit,
                COALESCE((SELECT SUM(r.actual) FROM reports r WHERE r.quest_id = q.id), 0) AS actual,
                (SELECT r.memo FROM reports r WHERE r.quest_id = q.id AND r.memo IS NOT NULL ORDER BY r.id DESC LIMIT 1) AS memo
         FROM quests q WHERE q.user_id = ? AND q.date LIKE ? ORDER BY q.date, q.sort_order LIMIT 150`,
      )
      .bind(userId, `${last}-%`),
    db.prepare("SELECT axis, count FROM default_sessions WHERE user_id = ?").bind(userId),
  ]);
  const c = (counts?.results[0] ?? {}) as { all_goals?: number; month_goals?: number };
  // ロードマップをまだ取り込んでいなければ、何も作らない
  if (!c.all_goals) return null;
  const imported = (c.month_goals ?? 0) > 0;

  type DayRow = {
    date: string;
    axis: string | null;
    goal_ratio: number | null;
    cleared: number | null;
    xp_delta: number | null;
    credit_axis: string | null;
  };
  const user = await db.prepare("SELECT start_date FROM users WHERE id = ?").bind(userId).first<{ start_date: string | null }>();
  // 試運転の日は振り返りに数えない
  const dayRows = ((lastDays?.results ?? []) as DayRow[]).filter((d) => !isTrialDay(d.date, user?.start_date ?? null));
  const hasHistory = dayRows.some((d) => d.cleared !== null);
  const { quotas } = await readMonth(db, userId, last);
  // クエスト以外にやったことも、軸の回数に数える（試運転の日の分は数えない）
  const { results: extraRows } = await db
    .prepare("SELECT date, axis FROM extra_logs WHERE user_id = ? AND date LIKE ?")
    .bind(userId, `${last}-%`)
    .all<{ date: string; axis: string }>();
  const extras = extraRows.filter((e) => !isTrialDay(e.date, user?.start_date ?? null));
  const numbers = hasHistory
    ? monthReview({
        month: last,
        nextMonth: month,
        quotas,
        extras,
        days: dayRows.map((d) => ({
          date: d.date,
          axis: d.axis,
          goalRatio: d.goal_ratio,
          creditAxis: d.axis === null ? d.credit_axis : null,
          cleared: d.cleared === null ? null : d.cleared === 1,
          xpDelta: d.xp_delta,
        })),
      })
    : null;

  // 目標を自分で取り込み済みで、振り返る記録もなければ、AI を呼ぶ必要がない
  if (imported && !numbers) return { month, source: "imported", message: `${monthLabel(month)}の目標は取り込み済みです。`, review: null };

  const context = await buildContext(db, userId, today);
  const defaults = (defaultsRes?.results ?? []) as { axis: string; count: number }[];
  const cost = await monthCostJpy(db, userId, month, JPY_PER_USD);

  let out: MonthOutput | null = null;
  // キーが未登録なら AI を呼ばずに決まった形にする（月の切り替えもクエストも止めない）
  if (env.ANTHROPIC_API_KEY && budgetState(cost.jpy) !== "over") {
    try {
      out = await callStructured({
        env,
        userId,
        month,
        purpose: "month",
        model: MODELS.think,
        effort: "high",
        system: MONTH_SYSTEM,
        user: monthUserPrompt({
          month,
          context,
          review: numbers,
          lastGoals: (lastGoalsRes?.results ?? []) as { axis: string; title: string; measure: string | null }[],
          lastQuests: (lastQuestsRes?.results ?? []) as Parameters<typeof monthUserPrompt>[0]["lastQuests"],
          defaultSessions: defaults,
        }),
        schema: MonthOutput,
        maxTokens: 16000,
      });
    } catch (err) {
      console.error("month generation fell back:", err);
    }
  }

  const review = numbers
    ? { ...numbers, summary: out?.review.summary ?? "", comments: out?.review.axes ?? [] }
    : null;

  if (imported) {
    return { month, source: "imported", message: `${monthLabel(month)}の目標は取り込み済みです。先月の振り返りを記録しました。`, review };
  }

  // AI の目標を、取り込みと同じ検査に通す。通らなければ決まった形にする
  const parsed = out ? parseMonthlyPlan({ month, sessions: out.sessions, goals: out.goals }) : null;
  const ok = parsed?.ok === true && parsed.value.goals.length > 0;
  const plan: MonthlyPlan = ok ? parsed.value : fallbackMonthPlan(month, context.quarterGoals, defaults);
  await saveMonthlyPlan(db, userId, plan, today < firstDayOf(month) ? firstDayOf(month) : today);
  return {
    month,
    source: ok ? "ai" : "fallback",
    message: ok && out ? out.message : `${monthLabel(month)}の目標を設定しました。AIに接続できなかったため、四半期の目標から作っています。`,
    review,
  };
}

function monthLabel(month: string) {
  return `${Number(month.slice(5, 7))}月`;
}

/** 今月の切り替えの結果（画面に出す） */
export async function monthPlanOf(db: D1Database, userId: string, month: string) {
  const row = await db
    .prepare("SELECT month, status, source, message, review_json FROM month_plans WHERE user_id = ? AND month = ?")
    .bind(userId, month)
    .first<{ month: string; status: string; source: string | null; message: string | null; review_json: string | null }>();
  if (!row || row.status !== "done") return null;
  return {
    month: row.month,
    source: row.source,
    message: row.message,
    review: row.review_json ? (JSON.parse(row.review_json) as MonthPlan["review"]) : null,
  };
}
