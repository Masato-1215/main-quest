/**
 * 今月の進み具合を、バーと％と「残りの日数に対するペース」で見せるための数字。
 *
 * - percent  … できた回数 ÷ 今月の目標の回数（100% で止める）
 * - expected … 今日の朝の時点で、本来できているはずの回数（目標 × 過ぎた日数 ÷ 月の日数）
 * - status   … expected より1回分以上少なければ behind、1回分以上多ければ ahead
 *
 * 本格開始の日（start）が月の途中なら、その日から月末までを「月の日数」として数える（試運転の日は数えない）。
 */
import { daysBetween, firstDayOf, lastDayOf, type LocalDate } from "./date";

export interface Pace {
  percent: number;
  expected: number;
  /** 目標まであと何回 */
  remaining: number;
  /** 今日を含めて、月末まで何日 */
  daysLeft: number;
  status: "ahead" | "onTrack" | "behind";
}

export function monthPace(args: {
  planned: number;
  done: number;
  today: LocalDate;
  month: string;
  /** 本格開始の日。なければ月の1日から数える */
  start?: LocalDate | null;
}): Pace {
  const first = firstDayOf(args.month);
  const from = args.start && args.start > first ? args.start : first;
  const last = lastDayOf(args.month);
  const total = Math.max(1, daysBetween(from, last) + 1);
  const elapsed = clamp(daysBetween(from, args.today), 0, total);
  const expected = round1((args.planned * elapsed) / total);
  const gap = args.done - expected;
  return {
    percent: percentOf(args.done, args.planned),
    expected,
    remaining: round1(Math.max(0, args.planned - args.done)),
    daysLeft: clamp(daysBetween(args.today < from ? from : args.today, last) + 1, 0, total),
    status: gap <= -1 ? "behind" : gap >= 1 ? "ahead" : "onTrack",
  };
}

/** done ÷ total を、0〜100 の整数の％にする。total が 0 なら 0 */
export function percentOf(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((done / total) * 100)));
}

/**
 * 今月の習慣の実施率。過ぎた日と、今日すでに終えた分を数える（今日をまだやっていないだけで率を下げない）
 */
export function habitRates(
  quests: { axis: string; title: string; date: LocalDate; target: number; actual: number }[],
  today: LocalDate,
): { axis: string; title: string; done: number; days: number; percent: number }[] {
  const byAxis = new Map<string, { title: string; done: number; days: number }>();
  for (const q of [...quests].sort((a, b) => a.date.localeCompare(b.date))) {
    const finished = q.actual >= q.target;
    if (q.date > today || (q.date === today && !finished)) continue;
    const row = byAxis.get(q.axis) ?? { title: q.title, done: 0, days: 0 };
    row.title = q.title;
    row.days += 1;
    if (finished) row.done += 1;
    byAxis.set(q.axis, row);
  }
  return [...byAxis].map(([axis, r]) => ({ axis, ...r, percent: percentOf(r.done, r.days) }));
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
function round1(n: number) {
  return Math.round(n * 10) / 10;
}
