import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  habitsFromRoadmap,
  monthlyPlanToGoals,
  parseMonthlyPlan,
  parseRoadmap,
  roadmapToGoals,
} from "./roadmap";

const sample = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../../docs/sample-data/${name}`, import.meta.url), "utf8"));

describe("まさとさんのデータ（docs/sample-data）", () => {
  it("roadmap.json を読める：最終4・年40・四半期16", () => {
    const parsed = parseRoadmap(sample("roadmap.json"));
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    const goals = roadmapToGoals(parsed.value);
    const count = (level: string) => goals.filter((g) => g.level === level).length;
    expect([count("final"), count("yearly"), count("quarterly")]).toEqual([4, 40, 16]);
  });

  it("形2：最終ゴールの年は、その軸の年の目印の最後の年（2036）で埋まる", () => {
    const parsed = parseRoadmap(sample("roadmap.json"));
    if (!parsed.ok) throw new Error();
    expect(parsed.value.final_goals.every((g) => g.year === 2036)).toBe(true);
  });

  it("形2：四半期は 2027-Q1 の形になり、作業回数を持つ（英語は null）", () => {
    const parsed = parseRoadmap(sample("roadmap.json"));
    if (!parsed.ok) throw new Error();
    const q1 = roadmapToGoals(parsed.value).filter((g) => g.level === "quarterly" && g.period === "2027-Q1");
    expect(q1.map((g) => [g.axis, g.sessions])).toEqual([
      ["本業", 12],
      ["個人開発", 24],
      ["作家", 24],
      ["英語", null],
    ]);
  });

  it("形2：habits の「英語を毎日30分やる」がそのまま習慣になり、本業に紐づく", () => {
    const parsed = parseRoadmap(sample("roadmap.json"));
    if (!parsed.ok) throw new Error();
    const habits = habitsFromRoadmap(parsed.value);
    expect(habits).toHaveLength(1);
    expect(habits[0]).toMatchObject({
      axis: "英語",
      name: "英語を毎日30分やる",
      supportsAxis: "本業",
      goalText: "英語が第二言語として使える",
    });
    expect(habits[0]?.note).toContain("AI英会話");
  });

  it("形2：月の基本の作業回数と、メモを読む（数字でない note は読み飛ばす）", () => {
    const parsed = parseRoadmap(sample("roadmap.json"));
    if (!parsed.ok) throw new Error();
    expect(parsed.value.monthly_sessions).toEqual([
      { axis: "作家", count: 8 },
      { axis: "個人開発", count: 8 },
      { axis: "本業", count: 4 },
    ]);
    expect(parsed.value.notes).toHaveLength(4);
  });

  it("monthly-2026-12.json を読める", () => {
    const parsed = parseMonthlyPlan(sample("monthly-2026-12.json"));
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    expect(parsed.value.sessions).toEqual([
      { axis: "作家", count: 5 },
      { axis: "個人開発", count: 5 },
      { axis: "本業", count: 2 },
    ]);
    const goals = monthlyPlanToGoals(parsed.value);
    expect(goals).toHaveLength(4);
    expect(goals.every((g) => g.level === "monthly" && g.period === "2026-12")).toBe(true);
  });
});

describe("形1（平らに並ぶ形）", () => {
  const flat = {
    final_goals: [
      { axis: "作家", year: 2036, goal: "出版する" },
      { axis: "英語", year: 2036, goal: "C1" },
    ],
    yearly: [{ axis: "英語", year: 2027, milestone: "A2", measure: "評価" }],
    quarterly: [{ axis: "作家", quarter: "2027-Q1", goal: "題材", done_when: "メモ" }],
  };

  it("読める。四半期の作業回数は null、習慣は軸の名前のまま作られる", () => {
    const parsed = parseRoadmap(flat);
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    expect(roadmapToGoals(parsed.value).find((g) => g.level === "quarterly")?.sessions).toBeNull();
    expect(habitsFromRoadmap(parsed.value)).toEqual([
      { axis: "英語", name: "英語", note: null, goalText: "C1", supportsAxis: "本業" },
    ]);
  });
});

describe("形2 の間違いの知らせ方", () => {
  it("軸の中の場所まで示す", () => {
    const result = parseRoadmap({
      final_goals: [],
      axes: [{ axis: "本業", yearly: [{ year: 2027, goal: "", done_when: "x" }], quarterly: [{ year: 2027, quarter: 5, goal: "a", done_when: "b" }] }],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual([
      "axes[0].yearly[0].goal に文字が入っていません。",
      "axes[0].quarterly[0].quarter は 1〜4 にしてください。",
    ]);
  });
});

describe("parseRoadmap の間違いの知らせ方", () => {
  it("足りない項目を、場所つきで全部返す", () => {
    const result = parseRoadmap({
      final_goals: [{ axis: "作家", year: "2036", goal: "" }],
      yearly: [],
      quarterly: [{ axis: "作家", quarter: "2027Q1", goal: "a", done_when: "b" }],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual([
      "final_goals[0].year は整数にしてください。",
      "final_goals[0].goal に文字が入っていません。",
      'quarterly[0].quarter は "2027-Q1" のような形にしてください。',
    ]);
  });

  it("配列でなければ知らせる", () => {
    const result = parseRoadmap({ final_goals: [], yearly: {} });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain("yearly がありません（[ ] の形で入れてください）。");
    expect(result.errors).toContain("quarterly がありません（[ ] の形で入れてください）。");
  });

  it("一番外側が配列や null なら知らせる", () => {
    expect(parseRoadmap([]).ok).toBe(false);
    expect(parseRoadmap(null).ok).toBe(false);
  });
});

describe("parseMonthlyPlan の間違いの知らせ方", () => {
  it("月の形・回数・同じ軸の重複を知らせる", () => {
    const result = parseMonthlyPlan({
      month: "2026-13",
      sessions: [
        { axis: "作家", count: -1 },
        { axis: "作家", count: 2 },
      ],
      goals: [],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual([
      'month は "2026-12" のような形にしてください。',
      "sessions[0].count は 0 以上にしてください。",
      "sessions に同じ軸「作家」が2回あります。",
    ]);
  });
});

describe("roadmapToGoals の並び順", () => {
  it("同じ年・同じ軸に複数あれば、書かれた順に番号を振る", () => {
    const goals = roadmapToGoals({
      final_goals: [],
      yearly: [
        { axis: "本業", year: 2027, milestone: "A", measure: "a" },
        { axis: "本業", year: 2027, milestone: "B", measure: "b" },
        { axis: "作家", year: 2027, milestone: "C", measure: "c" },
      ],
      quarterly: [],
      habits: [],
      monthly_sessions: [],
      notes: [],
    });
    expect(goals.map((g) => [g.title, g.sortOrder])).toEqual([
      ["A", 0],
      ["B", 1],
      ["C", 0],
    ]);
  });
});
