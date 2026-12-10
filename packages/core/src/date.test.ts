import { describe, expect, it } from "vitest";
import { monthOf, toLocalDate, toLocalTime } from "./date";

describe("toLocalDate", () => {
  it("UTCでは前日でも、日本ではもう翌日になる", () => {
    // UTC 12/20 22:00 = 日本 12/21 7:00
    const instant = new Date("2026-12-20T22:00:00Z");
    expect(toLocalDate(instant, "Asia/Tokyo")).toBe("2026-12-21");
    expect(toLocalDate(instant, "UTC")).toBe("2026-12-20");
  });

  it("年をまたぐ瞬間も正しく扱う", () => {
    const instant = new Date("2026-12-31T15:00:00Z"); // 日本 1/1 0:00
    expect(toLocalDate(instant, "Asia/Tokyo")).toBe("2027-01-01");
  });
});

describe("toLocalTime", () => {
  it("地域の時刻を 24時間表記で返す", () => {
    const instant = new Date("2026-12-20T22:05:00Z");
    expect(toLocalTime(instant, "Asia/Tokyo")).toBe("07:05");
  });

  it("真夜中は 00:00 になる（24:00 にならない）", () => {
    const instant = new Date("2026-12-31T15:00:00Z");
    expect(toLocalTime(instant, "Asia/Tokyo")).toBe("00:00");
  });
});

describe("monthOf", () => {
  it("日付から月を取り出す", () => {
    expect(monthOf("2027-01-01")).toBe("2027-01");
  });
});
