import { describe, expect, it } from "vitest";
import { isMorningDue, isValidTime } from "./morning";

describe("isMorningDue", () => {
  const base = { today: "2026-12-21", notifyTime: "07:00", lastRun: "2026-12-20" };
  it("時刻の前は走らない", () => {
    expect(isMorningDue({ ...base, now: "06:59" })).toBe(false);
  });
  it("時刻を過ぎたら走る（定時実行が抜けても、あとの回で取り返す）", () => {
    expect(isMorningDue({ ...base, now: "07:00" })).toBe(true);
    expect(isMorningDue({ ...base, now: "09:45" })).toBe(true);
  });
  it("今日もう走っていたら走らない", () => {
    expect(isMorningDue({ ...base, now: "07:15", lastRun: "2026-12-21" })).toBe(false);
  });
  it("一度も走っていなければ走る", () => {
    expect(isMorningDue({ ...base, now: "07:15", lastRun: null })).toBe(true);
  });
  it("時刻の形が正しくなければ走らない", () => {
    expect(isMorningDue({ ...base, now: "07:15", notifyTime: "7:00" })).toBe(false);
  });
});

describe("isValidTime", () => {
  it("00:00〜23:59 だけを認める", () => {
    expect(isValidTime("00:00")).toBe(true);
    expect(isValidTime("23:59")).toBe(true);
    expect(isValidTime("24:00")).toBe(false);
    expect(isValidTime("7:00")).toBe(false);
  });
});
