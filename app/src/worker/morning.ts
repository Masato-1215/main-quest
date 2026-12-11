/**
 * 毎朝の処理。15分ごとの定時実行（Cron Trigger）から呼ばれる。
 *
 * 利用者ごとに、決めた時刻（既定は 07:00）を過ぎていて、今日まだ走っていなければ：
 *   1. 前日までを判定する（報告の締め切り）
 *   2. 月が変わった朝なら、今月の目標と先月の振り返りを作る
 *   3. 今日のクエストを作る（AI は使わず、今月の目標・作業日・軸の回転からルールで）
 *   4. 登録した端末に通知を送る
 */
import { isMorningDue, toLocalDate, toLocalTime } from "@main-quest/core";
import type { Env } from "./env";
import { settle } from "./judge";
import { ensureMonthSafe } from "./month";
import { notifyUser } from "./push/store";
import { createDay, loadDay } from "./quests";

export async function runMornings(env: Env, now: Date = new Date()) {
  const { results: users } = await env.DB.prepare("SELECT id, time_zone, notify_time, last_morning FROM users").all<{
    id: string;
    time_zone: string;
    notify_time: string;
    last_morning: string | null;
  }>();
  for (const u of users) {
    const today = toLocalDate(now, u.time_zone);
    const due = isMorningDue({ today, now: toLocalTime(now, u.time_zone), notifyTime: u.notify_time, lastRun: u.last_morning });
    if (!due) continue;
    // 先に「今日は走った」と書く。同時に2つ走っても、書けた方だけが続ける
    const claim = await env.DB.prepare(
      "UPDATE users SET last_morning = ? WHERE id = ? AND (last_morning IS NULL OR last_morning < ?)",
    )
      .bind(today, u.id, today)
      .run();
    if (claim.meta.changes !== 1) continue;
    try {
      await runMorning(env, u.id, today);
    } catch (err) {
      console.error("morning failed:", u.id, err);
    }
  }
}

export async function runMorning(env: Env, userId: string, today: string) {
  await settle(env.DB, userId, today);
  // 月が変わった朝なら、今月の目標と先月の振り返りを作る（クエストは今月の目標から作るので、その前に）
  const plan = await ensureMonthSafe(env, userId, today);
  const day = (await loadDay(env.DB, userId, today)) ?? (await createDay(env, userId, today));
  if (!day) return;
  const message = (day as { message?: unknown }).message;
  const questLine = `${typeof message === "string" ? message : "クエストが届きました。"}（${day.quests.length}件）`;
  await notifyUser(
    env.DB,
    userId,
    plan && plan.source !== "imported"
      ? { title: `${Number(plan.month.slice(5))}月の目標`, body: `${plan.message} ${questLine}`, url: "/" }
      : { title: "本日のクエスト", body: questLine, url: "/" },
    env.APP_ORIGIN,
  );
}
