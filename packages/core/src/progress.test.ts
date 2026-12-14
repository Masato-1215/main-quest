import { describe, expect, it } from "vitest";
import {
  applyDay,
  dayXp,
  isTrialDay,
  judgeDay,
  levelOf,
  NEW_PLAYER,
  nextPenalty,
  xpForLevel,
  type Quest,
} from "./progress";

const write: Quest = { id: "w", kind: "goal", target: 2, stats: ["creativity"] };
const english: Quest = { id: "e", kind: "habit", target: 30, stats: ["intellect", "charm"] };
const penalty: Quest = { id: "p", kind: "penalty", target: 1, stats: ["endurance"] };

describe("judgeDay", () => {
  it("全部できたら達成", () => {
    const j = judgeDay([write, english], [
      { questId: "w", actual: 2 },
      { questId: "e", actual: 30 },
    ]);
    expect(j.cleared).toBe(true);
    expect(j.ratio).toBe(1);
  });

  it("途中までなら、その割合が達成度（目標以上は 1 で止める）。経験値の倍率は最大2倍まで伸びる", () => {
    const j = judgeDay([write, english], [
      { questId: "w", actual: 1 },
      { questId: "e", actual: 45 },
    ]);
    expect(j.quests).toEqual([
      { questId: "w", ratio: 0.5, xpRatio: 0.5 },
      { questId: "e", ratio: 1, xpRatio: 1.5 },
    ]);
    expect(j.ratio).toBe(0.75);
    expect(judgeDay([english], [{ questId: "e", actual: 120 }]).quests[0]?.xpRatio).toBe(2);
  });

  it("少しでもやったクエストは達成扱い。0 のクエストが1つでもあれば未達成", () => {
    expect(judgeDay([write, english], [{ questId: "w", actual: 0.5 }, { questId: "e", actual: 5 }]).cleared).toBe(true);
    expect(judgeDay([write, english], [{ questId: "w", actual: 2 }]).cleared).toBe(false);
  });

  it("報告がないクエストは 0。同じクエストの報告は足し合わせる", () => {
    const j = judgeDay([write, english], [
      { questId: "w", actual: 1 },
      { questId: "w", actual: 1 },
    ]);
    expect(j.quests).toEqual([
      { questId: "w", ratio: 1, xpRatio: 1 },
      { questId: "e", ratio: 0, xpRatio: 0 },
    ]);
  });
});

describe("dayXp", () => {
  it("全部できたら、種類ごとの経験値をそのままもらい、減らない", () => {
    const quests = [write, english];
    const xp = dayXp(quests, judgeDay(quests, [
      { questId: "w", actual: 2 },
      { questId: "e", actual: 30 },
    ]));
    expect(xp.earned).toBe(30 + 10);
    expect(xp.lost).toBe(0);
  });

  it("経験値はやった量に比例する。半分なら半分、多くやれば増える（最大2倍）。少しでもやれば減らない", () => {
    const quests = [english];
    const half = dayXp(quests, judgeDay(quests, [{ questId: "e", actual: 15 }]));
    const more = dayXp(quests, judgeDay(quests, [{ questId: "e", actual: 45 }]));
    const max = dayXp(quests, judgeDay(quests, [{ questId: "e", actual: 300 }]));
    expect([half.earned, more.earned, max.earned]).toEqual([5, 15, 20]);
    expect(half.lost).toBe(0);
  });

  it("0 のクエストがある日は、全体の達成度が高いほど減る経験値が少ない", () => {
    const quests = [write, english];
    const some = dayXp(quests, judgeDay(quests, [{ questId: "e", actual: 30 }]));
    const nothing = dayXp(quests, judgeDay(quests, []));
    expect(some.lost).toBe(25); // 50 × (1 − 0.5)
    expect(nothing.lost).toBe(50);
  });

  it("能力値は、もらえた経験値をそのクエストの能力値で分ける。習慣には忍耐力が必ず入る", () => {
    const quests = [write, english];
    const xp = dayXp(quests, judgeDay(quests, [
      { questId: "w", actual: 2 },
      { questId: "e", actual: 30 },
    ]));
    // 執筆 30 → 創造力 30。英語 10 → 知力・魅力・忍耐力で 3 ずつ
    expect(xp.statGains).toEqual({ creativity: 30, intellect: 3, vitality: 0, endurance: 3, charm: 3 });
  });
});

describe("nextPenalty（罰クエストの積み上げ）", () => {
  it("未達成が続くと、1 → 2 → 3 と増える", () => {
    let p = 0;
    p = nextPenalty({ day: "2026-12-21", nextDay: "2026-12-22", cleared: false, penaltyToday: p });
    expect(p).toBe(1);
    p = nextPenalty({ day: "2026-12-22", nextDay: "2026-12-23", cleared: false, penaltyToday: p });
    expect(p).toBe(2);
    p = nextPenalty({ day: "2026-12-23", nextDay: "2026-12-24", cleared: false, penaltyToday: p });
    expect(p).toBe(3);
  });

  it("達成したら 0 に戻る", () => {
    expect(nextPenalty({ day: "2026-12-21", nextDay: "2026-12-22", cleared: true, penaltyToday: 3 })).toBe(0);
  });

  it("上限はなく、月の中では増え続ける", () => {
    expect(nextPenalty({ day: "2026-12-29", nextDay: "2026-12-30", cleared: false, penaltyToday: 25 })).toBe(26);
  });

  it("月が変わったらリセット", () => {
    expect(nextPenalty({ day: "2026-12-31", nextDay: "2027-01-01", cleared: false, penaltyToday: 3 })).toBe(0);
  });
});

describe("applyDay", () => {
  it("未達成の日は経験値が減り、翌日に罰クエストが積まれる", () => {
    const state = { ...NEW_PLAYER, xp: 120 };
    const r = applyDay({
      state,
      day: "2026-12-21",
      nextDay: "2026-12-22",
      quests: [write, english],
      reports: [{ questId: "e", actual: 30 }],
    });
    // 英語だけ：+10、達成度 0.5 で −25
    expect(r.xpDelta).toBe(-15);
    expect(r.after.xp).toBe(105);
    expect(r.levelBefore).toBe(2);
    expect(r.levelAfter).toBe(2);
    expect(r.penaltyNext).toBe(1);
  });

  it("罰クエストをやり残すと雪だるま式に増える", () => {
    const r = applyDay({
      state: NEW_PLAYER,
      day: "2026-12-22",
      nextDay: "2026-12-23",
      quests: [write, penalty],
      reports: [{ questId: "w", actual: 2 }],
    });
    expect(r.judgement.cleared).toBe(false);
    expect(r.penaltyNext).toBe(2);
  });

  it("経験値が減ってレベルが下がることがある。0 より下にはならない", () => {
    const down = applyDay({
      state: { ...NEW_PLAYER, xp: 110 },
      day: "2026-12-21",
      nextDay: "2026-12-22",
      quests: [write],
      reports: [],
    });
    expect(down.levelBefore).toBe(2);
    expect(down.levelAfter).toBe(1);

    const floor = applyDay({ state: NEW_PLAYER, day: "2026-12-21", nextDay: "2026-12-22", quests: [write], reports: [] });
    expect(floor.after.xp).toBe(0);
  });

  it("能力値は下がらない", () => {
    const state = { xp: 500, stats: { ...NEW_PLAYER.stats, creativity: 40 } };
    const r = applyDay({ state, day: "2026-12-21", nextDay: "2026-12-22", quests: [write], reports: [] });
    expect(r.after.stats.creativity).toBe(40);
  });
});

describe("levelOf", () => {
  it("レベル1は0、2は100、3は300、4は600", () => {
    expect([0, 100, 300, 600].map(levelOf)).toEqual([1, 2, 3, 4]);
    expect([99, 299, 599].map(levelOf)).toEqual([1, 2, 3]);
    expect(xpForLevel(10)).toBe(4500);
  });
});

describe("isTrialDay", () => {
  it("本格開始の日より前だけが試運転", () => {
    expect(isTrialDay("2026-12-10", "2026-12-11")).toBe(true);
    expect(isTrialDay("2026-12-11", "2026-12-11")).toBe(false);
    expect(isTrialDay("2026-12-10", null)).toBe(false);
  });
});

describe("applyDay とクエスト以外の記録", () => {
  it("記録の経験値は足すだけで、達成・未達成と罰クエストは変わらない", () => {
    const base = { state: NEW_PLAYER, day: "2026-12-12", nextDay: "2026-12-13", quests: [write], reports: [] };
    const without = applyDay(base);
    const withLog = applyDay({ ...base, extras: [{ axis: "作家" }] });
    expect(withLog.judgement.cleared).toBe(false);
    expect(withLog.penaltyNext).toBe(without.penaltyNext);
    expect(withLog.extraEarned).toBe(30);
    expect(withLog.after.xp).toBe(Math.max(0, without.xp.earned + 30 - without.xp.lost));
    expect(withLog.after.stats.creativity).toBe(30);
  });
});
