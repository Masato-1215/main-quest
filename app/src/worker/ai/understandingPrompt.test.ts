import { describe, expect, it } from "vitest";
import { UnderstandingOutput, understandingUserPrompt } from "./understandingPrompt";

const context = {
  today: "2026-12-21",
  weekday: "月",
  workAxis: "作家",
  penaltyCount: 0,
  monthGoals: [],
  monthQuota: [],
  quarterGoals: [],
  yearGoals: [],
  finalGoals: [],
  habits: [],
  notes: [],
  understandings: ["古い決まり"],
  recent: [],
};

describe("understandingUserPrompt", () => {
  it("今ある決まりを番号つきで、対話を古い順に、今の発言を最後に並べる", () => {
    const p = understandingUserPrompt({
      context,
      rules: [{ id: 7, text: "作家の日は題材決めを先に出す" }],
      history: [
        { role: "user", content: "原稿ばかり出る" },
        { role: "assistant", content: "何を先に出すべきですか。" },
      ],
      message: "題材を先に決めたい",
    });
    expect(p).toContain("- 7：作家の日は題材決めを先に出す");
    expect(p.indexOf("利用者：原稿ばかり出る")).toBeLessThan(p.indexOf("システム：何を先に出すべきですか。"));
    expect(p.endsWith("# 利用者の今の発言\n題材を先に決めたい")).toBe(true);
    // 決まりは番号つきの欄だけに出す（目標の材料の欄に重ねて出さない）
    expect(p).not.toContain("古い決まり");
  });
});

describe("UnderstandingOutput", () => {
  it("reply・add・remove の形だけを受け付ける", () => {
    expect(UnderstandingOutput.safeParse({ reply: "了解", add: ["x"], remove: [1] }).success).toBe(true);
    expect(UnderstandingOutput.safeParse({ reply: "了解", add: "x", remove: [] }).success).toBe(false);
  });
});
