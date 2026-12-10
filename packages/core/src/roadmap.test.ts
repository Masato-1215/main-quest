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

  it("英語は習慣として取り出され、本業に紐づく", () => {
    const parsed = parseRoadmap(sample("roadmap.json"));
    if (!parsed.ok) throw new Error();
    const habits = habitsFromRoadmap(parsed.value);
    expect(habits).toHaveLength(1);
    expect(habits[0]).toMatchObject({ name: "英語", supportsAxis: "本業" });
    expect(habits[0]?.goalText).toContain("C1");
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
    });
    expect(goals.map((g) => [g.title, g.sortOrder])).toEqual([
      ["A", 0],
      ["B", 1],
      ["C", 0],
    ]);
  });
});
