import { describe, expect, it } from "vitest";
import { randomToken, safeEqual, sha256Hex } from "./crypto";

describe("randomToken", () => {
  it("毎回ちがう、64文字の16進数を返す", () => {
    const a = randomToken();
    const b = randomToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });
});

describe("sha256Hex", () => {
  it("よく知られた値と一致する", async () => {
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("safeEqual", () => {
  it("同じ文字列なら true、違えば false（長さが違っても）", async () => {
    expect(await safeEqual("correct horse", "correct horse")).toBe(true);
    expect(await safeEqual("correct horse", "correct hors")).toBe(false);
    expect(await safeEqual("", "x")).toBe(false);
  });
});
