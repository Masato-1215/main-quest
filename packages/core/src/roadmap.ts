/**
 * ロードマップ JSON と月の目標 JSON を読み、アプリの「目標」と「習慣」の形に変える。
 *
 * ロードマップ JSON は2つの形を読める：
 *   - 形1（プロジェクトの共通形式）… final_goals / yearly / quarterly が平らに並ぶ
 *   - 形2（2026-12-10 にもらった形）… 軸ごとに axes[].yearly / axes[].quarterly がまとまり、
 *     habits・monthly_sessions・notes も入る
 * どちらも、読んだあとは同じ Roadmap の形にそろえる。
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

/** 読んだあとにそろえる形。形1・形2 のどちらから読んでもこれになる */
export interface Roadmap {
  /** year は形2では書かれないので、その軸の年の目印の最後の年で埋める（なければ null） */
  final_goals: { axis: string; year: number | null; goal: string }[];
  yearly: { axis: string; year: number; milestone: string; measure: string }[];
  /** sessions はその四半期の作業回数（形2だけ。英語のような習慣は null） */
  quarterly: { axis: string; quarter: string; goal: string; done_when: string; sessions: number | null }[];
  /** 形2の habits。形1では空 */
  habits: { axis: string; name: string; note: string | null }[];
  /** 月の作業回数の基本の配分（形2の monthly_sessions）。月の目標 JSON がない月はこれを使う */
  monthly_sessions: { axis: string; count: number }[];
  /** ロードマップ全体へのメモ（形2の notes）。AI にクエストを作らせるときに渡す */
  notes: string[];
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
  /** その期間の作業回数（四半期だけ。なければ null） */
  sessions: number | null;
  /** 同じ期間・軸の中での並び順（JSON に書かれた順） */
  sortOrder: number;
}

export interface HabitSeed {
  /** どの軸の習慣か（英語など） */
  axis: string;
  name: string;
  /** 習慣のやり方のメモ（例：「内訳はAI英会話と英単語」） */
  note: string | null;
  /** 数字で測れるゴール（例：「CEFR C1」）。取り込み時は最終ゴールの文をそのまま入れる */
  goalText: string | null;
  /** どの目標のための習慣か */
  supportsAxis: GoalAxis | null;
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

// ---- 1. 形を確かめる ----

export function parseRoadmap(input: unknown): ParseResult<Roadmap> {
  if (!isObject(input)) return { ok: false, errors: ["JSON の一番外側が { } になっていません。"] };
  return "axes" in input ? parseRoadmapByAxis(input) : parseFlatRoadmap(input);
}

/** 形1：final_goals / yearly / quarterly が平らに並ぶ形 */
function parseFlatRoadmap(input: Obj): ParseResult<Roadmap> {
  const errors: string[] = [];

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
    value: {
      final_goals: finalGoals.map((g) => ({ axis: g.axis as string, year: g.year as number, goal: g.goal as string })),
      yearly: yearly as unknown as Roadmap["yearly"],
      quarterly: quarterly.map((q) => ({
        axis: q.axis as string,
        quarter: q.quarter as string,
        goal: q.goal as string,
        done_when: q.done_when as string,
        sessions: null,
      })),
      habits: [],
      monthly_sessions: [],
      notes: [],
    },
  };
}

/** 形2：軸ごとに年・四半期の目標がまとまっている形 */
function parseRoadmapByAxis(input: Obj): ParseResult<Roadmap> {
  const errors: string[] = [];
  const value: Roadmap = { final_goals: [], yearly: [], quarterly: [], habits: [], monthly_sessions: [], notes: [] };

  const axes = checkList(input, "axes", errors, (item, at) => {
    checkAxis(item, at, errors);
    checkList(item, "yearly", errors, (y, yAt) => {
      checkInt(y, "year", yAt, errors);
      checkText(y, "goal", yAt, errors);
      checkText(y, "done_when", yAt, errors);
    }, at);
    checkList(item, "quarterly", errors, (q, qAt) => {
      checkInt(q, "year", qAt, errors);
      if (![1, 2, 3, 4].includes(q.quarter as number)) errors.push(`${qAt}.quarter は 1〜4 にしてください。`);
      checkText(q, "goal", qAt, errors);
      checkText(q, "done_when", qAt, errors);
      if (q.sessions !== undefined && q.sessions !== null && !Number.isInteger(q.sessions)) {
        errors.push(`${qAt}.sessions は整数か null にしてください。`);
      }
    }, at);
  });
  const finals = checkList(input, "final_goals", errors, (item, at) => {
    checkAxis(item, at, errors);
    checkText(item, "goal", at, errors);
    if (item.year !== undefined && !Number.isInteger(item.year)) errors.push(`${at}.year は整数にしてください。`);
  });
  const habits = "habits" in input
    ? checkList(input, "habits", errors, (item, at) => {
        checkAxis(item, at, errors);
        checkText(item, "name", at, errors);
      })
    : [];
  if ("notes" in input && !(Array.isArray(input.notes) && input.notes.every((n) => typeof n === "string"))) {
    errors.push("notes は文字の配列にしてください。");
  }
  const monthly = input.monthly_sessions;
  if (monthly !== undefined && !isObject(monthly)) errors.push("monthly_sessions は { } にしてください。");

  if (errors.length > 0) return { ok: false, errors };

  for (const a of axes) {
    const axis = a.axis as string;
    for (const y of a.yearly as Obj[]) {
      value.yearly.push({ axis, year: y.year as number, milestone: y.goal as string, measure: y.done_when as string });
    }
    for (const q of a.quarterly as Obj[]) {
      value.quarterly.push({
        axis,
        quarter: `${q.year as number}-Q${q.quarter as number}`,
        goal: q.goal as string,
        done_when: q.done_when as string,
        sessions: (q.sessions as number | null | undefined) ?? null,
      });
    }
  }
  for (const f of finals) {
    const axis = f.axis as string;
    const years = value.yearly.filter((y) => y.axis === axis).map((y) => y.year);
    const year = (f.year as number | undefined) ?? (years.length > 0 ? Math.max(...years) : null);
    value.final_goals.push({ axis, year, goal: f.goal as string });
  }
  value.habits = habits.map((h) => ({
    axis: h.axis as string,
    name: h.name as string,
    note: typeof h.note === "string" && h.note.trim() !== "" ? h.note : null,
  }));
  if (isObject(monthly)) {
    // "note" のような数字でない項目は読み飛ばす
    for (const [axis, count] of Object.entries(monthly)) {
      if (Number.isInteger(count) && (count as number) >= 0) value.monthly_sessions.push({ axis, count: count as number });
    }
  }
  value.notes = (input.notes as string[] | undefined) ?? [];
  return { ok: true, value };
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
      period: g.year === null ? "" : String(g.year),
      title: g.goal,
      measure: null,
      sessions: null,
    })),
    ...roadmap.yearly.map((g) => ({
      level: "yearly" as const,
      axis: g.axis,
      period: String(g.year),
      title: g.milestone,
      measure: g.measure,
      sessions: null,
    })),
    ...roadmap.quarterly.map((g) => ({
      level: "quarterly" as const,
      axis: g.axis,
      period: g.quarter,
      title: g.goal,
      measure: g.done_when,
      sessions: g.sessions,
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
      sessions: plan.sessions.find((x) => x.axis === g.axis)?.count ?? null,
    })),
  );
}

// ---- 3. 習慣を取り出す ----

/**
 * 習慣を取り出す。
 * - JSON に habits があれば、それをそのまま使う（例：「英語を毎日30分やる」）
 * - habits に書かれていない軸のうち、目標クエストの軸（本業・個人開発・作家）でないものは、
 *   軸の名前のまま習慣にする（例：英語 → 「英語」）
 * ゴールの文はその軸の最終ゴール。英語は本業のための習慣として紐づける。
 */
export function habitsFromRoadmap(roadmap: Roadmap): HabitSeed[] {
  const goalOf = (axis: string) => roadmap.final_goals.find((g) => g.axis === axis)?.goal ?? null;
  const seeds: HabitSeed[] = roadmap.habits.map((h) => ({
    axis: h.axis,
    name: h.name,
    note: h.note,
    goalText: goalOf(h.axis),
    supportsAxis: HABIT_AXIS_SUPPORTS[h.axis] ?? null,
  }));

  const covered = new Set(seeds.map((h) => h.axis));
  const axes = new Set<string>();
  for (const list of [roadmap.final_goals, roadmap.yearly, roadmap.quarterly]) {
    for (const g of list) if (!isGoalAxis(g.axis) && !covered.has(g.axis)) axes.add(g.axis);
  }
  for (const axis of axes) {
    seeds.push({ axis, name: axis, note: null, goalText: goalOf(axis), supportsAxis: HABIT_AXIS_SUPPORTS[axis] ?? null });
  }
  return seeds;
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

function checkList(
  input: Obj,
  key: string,
  errors: string[],
  check: (item: Obj, at: string) => void,
  parentAt?: string,
): Obj[] {
  const path = parentAt ? `${parentAt}.${key}` : key;
  const list = input[key];
  if (!Array.isArray(list)) {
    errors.push(`${path} がありません（[ ] の形で入れてください）。`);
    return [];
  }
  list.forEach((item, i) => {
    const at = `${path}[${i}]`;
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
