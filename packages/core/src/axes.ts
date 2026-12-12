/**
 * 軸ごとの決まり：伸びる能力値と、クエスト以外にやったことを記録するときの軸。
 */
import type { StatKey } from "./progress";
import { isGoalAxis } from "./roadmap";
import { RULES } from "./rules";

/** 軸ごとに、ふつう伸びる能力値 */
const AXIS_STATS: Record<string, StatKey[]> = {
  作家: ["creativity"],
  個人開発: ["creativity"],
  本業: ["intellect"],
  英語: ["intellect", "charm"],
  筋トレ: ["vitality"],
  読書: ["intellect"],
};

/** その軸で伸びる能力値。知らない軸なら fallback */
export function statsOfAxis(axis: string, fallback: StatKey[]): StatKey[] {
  return AXIS_STATS[axis] ?? fallback;
}

/** 「やったことを記録」で選べる軸。label は画面に出す短い名前 */
export const LOG_AXES = [
  { label: "小説", axis: "作家" },
  { label: "開発", axis: "個人開発" },
  { label: "資格", axis: "本業" },
  { label: "英語", axis: "英語" },
] as const;

export function isLogAxis(axis: string): boolean {
  return LOG_AXES.some((a) => a.axis === axis);
}

/**
 * クエスト以外にやったことの経験値と能力値の伸び。
 * 作業の軸（作家・個人開発・本業）は目標クエストと同じ、それ以外（英語など）は習慣クエストと同じ経験値。
 * 日の達成・未達成や罰クエストには関わらない（足すだけ）
 */
export function extraXp(logs: { axis: string }[]): { earned: number; statGains: Record<StatKey, number> } {
  const statGains: Record<StatKey, number> = { creativity: 0, intellect: 0, vitality: 0, endurance: 0, charm: 0 };
  let earned = 0;
  for (const log of logs) {
    const xp = isGoalAxis(log.axis) ? RULES.extraXp.work : RULES.extraXp.habit;
    earned += xp;
    const stats = statsOfAxis(log.axis, ["endurance"]);
    for (const s of stats) statGains[s] += Math.floor(xp / stats.length);
  }
  return { earned, statGains };
}
