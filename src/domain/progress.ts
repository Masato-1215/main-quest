import { monthsOfQuarter } from "./dates";
import type { Collections, Goal, GoalLevel } from "./types";

// 経験値とレベルの計算。保存はせず、記録から毎回計算する（記録を消せば経験値も正しく戻る）。
//
// 大事な考え方：「量ではなく目標に近づいたか」。
// 出撃（作業1回）の経験値は小さく、クエストやボスを CLEAR したときに大きく入る。
// 押すだけでは強くなりきれず、目標を倒すと一気に伸びる。

export const EXP = {
  session: 10,
  habit: 5,
  training: 5,
  goal: { quest: 60, boss: 200, chapter: 600, ending: 2000 } satisfies Record<GoalLevel, number>,
} as const;

/** 経験値 → レベル。上のレベルほど必要な経験値が増える（Lv2 に 100、Lv3 に 220 …）。 */
export function levelOf(exp: number): { level: number; current: number; next: number } {
  let level = 1;
  let need = 100;
  let rest = exp;
  while (rest >= need) {
    rest -= need;
    level += 1;
    need = 100 + (level - 1) * 20;
  }
  return { level, current: rest, next: need };
}

type Data = { [K in keyof Collections]: Collections[K][] };

/** ルートごとの経験値（出撃＋そのルートの目標の CLEAR）。 */
export function axisExp(data: Pick<Data, "workLogs" | "goals">, axisId: string): number {
  const sessions = data.workLogs.filter((l) => l.axisId === axisId).length * EXP.session;
  const goals = data.goals
    .filter((g) => g.axisId === axisId && g.status === "done")
    .reduce((sum, g) => sum + EXP.goal[g.level], 0);
  return sessions + goals;
}

/** 主人公（全体）の経験値：すべてのルート＋デイリー＋修練。 */
export function heroExp(data: Pick<Data, "workLogs" | "goals" | "habitChecks" | "trainingLogs">): number {
  const goals = data.goals.filter((g) => g.status === "done").reduce((sum, g) => sum + EXP.goal[g.level], 0);
  return (
    data.workLogs.length * EXP.session +
    goals +
    uniqueDays(data.habitChecks.map((c) => `${c.habitId}:${c.date}`)) * EXP.habit +
    data.trainingLogs.length * EXP.training
  );
}

/** 能力（修練で上がるもの）ごとの回数。 */
export function statsOf(data: Pick<Data, "trainings" | "trainingLogs">): { stat: string; count: number }[] {
  const byId = new Map(data.trainings.map((t) => [t.id, t.stat]));
  const counts = new Map<string, number>();
  for (const log of data.trainingLogs) {
    const stat = byId.get(log.trainingId);
    if (stat) counts.set(stat, (counts.get(stat) ?? 0) + 1);
  }
  // 記録がまだない能力も 0 で出す。
  for (const t of data.trainings) if (t.active && !counts.has(t.stat)) counts.set(t.stat, 0);
  return [...counts].map(([stat, count]) => ({ stat, count }));
}

export type BossHp = {
  /** 残りの HP（0〜1）。 */
  hp: number;
  /** つながるクエストのうち CLEAR した数と全体の数。 */
  quests: { done: number; total: number };
  /** その四半期の、そのルートの出撃の回数と目標回数（目標を決めた月の分だけ）。 */
  sessions: { done: number; target: number };
};

/**
 * ボスの HP。四半期のあいだの攻撃でだんだん減る。
 * 攻撃は2種類：つながるクエストの CLEAR と、その四半期にそのルートで出撃した回数（目標回数に対して）。
 * 両方あれば半分ずつ、片方だけならその分だけで減らす。ボスを CLEAR したら 0。
 * 攻撃の材料（クエストも目標回数も）がなければ HP は満タンのまま。
 */
export function bossHp(
  boss: Goal,
  data: { goals: Goal[]; workLogs?: Collections["workLogs"][]; monthPlans?: Collections["monthPlans"][] },
): BossHp {
  const quests = data.goals.filter((g) => g.parentId === boss.id && g.status !== "dropped");
  const questDone = quests.filter((q) => q.status === "done").length;
  const months = /^\d{4}-Q\d$/.test(boss.period) ? monthsOfQuarter(boss.period) : [];
  const target = (data.monthPlans ?? [])
    .filter((p) => months.includes(p.month))
    .reduce((sum, p) => sum + (p.targets.find((t) => t.axisId === boss.axisId)?.sessions ?? 0), 0);
  const sessionDone = (data.workLogs ?? []).filter((l) => l.axisId === boss.axisId && months.includes(l.date.slice(0, 7))).length;

  const parts: number[] = [];
  if (quests.length > 0) parts.push(questDone / quests.length);
  if (target > 0) parts.push(Math.min(1, sessionDone / target));
  const damage = parts.length === 0 ? 0 : parts.reduce((a, b) => a + b, 0) / parts.length;
  return {
    hp: boss.status === "done" ? 0 : 1 - damage,
    quests: { done: questDone, total: quests.length },
    sessions: { done: sessionDone, target },
  };
}

function uniqueDays(keys: string[]): number {
  return new Set(keys).size;
}
