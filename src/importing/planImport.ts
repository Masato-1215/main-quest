import { createEntity, touch } from "../domain/entity";
import { AXIS_COLORS } from "../domain/axisColors";
import type { Axis } from "../domain/types";
import type { Repository } from "../storage/repository";

// AI が作った計画（JSON）を取り込む。
// 1. 文章を読んで形を確かめる（parsePlan）。ここでは何も保存しない。
// 2. 画面で中身を見せて、ユーザーが確定したら保存する（applyPlan）。
// 軸は名前で書かれているので、同じ名前の軸につなぎ、なければ新しく作る。

export type RoadmapPlan = {
  kind: "roadmap";
  finalGoals: { axis: string; year: number; goal: string }[];
  yearly: { axis: string; year: number; milestone: string; measure: string }[];
  quarterly: { axis: string; quarter: string; goal: string; doneWhen: string }[];
};

export type MonthPlanInput = {
  kind: "month";
  month: string;
  sessions: { axis: string; count: number }[];
  goals: { axis: string; goal: string; doneWhen: string }[];
};

export type ParsedPlan = RoadmapPlan | MonthPlanInput;

export function parsePlan(text: string): ParsedPlan {
  let raw: unknown;
  try {
    raw = JSON.parse(extractJson(text));
  } catch {
    throw new Error("JSON として読めませんでした。貼り付けた内容を確かめてください。");
  }
  if (!isObject(raw)) throw new Error("JSON の一番外側は { } で囲まれている必要があります。");

  if ("month" in raw || "goals" in raw || "sessions" in raw) return parseMonth(raw);
  if ("final_goals" in raw || "yearly" in raw || "quarterly" in raw) return parseRoadmap(raw);
  throw new Error("ロードマップ（final_goals / yearly / quarterly）か、月の目標（month / sessions / goals）の形にしてください。");
}

/** AI の返答に ```json ... ``` や前後の説明文が付いていても、中の JSON だけを取り出す。 */
function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1];
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  return start >= 0 && end > start ? text.slice(start, end + 1) : text;
}

function parseRoadmap(raw: Record<string, unknown>): RoadmapPlan {
  return {
    kind: "roadmap",
    finalGoals: list(raw.final_goals, "final_goals").map((o, i) => ({
      axis: str(o.axis, `final_goals[${i}].axis`),
      year: num(o.year, `final_goals[${i}].year`),
      goal: str(o.goal, `final_goals[${i}].goal`),
    })),
    yearly: list(raw.yearly, "yearly").map((o, i) => ({
      axis: str(o.axis, `yearly[${i}].axis`),
      year: num(o.year, `yearly[${i}].year`),
      milestone: str(o.milestone, `yearly[${i}].milestone`),
      measure: optStr(o.measure),
    })),
    quarterly: list(raw.quarterly, "quarterly").map((o, i) => {
      const quarter = str(o.quarter, `quarterly[${i}].quarter`);
      if (!/^\d{4}-Q[1-4]$/.test(quarter)) throw new Error(`quarterly[${i}].quarter は "2027-Q1" の形にしてください。`);
      return {
        axis: str(o.axis, `quarterly[${i}].axis`),
        quarter,
        goal: str(o.goal, `quarterly[${i}].goal`),
        doneWhen: optStr(o.done_when),
      };
    }),
  };
}

function parseMonth(raw: Record<string, unknown>): MonthPlanInput {
  const month = str(raw.month, "month");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('month は "2027-01" の形にしてください。');
  return {
    kind: "month",
    month,
    sessions: list(raw.sessions, "sessions").map((o, i) => ({
      axis: str(o.axis, `sessions[${i}].axis`),
      count: num(o.count, `sessions[${i}].count`),
    })),
    goals: list(raw.goals, "goals").map((o, i) => ({
      axis: str(o.axis, `goals[${i}].axis`),
      goal: str(o.goal, `goals[${i}].goal`),
      doneWhen: optStr(o.done_when),
    })),
  };
}

/** 取り込むと新しく作られる軸の名前。プレビューで知らせるために使う。 */
export function newAxisNames(plan: ParsedPlan, axes: Axis[]): string[] {
  const names =
    plan.kind === "roadmap"
      ? [...plan.finalGoals, ...plan.yearly, ...plan.quarterly].map((x) => x.axis)
      : [...plan.sessions, ...plan.goals].map((x) => x.axis);
  const existing = new Set(axes.map((a) => a.name));
  return [...new Set(names)].filter((n) => !existing.has(n));
}

export async function applyPlan(repo: Repository, plan: ParsedPlan): Promise<void> {
  const axisId = await ensureAxes(repo, plan);

  if (plan.kind === "roadmap") {
    // ロードマップは全体を置き換える。
    const [f, y, q] = await Promise.all([repo.finalGoals.list(), repo.yearlyMilestones.list(), repo.quarterlyGoals.list()]);
    await repo.finalGoals.removeMany(f.map((x) => x.id));
    await repo.yearlyMilestones.removeMany(y.map((x) => x.id));
    await repo.quarterlyGoals.removeMany(q.map((x) => x.id));
    await repo.finalGoals.putMany(plan.finalGoals.map((x) => createEntity({ axisId: axisId(x.axis), year: x.year, goal: x.goal })));
    await repo.yearlyMilestones.putMany(
      plan.yearly.map((x) => createEntity({ axisId: axisId(x.axis), year: x.year, milestone: x.milestone, measure: x.measure })),
    );
    await repo.quarterlyGoals.putMany(
      plan.quarterly.map((x) => createEntity({ axisId: axisId(x.axis), quarter: x.quarter, goal: x.goal, doneWhen: x.doneWhen })),
    );
    return;
  }

  // 月の目標は、その月の分だけを置き換える。作業記録には触らない。
  if (plan.sessions.length > 0) {
    const targets = plan.sessions.map((s) => ({ axisId: axisId(s.axis), sessions: s.count }));
    const existing = (await repo.monthPlans.list()).find((p) => p.month === plan.month);
    await repo.monthPlans.put(existing ? touch(existing, { targets }) : createEntity({ month: plan.month, targets }));
  }
  const old = (await repo.monthlyGoals.list()).filter((g) => g.month === plan.month);
  await repo.monthlyGoals.removeMany(old.map((g) => g.id));
  await repo.monthlyGoals.putMany(
    plan.goals.map((g) =>
      createEntity({
        axisId: axisId(g.axis),
        month: plan.month,
        goal: g.goal,
        doneWhen: g.doneWhen,
        status: "open" as const,
      }),
    ),
  );
}

/** 計画に出てくる軸を用意し、「軸の名前 → ID」を返す。 */
async function ensureAxes(repo: Repository, plan: ParsedPlan): Promise<(name: string) => string> {
  const axes = await repo.axes.list();
  const missing = newAxisNames(plan, axes);
  let order = axes.reduce((m, a) => Math.max(m, a.order), -1);
  const created = missing.map((name, i) =>
    createEntity({ name, color: AXIS_COLORS[(axes.length + i) % AXIS_COLORS.length], order: ++order }),
  );
  await repo.axes.putMany(created);
  const byName = new Map([...axes, ...created].map((a) => [a.name, a.id]));
  return (name) => byName.get(name)!;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function list(v: unknown, path: string): Record<string, unknown>[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || !v.every(isObject)) throw new Error(`${path} は [ { ... }, ... ] の形にしてください。`);
  return v;
}
function str(v: unknown, path: string): string {
  if (typeof v !== "string" || !v.trim()) throw new Error(`${path} に文字が入っていません。`);
  return v.trim();
}
function optStr(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}
function num(v: unknown, path: string): number {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) throw new Error(`${path} は数字にしてください。`);
  return n;
}
