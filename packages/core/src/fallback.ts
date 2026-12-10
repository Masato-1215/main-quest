/**
 * AI が使えないとき（API の失敗、予算の上限）の、決まった形のクエストと、
 * AI が作ったクエストをルールに合わせて整える処理。
 * 通知が止まらないように、AI がなくても最低限の数字つきクエストを出せるようにする。
 */
import type { QuestKind, StatKey } from "./progress";
import type { MonthlyPlan } from "./roadmap";

export interface QuestDraft {
  kind: QuestKind;
  axis: string;
  title: string;
  target: number;
  unit: string;
  reason: string;
  stats: StatKey[];
}

/** 軸ごとに、ふつう伸びる能力値（AI が使えないときの目安） */
const AXIS_STATS: Record<string, StatKey[]> = {
  作家: ["creativity"],
  個人開発: ["creativity"],
  本業: ["intellect"],
  英語: ["intellect", "charm"],
  筋トレ: ["vitality"],
  読書: ["intellect"],
};

export function fallbackQuests(args: {
  /** 今日が作業日ならその軸。予備日は "予備"、作業日でなければ null */
  workAxis: string | null;
  habits: { name: string; axis: string | null }[];
  penaltyCount: number;
}): QuestDraft[] {
  const quests: QuestDraft[] = [];

  if (args.workAxis !== null) {
    const axis = args.workAxis === "予備" ? "予備日" : args.workAxis;
    quests.push({
      kind: "goal",
      axis,
      title: args.workAxis === "予備" ? "遅れている軸の作業を進める" : `${axis}の作業を進める`,
      target: 90,
      unit: "分",
      reason: "今月の目標の作業回数を消化するため。",
      stats: AXIS_STATS[axis] ?? ["creativity"],
    });
  }

  for (const habit of args.habits) {
    const key = habit.axis ?? habit.name;
    quests.push({
      kind: "habit",
      axis: key,
      title: habit.name,
      target: 30,
      unit: "分",
      reason: "毎日の習慣を途切れさせないため。",
      stats: AXIS_STATS[key] ?? ["endurance"],
    });
  }

  for (let i = 0; i < args.penaltyCount; i++) {
    quests.push({
      kind: "penalty",
      axis: "罰",
      title: "未達成の原因と、今日の対策を書く",
      target: 3,
      unit: "行",
      reason: "前日のクエストが未達成のため。",
      stats: ["endurance"],
    });
  }
  return quests;
}

/**
 * AI が作ったクエストを、ルールに合うように整える。
 * - 作業日でない日の目標クエストは外す
 * - 目標の数が 0 以下のものは外す
 * - 罰クエストは指定の数ちょうどにする（多ければ削り、足りなければ決まった形で足す）
 */
export function normalizeQuests(
  drafts: QuestDraft[],
  rules: { workAxis: string | null; penaltyCount: number },
): QuestDraft[] {
  const kept = drafts.filter((q) => q.target > 0 && (q.kind !== "goal" || rules.workAxis !== null));
  const penalties = kept.filter((q) => q.kind === "penalty").slice(0, rules.penaltyCount);
  const missing = Math.max(0, rules.penaltyCount - penalties.length);
  const added = fallbackQuests({ workAxis: null, habits: [], penaltyCount: missing });
  return [...kept.filter((q) => q.kind !== "penalty"), ...penalties, ...added];
}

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
 * クエストは断れない決まりなので、作り直せるのは「AI が使えずにできた標準のクエストで、まだ何も報告していない日」か
 * 「クエストが1つもない日」だけ。判定が済んだ日は作り直せない。
 */
export function canRedoQuests(day: {
  questCount: number;
  source: "ai" | "fallback";
  reportCount: number;
  judged: boolean;
}): boolean {
  if (day.judged || day.reportCount > 0) return false;
  return day.questCount === 0 || day.source === "fallback";
}
