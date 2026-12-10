import { describe, expect, it } from "vitest";
import { budgetState, costUsd } from "./pricing";

describe("costUsd", () => {
  it("Sonnet 5.5：入力6千・出力3千で 0.042 ドル", () => {
    expect(costUsd("claude-sonnet-5-5", { input_tokens: 6000, output_tokens: 3000 })).toBeCloseTo(0.042);
  });

  it("Haiku 5.5 はとても安い", () => {
    expect(costUsd("claude-haiku-5-5", { input_tokens: 2000, output_tokens: 500 })).toBeCloseTo(0.00045);
  });

  it("知らないモデルは Sonnet の単価で見積もる", () => {
    const usage = { input_tokens: 1000, output_tokens: 1000 };
    expect(costUsd("unknown", usage)).toBe(costUsd("claude-sonnet-5-5", usage));
  });
});

describe("budgetState", () => {
  it("400円で知らせ、450円で対話を止め、500円で上限", () => {
    expect([399, 400, 450, 500].map(budgetState)).toEqual(["ok", "warn", "stop_extras", "over"]);
  });
});
