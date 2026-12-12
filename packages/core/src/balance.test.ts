import { describe, expect, it } from "vitest";
import { axisBalance } from "./balance";

const quotas = [
  { axis: "作家", count: 8 },
  { axis: "個人開発", count: 8 },
];

describe("axisBalance", () => {
  it("過ぎた日の達成度を足し、1回分以上の遅れを知らせる", () => {
    const r = axisBalance({
      quotas,
      today: "2026-12-24",
      days: [
        { date: "2026-12-21", axis: "作家", goalRatio: 1 },
        { date: "2026-12-22", axis: "個人開発", goalRatio: 0 },
        { date: "2026-12-23", axis: "個人開発", goalRatio: 0.5 },
        { date: "2026-12-24", axis: "作家", goalRatio: null }, // 今日はまだ数えない
        { date: "2026-12-25", axis: null, goalRatio: null }, // 予備日
      ],
    });
    expect(r).toEqual([
      { axis: "作家", planned: 8, scheduled: 2, past: 1, done: 1, behind: 0, lagging: false },
      { axis: "個人開発", planned: 8, scheduled: 2, past: 2, done: 0.5, behind: 1.5, lagging: true },
    ]);
  });

  it("判定前の日は 0 回として数える", () => {
    const [w] = axisBalance({ quotas, today: "2026-12-22", days: [{ date: "2026-12-21", axis: "作家", goalRatio: null }] });
    expect(w!.done).toBe(0);
    expect(w!.lagging).toBe(true);
  });

  it("予備日に進めた軸は、その軸のできた回数に足して遅れを減らす", () => {
    const [w] = axisBalance({
      quotas,
      today: "2026-12-24",
      days: [
        { date: "2026-12-21", axis: "作家", goalRatio: 0 },
        { date: "2026-12-22", axis: null, goalRatio: 1, creditAxis: "作家" },
      ],
    });
    expect(w).toMatchObject({ past: 1, done: 1, behind: 0 });
  });

  it("クエスト以外の記録は、1件1回として今日の分もすぐ数える", () => {
    const [w] = axisBalance({
      quotas,
      today: "2026-12-13",
      days: [{ date: "2026-12-11", axis: "作家", goalRatio: 0 }],
      extras: [
        { date: "2026-12-12", axis: "作家" },
        { date: "2026-12-13", axis: "作家" },
        { date: "2026-12-14", axis: "作家" },
      ],
    });
    expect(w).toMatchObject({ past: 1, done: 2, behind: 0 });
  });
});
