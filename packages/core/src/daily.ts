/**
 * 毎日のクエストを、ルールで作る（AI は使わない）。
 *
 * - 目標クエスト：作業日だけ。その日の軸の作業を RULES.goalMinutes 分
 *   （予備日は、遅れている軸を spareAxis で選んでから渡す。遅れがなければ「好きな軸」）
 * - 習慣クエスト：毎日、習慣ごとに1つ。習慣の名前の数字をそのまま使う
 *   （「英語を毎日30分やる」→「英語を30分やる」・30分）
 * - 罰クエスト：前日の判定で決まった数だけ
 *
 * どのクエストにも、紐づく今月の目標の名前（goalTitle）を付けて、画面に小さく出す。
 */
import { statsOfAxis } from "./axes";
import type { AxisBalance } from "./balance";
import type { QuestKind, StatKey } from "./progress";
import { RULES } from "./rules";

export interface QuestDraft {
  kind: QuestKind;
  axis: string;
  title: string;
  target: number;
  unit: string;
  reason: string;
  stats: StatKey[];
  /** 紐づく目標の名前（今月の目標。なければ習慣のゴール）。罰クエストは null */
  goalTitle: string | null;
}

/** 予備日で、遅れている軸がないとき */
export const SPARE = "予備";

/** 目標クエストの「何をやるか」。本業の夜の枠は資格の勉強に使う決まり */
const AXIS_TASK: Record<string, string> = {
  作家: "小説",
  個人開発: "開発",
  本業: "資格の勉強",
};

/** 習慣の名前から読み取る数字と単位 */
const HABIT_NUMBER = /(\d+(?:\.\d+)?)\s*(分|時間|回|ページ|枚|問|冊|語|行|km|キロ|セット)/;

/** 習慣の設定から、その日の習慣クエストの文と数字を作る */
export function habitQuest(name: string): { title: string; target: number; unit: string } {
  const title = name.replace(/毎日の?/, "").trim() || name;
  const m = HABIT_NUMBER.exec(name);
  if (!m) return { title, ...RULES.habitDefault };
  return { title, target: Number(m[1]), unit: m[2]! };
}

export function dailyQuests(args: {
  /** その日の軸。予備日で遅れがなければ SPARE、作業日でなければ null */
  workAxis: string | null;
  habits: { name: string; axis: string | null; goalText: string | null }[];
  /** 今月の目標（軸ごと） */
  monthGoals: { axis: string; title: string }[];
  penaltyCount: number;
}): QuestDraft[] {
  const goalOf = (axis: string) => args.monthGoals.find((g) => g.axis === axis)?.title ?? null;
  const quests: QuestDraft[] = [];

  if (args.workAxis !== null) {
    const spare = args.workAxis === SPARE;
    const axis = spare ? "予備日" : args.workAxis;
    const task = spare ? "好きな軸" : (AXIS_TASK[axis] ?? axis);
    quests.push({
      kind: "goal",
      axis,
      title: `${task}を${RULES.goalMinutes}分やる`,
      target: RULES.goalMinutes,
      unit: "分",
      reason: "",
      stats: statsOfAxis(axis, ["creativity"]),
      goalTitle: spare ? null : goalOf(axis),
    });
  }

  for (const habit of args.habits) {
    const axis = habit.axis ?? habit.name;
    quests.push({
      kind: "habit",
      axis,
      ...habitQuest(habit.name),
      reason: "",
      stats: statsOfAxis(axis, ["endurance"]),
      goalTitle: goalOf(axis) ?? habit.goalText,
    });
  }

  for (let i = 0; i < args.penaltyCount; i++) {
    quests.push({
      kind: "penalty",
      axis: "罰",
      title: "未達成の原因と、今日の対策を書く",
      target: 3,
      unit: "行",
      reason: "",
      stats: ["endurance"],
      goalTitle: null,
    });
  }
  return quests;
}

/**
 * 予備日に進める軸。過ぎた作業日でやり残した回数と、予定に入りきらなかった回数の合計が
 * いちばん多い軸を選ぶ（同じなら配分の順）。どの軸も遅れていなければ null（好きな軸）
 */
export function spareAxis(balance: AxisBalance[]): string | null {
  let best: string | null = null;
  let bestScore = 0;
  for (const a of balance) {
    const score = a.behind + Math.max(0, a.planned - a.scheduled);
    if (score > bestScore + 1e-9) {
      best = a.axis;
      bestScore = score;
    }
  }
  return best;
}

/** ワンタップの完了で足す数。今の記録から目標までの残り（もう届いていれば 0） */
export function tapAmount(target: number, actual: number): number {
  return Math.max(0, target - Math.max(0, actual));
}

/** −／＋で動かす幅。分なら、目標が60分以上で15分、それより短ければ5分。ほかの単位は1 */
export function amountStep(target: number, unit: string): number {
  if (unit !== "分") return 1;
  return target >= 60 ? 15 : 5;
}

/** 記録できる量。0 から、経験値が増える上限（目標 × RULES.maxXpRatio）まで */
export function clampAmount(value: number, target: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(0, value), target * RULES.maxXpRatio);
}
