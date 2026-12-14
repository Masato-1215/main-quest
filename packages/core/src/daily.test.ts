import { describe, expect, it } from "vitest";
import { amountStep, clampAmount, dailyQuests, habitQuest, SPARE, spareAxis, tapAmount } from "./daily";
import { RULES } from "./rules";

const monthGoals = [
  { axis: "作家", title: "短編の題材を1つに決める" },
  { axis: "英語", title: "毎日30分を始め、出発点を測る" },
];
const english = { name: "英語を毎日30分やる", axis: "英語", goalText: "CEFR C1" };

describe("habitQuest", () => {
  it("習慣の名前の数字と単位をそのまま使い、「毎日」を外す", () => {
    expect(habitQuest("英語を毎日30分やる")).toEqual({ title: "英語を30分やる", target: 30, unit: "分" });
    expect(habitQuest("腕立て20回")).toEqual({ title: "腕立て20回", target: 20, unit: "回" });
  });
  it("数字がなければ1回", () => {
    expect(habitQuest("筋トレ")).toEqual({ title: "筋トレ", target: 1, unit: "回" });
  });
});

describe("dailyQuests", () => {
  it("作業日は目標クエスト1つ＋習慣、罰の数だけ罰クエスト。目標名が付く", () => {
    const quests = dailyQuests({ workAxis: "作家", habits: [english], monthGoals, penaltyCount: 2 });
    expect(quests.map((q) => q.kind)).toEqual(["goal", "habit", "penalty", "penalty"]);
    expect(quests[0]).toMatchObject({
      axis: "作家",
      title: `小説を${RULES.goalMinutes}分やる`,
      target: RULES.goalMinutes,
      unit: "分",
      goalTitle: "短編の題材を1つに決める",
    });
    expect(quests[1]).toMatchObject({ axis: "英語", title: "英語を30分やる", target: 30, goalTitle: "毎日30分を始め、出発点を測る" });
    expect(quests[2]?.goalTitle).toBeNull();
  });

  it("作業日でなければ習慣だけ。今月の目標がない習慣は、習慣のゴールを目標名にする", () => {
    const quests = dailyQuests({ workAxis: null, habits: [english], monthGoals: [], penaltyCount: 0 });
    expect(quests).toHaveLength(1);
    expect(quests[0]?.goalTitle).toBe("CEFR C1");
  });

  it("予備日で遅れがなければ「好きな軸」", () => {
    const [q] = dailyQuests({ workAxis: SPARE, habits: [], monthGoals, penaltyCount: 0 });
    expect(q).toMatchObject({ axis: "予備日", title: `好きな軸を${RULES.goalMinutes}分やる`, goalTitle: null });
  });

  it("本業の日は資格の勉強", () => {
    expect(dailyQuests({ workAxis: "本業", habits: [], monthGoals: [], penaltyCount: 0 })[0]?.title).toBe(
      `資格の勉強を${RULES.goalMinutes}分やる`,
    );
  });
});

describe("spareAxis", () => {
  const a = (axis: string, planned: number, scheduled: number, behind: number) => ({
    axis,
    planned,
    scheduled,
    past: 0,
    done: 0,
    behind,
    lagging: behind >= 1,
  });
  it("やり残しと予定に入りきらない回数の合計が多い軸", () => {
    expect(spareAxis([a("作家", 5, 5, 1), a("個人開発", 5, 3, 0)])).toBe("個人開発");
    expect(spareAxis([a("作家", 5, 5, 2), a("個人開発", 5, 4, 0)])).toBe("作家");
  });
  it("どこも遅れていなければ null", () => {
    expect(spareAxis([a("作家", 5, 5, 0)])).toBeNull();
    expect(spareAxis([])).toBeNull();
  });
});

describe("tapAmount", () => {
  it("目標までの残りを足す。もう届いていれば 0", () => {
    expect(tapAmount(30, 0)).toBe(30);
    expect(tapAmount(120, 45)).toBe(75);
    expect(tapAmount(30, 40)).toBe(0);
  });
});

describe("amountStep・clampAmount", () => {
  it("分は目標60分以上で15分刻み、短ければ5分刻み。ほかの単位は1", () => {
    expect(amountStep(60, "分")).toBe(15);
    expect(amountStep(30, "分")).toBe(5);
    expect(amountStep(3, "行")).toBe(1);
  });
  it("0 から目標の2倍までに収める", () => {
    expect(clampAmount(-5, 30)).toBe(0);
    expect(clampAmount(45, 30)).toBe(45);
    expect(clampAmount(90, 30)).toBe(60);
    expect(clampAmount(Number.NaN, 30)).toBe(0);
  });
});
