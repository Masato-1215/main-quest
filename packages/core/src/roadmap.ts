/**
 * ロードマップ JSON と月の目標 JSON を読み、アプリの「目標」と「習慣」の形に変える。
 *
 * 流れ：
 *   1. parseRoadmap / parseMonthlyPlan … 形が正しいかを確かめる（間違いは日本語で全部返す）
 *   2. roadmapToGoals / monthlyPlanToGoals … DB に入れやすい「目標の行」に変える
 *   3. habitsFromRoadmap … 習慣として扱う軸（英語など）を取り出す
 *
 * DB も画面も知らない、ただの変換。
 */

/** 目標クエストになる軸。作業日にだけクエストが届く */
export const GOAL_AXES = ["本業", "個人開発", "作家"] as const;
export type GoalAxis = (typeof GOAL_AXES)[number];

/** 習慣クエストの例。毎日届く。英語は「本業のための手段」として本業に紐づける */
export const HABIT_AXIS_SUPPORTS: Record<string, GoalAxis> = {
  英語: "本業",
};

export function isGoalAxis(axis: string): axis is GoalAxis {
  return (GOAL_AXES as readonly string[]).includes(axis);
}

// ---- 入力の形（JSON のまま） ----

export interface Roadmap {
  final_goals: { axis: string; year: number; goal: string }[];
  yearly: { axis: string; year: number; milestone: string; measure: string }[];
  quarterly: { axis: string; quarter: string; goal: string; done_when: string }[];
}

export interface MonthlyPlan {
  month: string;
  sessions: { axis: string; count: number }[];
  goals: { axis: string; goal: string; done_when: string }[];
}

// ---- 出力の形（アプリの中の目標） ----

export type GoalLevel = "final" | "yearly" | "quarterly" | "monthly";

export interface GoalRow {
  level: GoalLevel;
  axis: string;
  /** final・yearly は "2036"、quarterly は "2027-Q1"、monthly は "2026-12" */
  period: string;
  /** 目標そのもの（goal / milestone） */
  title: string;
  /** 達成の基準（measure / done_when）。最終ゴールにはない */
  measure: string | null;
  /** 同じ期間・軸の中での並び順（JSON に書かれた順） */
  sortOrder: number;
}

export interface HabitSeed {
  name: string;
  /** 数字で測れるゴール（例：「CEFR C1」）。取り込み時は最終ゴールの文をそのまま入れる */
  goalText: string | null;
  /** どの目標のための習慣か */
  supportsAxis: GoalAxis | null;
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

// ---- 1. 形を確かめる ----

export function parseRoadmap(input: unknown): ParseResult<Roadmap> {
  const errors: string[] = [];
  if (!isObject(input)) return { ok: false, errors: ["JSON の一番外側が { } になっていません。"] };

  const finalGoals = checkList(input, "final_goals", errors, (item, at) => {
    checkAxis(item, at, errors);
    checkInt(item, "year", at, errors);
    checkText(item, "goal", at, errors);
  });
  const yearly = checkList(input, "yearly", errors, (item, at) => {
    checkAxis(item, at, errors);
    checkInt(item, "year", at, errors);
    checkText(item, "milestone", at, errors);
    checkText(item, "measure", at, errors);
  });
  const quarterly = checkList(input, "quarterly", errors, (item, at) => {
    checkAxis(item, at, errors);
    checkText(item, "goal", at, errors);
    checkText(item, "done_when", at, errors);
    if (typeof item.quarter !== "string" || !/^\d{4}-Q[1-4]$/.test(item.quarter)) {
      errors.push(`${at}.quarter は "2027-Q1" のような形にしてください。`);
    }
  });

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { final_goals: finalGoals, yearly, quarterly } as Roadmap,
  };
}

export function parseMonthlyPlan(input: unknown): ParseResult<MonthlyPlan> {
  const errors: string[] = [];
  if (!isObject(input)) return { ok: false, errors: ["JSON の一番外側が { } になっていません。"] };

  if (typeof input.month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month)) {
    errors.push('month は "2026-12" のような形にしてください。');
  }
  const sessions = checkList(input, "sessions", errors, (item, at) => {
    checkAxis(item, at, errors);
    checkInt(item, "count", at, errors);
    if (typeof item.count === "number" && item.count < 0) errors.push(`${at}.count は 0 以上にしてください。`);
  });
  const goals = checkList(input, "goals", errors, (item, at) => {
    checkAxis(item, at, errors);
    checkText(item, "goal", at, errors);
    checkText(item, "done_when", at, errors);
  });
  const axes = sessions.map((s) => s.axis);
  const dup = axes.find((a, i) => axes.indexOf(a) !== i);
  if (dup) errors.push(`sessions に同じ軸「${String(dup)}」が2回あります。`);

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { month: input.month, sessions, goals } as MonthlyPlan };
}

// ---- 2. 目標の行に変える ----

export function roadmapToGoals(roadmap: Roadmap): GoalRow[] {
  return numbered([
    ...roadmap.final_goals.map((g) => ({
      level: "final" as const,
      axis: g.axis,
      period: String(g.year),
      title: g.goal,
      measure: null,
    })),
    ...roadmap.yearly.map((g) => ({
      level: "yearly" as const,
      axis: g.axis,
      period: String(g.year),
      title: g.milestone,
      measure: g.measure,
    })),
    ...roadmap.quarterly.map((g) => ({
      level: "quarterly" as const,
      axis: g.axis,
      period: g.quarter,
      title: g.goal,
      measure: g.done_when,
    })),
  ]);
}

export function monthlyPlanToGoals(plan: MonthlyPlan): GoalRow[] {
  return numbered(
    plan.goals.map((g) => ({
      level: "monthly" as const,
      axis: g.axis,
      period: plan.month,
      title: g.goal,
      measure: g.done_when,
    })),
  );
}

// ---- 3. 習慣を取り出す ----

/**
 * 目標クエストの軸（本業・個人開発・作家）ではない軸を、習慣として取り出す。
 * 例：英語 → 名前「英語」、ゴールは最終ゴールの文、本業のための習慣。
 */
export function habitsFromRoadmap(roadmap: Roadmap): HabitSeed[] {
  const axes = new Set<string>();
  for (const list of [roadmap.final_goals, roadmap.yearly, roadmap.quarterly]) {
    for (const g of list) if (!isGoalAxis(g.axis)) axes.add(g.axis);
  }
  return [...axes].map((axis) => ({
    name: axis,
    goalText: roadmap.final_goals.find((g) => g.axis === axis)?.goal ?? null,
    supportsAxis: HABIT_AXIS_SUPPORTS[axis] ?? null,
  }));
}

// ---- 小さな道具 ----

/** 同じ level・axis・period の中で、出てきた順に 0, 1, 2… と番号を振る */
function numbered(rows: Omit<GoalRow, "sortOrder">[]): GoalRow[] {
  const counters = new Map<string, number>();
  return rows.map((row) => {
    const key = `${row.level}|${row.axis}|${row.period}`;
    const n = counters.get(key) ?? 0;
    counters.set(key, n + 1);
    return { ...row, sortOrder: n };
  });
}

type Obj = Record<string, unknown>;

function isObject(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function checkList(input: Obj, key: string, errors: string[], check: (item: Obj, at: string) => void): Obj[] {
  const list = input[key];
  if (!Array.isArray(list)) {
    errors.push(`${key} がありません（[ ] の形で入れてください）。`);
    return [];
  }
  list.forEach((item, i) => {
    const at = `${key}[${i}]`;
    if (!isObject(item)) errors.push(`${at} が { } になっていません。`);
    else check(item, at);
  });
  return list.filter(isObject);
}

function checkText(item: Obj, key: string, at: string, errors: string[]) {
  if (typeof item[key] !== "string" || (item[key] as string).trim() === "") {
    errors.push(`${at}.${key} に文字が入っていません。`);
  }
}

function checkInt(item: Obj, key: string, at: string, errors: string[]) {
  if (!Number.isInteger(item[key])) errors.push(`${at}.${key} は整数にしてください。`);
}

function checkAxis(item: Obj, at: string, errors: string[]) {
  checkText(item, "axis", at, errors);
}
