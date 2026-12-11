/**
 * 作業日に軸（作家・個人開発・本業）を割り振る。
 *
 * 例：12月の配分が「作家5・個人開発5・本業2」で、作業日が12日あるとき、
 * 同じ軸が続きすぎないように、日付の順に混ぜて割り振る。
 *
 * 考え方：「ここまでの日数なら、この軸は本来これだけ進んでいるはず」という理想の回数と、
 * 実際に割り振った回数の差（遅れ）がいちばん大きい軸を、その日に当てる。
 * こうすると、回数の多い軸は多めに、少ない軸はまばらに、自然に散らばる。
 *
 * 配分より作業日が多いときは、余った日を「予備日」（axis = null）にする。
 * 予備日は、できなかった回を取り返すか、好きな軸を進める日。
 *
 * 後の PR で、AI がこの割り振りを見直せるようにする。これはその土台と、AI が使えないときの代わり。
 */
import { addDays, lastDayOf, weekdayOf, type LocalDate } from "./date";

export interface Quota {
  axis: string;
  count: number;
}

export interface Assignment {
  date: LocalDate;
  /** null は予備日 */
  axis: string | null;
}

export interface AssignInput {
  /** 割り振り直す作業日（順番は問わない） */
  days: LocalDate[];
  /** その月の軸ごとの回数 */
  quotas: Quota[];
  /** もう決まっていて動かさない日（過ぎた日など）。この分は回数から先に引く */
  locked?: Assignment[];
}

export function assignAxes({ days, quotas, locked = [] }: AssignInput): Assignment[] {
  // 動かさない日で使った分を引いた、残りの回数
  const remaining = quotas.map((q) => ({
    axis: q.axis,
    count: Math.max(0, q.count - locked.filter((l) => l.axis === q.axis).length),
  }));
  const total = remaining.reduce((sum, q) => sum + q.count, 0);
  const assigned = new Map(remaining.map((q) => [q.axis, 0]));

  const sorted = [...days].sort();
  return sorted.map((date, i) => {
    if (i >= total) return { date, axis: null };

    // i+1 日目までの理想の回数との差が、いちばん大きい軸を選ぶ（同じなら配分に書かれた順）
    let best: string | null = null;
    let bestLag = -Infinity;
    for (const q of remaining) {
      const done = assigned.get(q.axis) ?? 0;
      if (done >= q.count) continue;
      const lag = (q.count * (i + 1)) / total - done;
      if (lag > bestLag + 1e-9) {
        best = q.axis;
        bestLag = lag;
      }
    }
    if (best !== null) assigned.set(best, (assigned.get(best) ?? 0) + 1);
    return { date, axis: best };
  });
}

/** 軸ごとに、配分の回数と、割り振った回数を並べる（カレンダーの上に出す数字） */
export function quotaProgress(quotas: Quota[], assignments: Assignment[]) {
  return quotas.map((q) => ({
    axis: q.axis,
    planned: q.count,
    assigned: assignments.filter((a) => a.axis === q.axis).length,
  }));
}

// ---- 曜日のパターン ----

/**
 * 作業する曜日の設定（"12345" = 月〜金。0 = 日曜 … 6 = 土曜）を読む。
 * 0〜6 以外の文字は無視し、重ならないよう小さい順にそろえる
 */
export function parseWeekdays(text: string): number[] {
  return [...new Set([...text].filter((c) => /[0-6]/.test(c)).map(Number))].sort((a, b) => a - b);
}

/** 曜日の設定を保存する形（"12345"）にする */
export function formatWeekdays(days: number[]): string {
  return parseWeekdays(days.join("")).join("");
}

/**
 * その月のうち、from の日以降で、決めた曜日に当たる日を並べる。
 * 予定タブで手で付けなくても、この日が作業日になる
 */
export function patternDays(args: { month: string; from: LocalDate; weekdays: number[] }): LocalDate[] {
  const last = lastDayOf(args.month);
  const first = `${args.month}-01`;
  const days: LocalDate[] = [];
  for (let d = args.from > first ? args.from : first; d <= last; d = addDays(d, 1)) {
    if (args.weekdays.includes(weekdayOf(d))) days.push(d);
  }
  return days;
}
