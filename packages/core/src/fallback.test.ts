import { describe, expect, it } from "vitest";
import { canRedoQuests, fallbackMonthPlan } from "./fallback";

describe("fallbackMonthPlan", () => {
  it("四半期の目標を軸ごとに1つの月の目標にし、回数は基本の回数を使う", () => {
    const plan = fallbackMonthPlan(
      "2027-01",
      [
        { axis: "作家", title: "短編の題材を決め、書き始める", measure: "冒頭3枚" },
        { axis: "作家", title: "2つめ", measure: null },
        { axis: "本業", title: "基本情報の実力を測る", measure: null },
      ],
      [{ axis: "作家", count: 8 }],
    );
    expect(plan.goals).toEqual([
      { axis: "作家", goal: "四半期の目標「短編の題材を決め、書き始める」を進める", done_when: "月末に「冒頭3枚」への進み具合を記録した" },
      { axis: "本業", goal: "四半期の目標「基本情報の実力を測る」を進める", done_when: "月末に進み具合を記録した" },
    ]);
    expect(plan.sessions).toEqual([{ axis: "作家", count: 8 }]);
  });

  it("基本の回数がなければ、作家8・個人開発8・本業4", () => {
    expect(fallbackMonthPlan("2027-01", [], []).sessions.map((s) => s.count)).toEqual([8, 8, 4]);
  });
});

describe("canRedoQuests", () => {
  const base = { questCount: 2, source: "fallback" as const, reportCount: 0, judged: false };
  it("空の日・標準のクエストで報告前の日は作り直せる", () => {
    expect(canRedoQuests({ ...base, questCount: 0, source: "ai" })).toBe(true);
    expect(canRedoQuests(base)).toBe(true);
    expect(canRedoQuests({ ...base, source: "rule" })).toBe(true);
  });
  it("AI のクエストがある日・報告した日・判定済みの日は作り直せない", () => {
    expect(canRedoQuests({ ...base, source: "ai" })).toBe(false);
    expect(canRedoQuests({ ...base, reportCount: 1 })).toBe(false);
    expect(canRedoQuests({ ...base, questCount: 0, judged: true })).toBe(false);
  });
});
