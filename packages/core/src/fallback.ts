/**
 * AI が使えないときの、決まった形の月の目標と、今日のクエストを作り直してよいかの決まり。
 * 毎日のクエストは AI を使わず daily.ts のルールで作る。
 */
import type { MonthlyPlan } from "./roadmap";

// ---- 月の目標 ----

/**
 * 月初に AI が使えないときの、今月の目標：四半期の目標を、軸ごとに1つ「進める」目標にする。
 * 作業回数は基本の回数。なければ、時間の使い方のルール（作家8・個人開発8・本業4）。
 */
export function fallbackMonthPlan(
  month: string,
  quarterGoals: { axis: string; title: string; measure: string | null }[],
  defaults: { axis: string; count: number }[],
): MonthlyPlan {
  const seen = new Set<string>();
  const goals = quarterGoals
    .filter((g) => {
      if (seen.has(g.axis)) return false;
      seen.add(g.axis);
      return true;
    })
    .map((g) => ({
      axis: g.axis,
      goal: `四半期の目標「${g.title}」を進める`,
      done_when: g.measure ? `月末に「${g.measure}」への進み具合を記録した` : "月末に進み具合を記録した",
    }));
  const sessions = defaults.length
    ? defaults
    : [
        { axis: "作家", count: 8 },
        { axis: "個人開発", count: 8 },
        { axis: "本業", count: 4 },
      ];
  return { month, sessions, goals };
}

// ---- 作り直し ----

/**
 * 今日のクエストを作り直してよいか。
 * クエストは断れない決まりなので、作り直せるのは「ルールか標準の形で作ったクエストで、まだ何も記録していない日」か
 * 「クエストが1つもない日」だけ。判定が済んだ日は作り直せない（AI が作っていた頃の日は作り直さない）。
 */
export function canRedoQuests(day: {
  questCount: number;
  source: "ai" | "fallback" | "rule";
  reportCount: number;
  judged: boolean;
}): boolean {
  if (day.judged || day.reportCount > 0) return false;
  return day.questCount === 0 || day.source !== "ai";
}
