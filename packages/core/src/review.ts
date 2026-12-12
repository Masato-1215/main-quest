/**
 * 月の振り返りの数字。月が変わった朝に、先月の分をまとめる。
 * AI はこの数字を見て「どの軸が進んだか・ずれた理由」を文章にする。
 */
import { axisBalance, type AxisBalance, type BalanceDay } from "./balance";
import { firstDayOf, type LocalDate } from "./date";
import type { Quota } from "./workdays";

export interface ReviewDay extends BalanceDay {
  /** 判定した日なら、全部達成したか。判定していない日は null */
  cleared: boolean | null;
  xpDelta: number | null;
}

export interface MonthReview {
  month: string;
  axes: AxisBalance[];
  /** 判定した日の数・そのうち全部達成した日の数 */
  judgedDays: number;
  clearedDays: number;
  /** 月の経験値の増減の合計 */
  xpTotal: number;
}

/** month の全部の日（月末まで）を過ぎたものとして、軸ごとの進み具合と月の合計を出す */
export function monthReview(args: {
  month: string;
  nextMonth: string;
  quotas: Quota[];
  days: ReviewDay[];
  /** クエスト以外にやったことの記録 */
  extras?: { date: LocalDate; axis: string }[];
}): MonthReview {
  const days = args.days.filter((d) => d.date.startsWith(args.month));
  const judged = days.filter((d) => d.cleared !== null);
  const today: LocalDate = firstDayOf(args.nextMonth);
  return {
    month: args.month,
    axes: axisBalance({ quotas: args.quotas, days, today, extras: (args.extras ?? []).filter((e) => e.date.startsWith(args.month)) }),
    judgedDays: judged.length,
    clearedDays: judged.filter((d) => d.cleared).length,
    xpTotal: judged.reduce((s, d) => s + (d.xpDelta ?? 0), 0),
  };
}
