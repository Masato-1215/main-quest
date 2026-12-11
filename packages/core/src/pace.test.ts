import { describe, expect, it } from "vitest";
import { habitRates, monthPace, percentOf } from "./pace";

describe("monthPace", () => {
  it("月の半分が過ぎて半分できていれば予定どおり", () => {
    // 4月は30日。16日の朝は15日過ぎている
    const p = monthPace({ planned: 8, done: 4, today: "2027-04-16", month: "2027-04" });
    expect(p).toMatchObject({ percent: 50, expected: 4, remaining: 4, daysLeft: 15, status: "onTrack" });
  });

  it("1回分以上少なければ behind、多ければ ahead", () => {
    expect(monthPace({ planned: 8, done: 2, today: "2027-04-16", month: "2027-04" }).status).toBe("behind");
    expect(monthPace({ planned: 8, done: 6, today: "2027-04-16", month: "2027-04" }).status).toBe("ahead");
  });

  it("本格開始の日が月の途中なら、その日から数える（試運転の日は数えない）", () => {
    const p = monthPace({ planned: 12, done: 0, today: "2026-12-11", month: "2026-12", start: "2026-12-11" });
    expect(p).toMatchObject({ expected: 0, daysLeft: 21, status: "onTrack" });
    // 12/11〜12/31 は21日。12/21 の朝は10日過ぎた
    expect(monthPace({ planned: 21, done: 10, today: "2026-12-21", month: "2026-12", start: "2026-12-11" }).expected).toBe(10);
  });

  it("目標を超えても 100%、残りは 0", () => {
    expect(monthPace({ planned: 4, done: 5, today: "2027-04-30", month: "2027-04" })).toMatchObject({ percent: 100, remaining: 0, daysLeft: 1 });
  });
});

describe("percentOf", () => {
  it("0〜100 の整数。分母が 0 なら 0", () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(3, 0)).toBe(0);
  });
});

describe("habitRates", () => {
  const q = (date: string, actual: number) => ({ axis: "英語", title: "英語を30分やる", date, target: 30, actual });
  it("過ぎた日と、今日終えた分で実施率を出す", () => {
    expect(habitRates([q("2026-12-11", 30), q("2026-12-12", 10), q("2026-12-13", 0)], "2026-12-13")).toEqual([
      { axis: "英語", title: "英語を30分やる", done: 1, days: 2, percent: 50 },
    ]);
    expect(habitRates([q("2026-12-11", 30), q("2026-12-12", 30)], "2026-12-12")[0]?.percent).toBe(100);
  });
});
