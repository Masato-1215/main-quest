import { describe, expect, it } from "vitest";
import { extraXp, isLogAxis, statsOfAxis } from "./axes";
import { RULES } from "./rules";

describe("extraXp", () => {
  it("作業の軸は目標クエスト、英語は習慣クエストと同じ経験値。能力値は軸で決まる", () => {
    const r = extraXp([{ axis: "作家" }, { axis: "英語" }]);
    expect(r.earned).toBe(RULES.extraXp.work + RULES.extraXp.habit);
    expect(r.statGains.creativity).toBe(RULES.extraXp.work);
    expect(r.statGains.intellect).toBe(RULES.extraXp.habit / 2);
    expect(r.statGains.charm).toBe(RULES.extraXp.habit / 2);
  });
  it("記録がなければ 0", () => {
    expect(extraXp([]).earned).toBe(0);
  });
});

describe("軸", () => {
  it("記録できる軸は小説・開発・資格・英語の4つ", () => {
    expect(["作家", "個人開発", "本業", "英語"].every(isLogAxis)).toBe(true);
    expect(isLogAxis("罰")).toBe(false);
  });
  it("知らない軸の能力値は fallback", () => {
    expect(statsOfAxis("料理", ["endurance"])).toEqual(["endurance"]);
  });
});
