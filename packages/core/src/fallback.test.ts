import { describe, expect, it } from "vitest";
import { fallbackQuests, normalizeQuests, type QuestDraft } from "./fallback";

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
