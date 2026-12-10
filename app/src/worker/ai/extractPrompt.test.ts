import { describe, expect, it } from "vitest";
import { ExtractOutput, extractUserPrompt } from "./extractPrompt";

describe("extractUserPrompt", () => {
  it("クエストの id・目標・単位と、報告の文を並べる", () => {
    const p = extractUserPrompt(
      [
        { id: 3, title: "小説を書く", target: 2, unit: "枚" },
        { id: 4, title: "英語", target: 30, unit: "分" },
      ],
      "小説は1枚半。英語は全部やった",
    );
    expect(p).toContain("quest_id 3：小説を書く（目標 2枚）");
    expect(p).toContain("quest_id 4：英語（目標 30分）");
    expect(p.endsWith("小説は1枚半。英語は全部やった")).toBe(true);
  });
});

describe("ExtractOutput", () => {
  it("形が違う出力は受け付けない", () => {
    expect(ExtractOutput.safeParse({ entries: [{ quest_id: 1, actual: 1.5, memo: "" }] }).success).toBe(true);
    expect(ExtractOutput.safeParse({ entries: [{ quest_id: "1", actual: 1 }] }).success).toBe(false);
  });
});
