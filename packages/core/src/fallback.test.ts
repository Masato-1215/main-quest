import { describe, expect, it } from "vitest";
import { canRedoQuests, fallbackMonthPlan, fallbackQuests, normalizeQuests, type QuestDraft } from "./fallback";

describe("fallbackQuests", () => {
  it("作業日は目標クエスト＋習慣、罰の数だけ罰クエスト", () => {
    const quests = fallbackQuests({
      workAxis: "作家",
      habits: [{ name: "英語を毎日30分やる", axis: "英語" }],
      penaltyCount: 2,
    });
    expect(quests.map((q) => q.kind)).toEqual(["goal", "habit", "penalty", "penalty"]);
    expect(quests[0]).toMatchObject({ axis: "作家", target: 90, unit: "分", stats: ["creativity"] });
    expect(quests[1]?.stats).toEqual(["intellect", "charm"]);
  });

  it("作業日でなければ習慣だけ", () => {
    const quests = fallbackQuests({ workAxis: null, habits: [{ name: "筋トレ", axis: null }], penaltyCount: 0 });
    expect(quests.map((q) => [q.kind, q.title])).toEqual([["habit", "筋トレ"]]);
    expect(quests[0]?.stats).toEqual(["vitality"]);
  });

  it("予備日は遅れている軸を進めるクエストになる", () => {
    const quests = fallbackQuests({ workAxis: "予備", habits: [], penaltyCount: 0 });
    expect(quests[0]?.title).toBe("遅れている軸の作業を進める");
  });
});

describe("normalizeQuests", () => {
  const q = (kind: QuestDraft["kind"], target = 1): QuestDraft => ({
    kind,
    axis: "x",
    title: kind,
    target,
    unit: "回",
    reason: "",
    stats: [],
  });

  it("作業日でない日の目標クエストと、目標が0以下のクエストを外す", () => {
    const result = normalizeQuests([q("goal"), q("habit"), q("habit", 0)], { workAxis: null, penaltyCount: 0 });
    expect(result.map((x) => x.kind)).toEqual(["habit"]);
  });

  it("罰クエストは指定の数ちょうど：多ければ削り、足りなければ足す", () => {
    expect(
      normalizeQuests([q("penalty"), q("penalty"), q("penalty")], { workAxis: null, penaltyCount: 2 }).length,
    ).toBe(2);
    const added = normalizeQuests([q("habit")], { workAxis: null, penaltyCount: 2 });
    expect(added.map((x) => x.kind)).toEqual(["habit", "penalty", "penalty"]);
  });
});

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
  });
  it("AI のクエストがある日・報告した日・判定済みの日は作り直せない", () => {
    expect(canRedoQuests({ ...base, source: "ai" })).toBe(false);
    expect(canRedoQuests({ ...base, reportCount: 1 })).toBe(false);
    expect(canRedoQuests({ ...base, questCount: 0, judged: true })).toBe(false);
  });
});
