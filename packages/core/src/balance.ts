/**
 * 軸ごとの進み具合（今月）。どの軸が予定より遅れているかを出す。
 *
 * - planned   … 今月の作業回数の目標（例：作家 8回）
 * - scheduled … カレンダーでその軸に割り当てた日の数（今月ぶん全部）
 * - past      … そのうち、もう過ぎた日の数（今日より前）
 * - done      … 過ぎた日の「目標クエストの達成度」の合計。半分だけやった日は 0.5 回と数える
 * - behind    … past − done。予定どおりなら 0
 * - lagging   … 1回分以上遅れているか
 *
 * 判定が済んでいない日（goalRatio が null）は、まだ 0 回として数える。
 * 予備日に遅れている軸を進めた日（creditAxis）は、その軸の done にだけ足す（past には足さないので、遅れが減る）。
 * クエスト以外にやったことの記録（extras）も、1件を1回として done に足す。今日の分もすぐ数える。
 */
import type { LocalDate } from "./date";
import type { Quota } from "./workdays";

export interface BalanceDay {
  date: LocalDate;
  /** その日の作業の軸。予備日・作業日でない日は null */
  axis: string | null;
  /** その日の目標クエストの達成度（0〜1）。判定前や目標クエストがない日は null */
  goalRatio: number | null;
  /** 予備日に進めた軸。その軸の「できた回数」に数える */
  creditAxis?: string | null;
}

export interface AxisBalance {
  axis: string;
  planned: number;
  scheduled: number;
  past: number;
  done: number;
  behind: number;
  lagging: boolean;
}

export function axisBalance(args: {
  quotas: Quota[];
  days: BalanceDay[];
  today: LocalDate;
  extras?: { date: LocalDate; axis: string }[];
}): AxisBalance[] {
  return args.quotas.map((q) => {
    const mine = args.days.filter((d) => d.axis === q.axis);
    const past = mine.filter((d) => d.date < args.today);
    const credited = args.days.filter((d) => d.axis === null && d.creditAxis === q.axis && d.date < args.today);
    const extra = (args.extras ?? []).filter((e) => e.axis === q.axis && e.date <= args.today).length;
    const done = round1([...past, ...credited].reduce((s, d) => s + clamp01(d.goalRatio ?? 0), 0) + extra);
    const behind = round1(Math.max(0, past.length - done));
    return {
      axis: q.axis,
      planned: q.count,
      scheduled: mine.length,
      past: past.length,
      done,
      behind,
      lagging: behind >= 1,
    };
  });
}

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}
function round1(n: number) {
  return Math.round(n * 10) / 10;
}
