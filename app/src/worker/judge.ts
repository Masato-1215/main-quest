/**
 * 毎朝の判定。前日までのまだ判定していない日を、古い順に1日ずつ判定する。
 * 計算は @main-quest/core の applyDay に任せ、ここでは DB の読み書きだけをする。
 *
 * 判定した日は報告が締め切られる。今は「クエストを受け取る」ときに判定する
 * （毎朝の自動作成と通知の PR で、決まった時刻に走るようにする）。
 */
import {
  applyDay,
  isTrialDay,
  NEW_PLAYER,
  type PlayerState,
  type Quest,
  type QuestKind,
  type StatKey,
} from "@main-quest/core";

/** 最後に判定した日の状態。まだ1日も判定していなければ、初期状態 */
export async function playerState(db: D1Database, userId: string): Promise<{ state: PlayerState; lastDate: string | null }> {
  const row = await db
    .prepare(
      "SELECT date, xp_after, stats_after_json FROM quest_days WHERE user_id = ? AND judged_at IS NOT NULL ORDER BY date DESC LIMIT 1",
    )
    .bind(userId)
    .first<{ date: string; xp_after: number; stats_after_json: string }>();
  if (!row) return { state: NEW_PLAYER, lastDate: null };
  return {
    state: { xp: row.xp_after, stats: { ...NEW_PLAYER.stats, ...(JSON.parse(row.stats_after_json) as PlayerState["stats"]) } },
    lastDate: row.date,
  };
}

function nextDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** today より前の、まだ判定していない日を全部判定する。判定した日の数を返す */
export async function settle(db: D1Database, userId: string, today: string): Promise<number> {
  const { results: days } = await db
    .prepare("SELECT date FROM quest_days WHERE user_id = ? AND judged_at IS NULL AND date < ? ORDER BY date")
    .bind(userId, today)
    .all<{ date: string }>();
  if (days.length === 0) return 0;

  let { state } = await playerState(db, userId);
  const user = await db.prepare("SELECT start_date FROM users WHERE id = ?").bind(userId).first<{ start_date: string | null }>();
  for (const { date } of days) {
    // 試運転の日は、締め切りだけをして、状態は前の日のまま。罰も積まない
    if (isTrialDay(date, user?.start_date ?? null)) {
      await db
        .prepare(
          `UPDATE quest_days SET judged_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), trial = 1, xp_delta = 0,
             xp_after = ?, stats_after_json = ?, penalty_next = 0, result_json = '{"trial":true}'
           WHERE user_id = ? AND date = ? AND judged_at IS NULL`,
        )
        .bind(state.xp, JSON.stringify(state.stats), userId, date)
        .run();
      continue;
    }
    const [questRows, reportRows, extraRows] = await db.batch([
      db.prepare("SELECT id, kind, target, stats_json FROM quests WHERE user_id = ? AND date = ?").bind(userId, date),
      db.prepare("SELECT quest_id, actual FROM reports WHERE user_id = ? AND date = ?").bind(userId, date),
      db.prepare("SELECT axis FROM extra_logs WHERE user_id = ? AND date = ?").bind(userId, date),
    ]);
    // クエスト以外にやったこと。経験値を足すだけで、達成・罰には関わらない
    const extras = (extraRows?.results ?? []) as { axis: string }[];
    const quests: Quest[] = ((questRows?.results ?? []) as { id: number; kind: QuestKind; target: number; stats_json: string }[]).map(
      (q) => ({ id: String(q.id), kind: q.kind, target: q.target, stats: JSON.parse(q.stats_json) as StatKey[] }),
    );
    const reports = ((reportRows?.results ?? []) as { quest_id: number; actual: number }[]).map((r) => ({
      questId: String(r.quest_id),
      actual: r.actual,
    }));

    const r = applyDay({ state, day: date, nextDay: nextDate(date), quests, reports, extras });
    const goalIds = new Set(quests.filter((q) => q.kind === "goal").map((q) => q.id));
    const goalJudged = r.judgement.quests.filter((j) => goalIds.has(j.questId));
    const goalRatio = goalJudged.length === 0 ? null : goalJudged.reduce((s, j) => s + j.ratio, 0) / goalJudged.length;

    // judged_at IS NULL の条件で、同時に2回走っても1回だけ書く
    await db
      .prepare(
        `UPDATE quest_days SET judged_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), cleared = ?, ratio = ?, goal_ratio = ?,
           xp_delta = ?, xp_after = ?, stats_after_json = ?, penalty_next = ?, result_json = ?
         WHERE user_id = ? AND date = ? AND judged_at IS NULL`,
      )
      .bind(
        r.judgement.cleared ? 1 : 0,
        r.judgement.ratio,
        goalRatio,
        r.xpDelta,
        r.after.xp,
        JSON.stringify(r.after.stats),
        r.penaltyNext,
        JSON.stringify({
          earned: r.xp.earned,
          extra: r.extraEarned,
          lost: r.xp.lost,
          statGains: r.xp.statGains,
          levelBefore: r.levelBefore,
          levelAfter: r.levelAfter,
        }),
        userId,
        date,
      )
      .run();
    state = r.after;
  }
  return days.length;
}

/** 直近に判定した日の結果（今日の画面に出す） */
export async function lastJudgement(db: D1Database, userId: string, before: string) {
  const row = await db
    .prepare(
      `SELECT date, cleared, ratio, xp_delta, penalty_next, result_json FROM quest_days
       WHERE user_id = ? AND judged_at IS NOT NULL AND trial = 0 AND date < ? ORDER BY date DESC LIMIT 1`,
    )
    .bind(userId, before)
    .first<{ date: string; cleared: number; ratio: number; xp_delta: number; penalty_next: number; result_json: string }>();
  if (!row) return null;
  const detail = JSON.parse(row.result_json) as { levelBefore: number; levelAfter: number };
  return {
    date: row.date,
    cleared: row.cleared === 1,
    ratio: row.ratio,
    xpDelta: row.xp_delta,
    penaltyNext: row.penalty_next,
    levelBefore: detail.levelBefore,
    levelAfter: detail.levelAfter,
  };
}
