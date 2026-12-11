import { describe, expect, it } from "vitest";
import { assignAxes, formatWeekdays, parseWeekdays, patternDays, quotaProgress } from "./workdays";

const dec = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;
const DEC_QUOTAS = [
  { axis: "作家", count: 5 },
  { axis: "個人開発", count: 5 },
  { axis: "本業", count: 2 },
];

describe("assignAxes", () => {
  it("作業日がちょうど配分の合計なら、配分どおりの回数になる", () => {
    const days = [11, 12, 14, 15, 16, 18, 19, 21, 22, 23, 25, 26].map(dec);
    const result = assignAxes({ days, quotas: DEC_QUOTAS });
    expect(quotaProgress(DEC_QUOTAS, result)).toEqual([
      { axis: "作家", planned: 5, assigned: 5 },
      { axis: "個人開発", planned: 5, assigned: 5 },
      { axis: "本業", planned: 2, assigned: 2 },
    ]);
  });

  it("同じ軸が3日以上続かないように混ざる", () => {
    const days = [11, 12, 14, 15, 16, 18, 19, 21, 22, 23, 25, 26].map(dec);
    const axes = assignAxes({ days, quotas: DEC_QUOTAS }).map((a) => a.axis);
    for (let i = 2; i < axes.length; i++) {
      expect(axes[i] === axes[i - 1] && axes[i] === axes[i - 2]).toBe(false);
    }
  });

  it("回数の少ない軸（本業2回）は前半と後半に散らばる", () => {
    const days = [11, 12, 14, 15, 16, 18, 19, 21, 22, 23, 25, 26].map(dec);
    const result = assignAxes({ days, quotas: DEC_QUOTAS });
    const honGyo = result.filter((a) => a.axis === "本業").map((a) => a.date);
    expect(honGyo[0]! < dec(19)).toBe(true);
    expect(honGyo[1]! >= dec(19)).toBe(true);
  });

  it("日付の順番がばらばらでも、日付順に割り振る", () => {
    const result = assignAxes({ days: [dec(20), dec(10), dec(15)], quotas: [{ axis: "作家", count: 3 }] });
    expect(result.map((a) => a.date)).toEqual([dec(10), dec(15), dec(20)]);
  });

  it("作業日が配分より多いと、余った日は予備日（null）になる", () => {
    const result = assignAxes({
      days: [1, 2, 3, 4].map(dec),
      quotas: [
        { axis: "作家", count: 2 },
        { axis: "本業", count: 1 },
      ],
    });
    expect(result.map((a) => a.axis)).toEqual(["作家", "本業", "作家", null]);
  });

  it("作業日が配分より少なければ、足りない分は割り振られない", () => {
    const result = assignAxes({ days: [dec(1)], quotas: DEC_QUOTAS });
    expect(result).toEqual([{ date: dec(1), axis: "作家" }]);
  });

  it("動かさない日（過ぎた日）で使った回数は、先に引く", () => {
    const result = assignAxes({
      days: [dec(20), dec(21)],
      quotas: [
        { axis: "作家", count: 2 },
        { axis: "本業", count: 1 },
      ],
      locked: [
        { date: dec(10), axis: "作家" },
        { date: dec(11), axis: "作家" },
      ],
    });
    expect(result.map((a) => a.axis)).toEqual(["本業", null]);
  });

  it("作業日がなければ空", () => {
    expect(assignAxes({ days: [], quotas: DEC_QUOTAS })).toEqual([]);
  });
});

describe("曜日のパターン", () => {
  it("曜日の設定を読み、そろえる", () => {
    expect(parseWeekdays("51234")).toEqual([1, 2, 3, 4, 5]);
    expect(parseWeekdays("1x17")).toEqual([1]);
    expect(formatWeekdays([5, 1, 1])).toBe("15");
  });

  it("from 以降で決めた曜日の日を並べる（2026-12-11 は金曜）", () => {
    const days = patternDays({ month: "2026-12", from: "2026-12-11", weekdays: [1, 2, 3, 4, 5] });
    expect(days[0]).toBe("2026-12-11");
    expect(days).not.toContain("2026-12-12");
    expect(days).toHaveLength(15);
    expect(days.at(-1)).toBe("2026-12-31");
  });

  it("曜日がなければ空", () => {
    expect(patternDays({ month: "2026-12", from: "2026-12-01", weekdays: [] })).toEqual([]);
  });
});
