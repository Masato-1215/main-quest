import { describe, expect, it } from "vitest";
import { firstDayOf, prevMonth } from "./date";
import { monthReview } from "./review";

describe("prevMonth / firstDayOf", () => {
  it("年をまたぐ", () => {
    expect(prevMonth("2027-01")).toBe("2026-12");
    expect(prevMonth("2027-10")).toBe("2027-09");
    expect(firstDayOf("2027-01")).toBe("2027-01-01");
  });
});

describe("monthReview", () => {
  it("月末の日まで過ぎたものとして数え、達成した日と経験値を合計する", () => {
    const r = monthReview({
      month: "2026-12",
      nextMonth: "2027-01",
      quotas: [
        { axis: "作家", count: 5 },
        { axis: "本業", count: 2 },
      ],
      days: [
        { date: "2026-12-21", axis: "作家", goalRatio: 1, cleared: true, xpDelta: 40 },
        { date: "2026-12-30", axis: "本業", goalRatio: 0, cleared: false, xpDelta: -50 },
        { date: "2026-12-31", axis: null, goalRatio: null, cleared: true, xpDelta: 10 },
        { date: "2027-01-01", axis: "作家", goalRatio: null, cleared: null, xpDelta: null }, // 翌月は数えない
      ],
    });
    expect(r.axes.map((a) => [a.axis, a.past, a.done, a.lagging])).toEqual([
      ["作家", 1, 1, false],
      ["本業", 1, 0, true],
    ]);
    expect(r).toMatchObject({ judgedDays: 3, clearedDays: 2, xpTotal: 0 });
  });
});
