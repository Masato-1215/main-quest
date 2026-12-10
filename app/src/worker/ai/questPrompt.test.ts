import { describe, expect, it } from "vitest";
import { QUEST_SYSTEM, questUserPrompt } from "./questPrompt";

describe("questUserPrompt", () => {
  const base = {
    today: "2026-12-21",
    weekday: "月",
    workAxis: "作家",
    penaltyCount: 1,
    monthGoals: [{ axis: "作家", title: "短編の題材を1つに決める", measure: "メモがある" }],
    monthQuota: [{ axis: "作家", count: 5, done: 2 }],
    quarterGoals: [],
    yearGoals: [],
    finalGoals: [{ axis: "作家", title: "出版する" }],
    habits: [{ name: "英語を毎日30分やる", axis: "英語", note: "AI英会話と英単語", goal: null }],
    notes: ["12月は準備期間"],
    understandings: [] as string[],
    recent: [],
  };

  it("作業日・罰の数・今月の目標と回数・習慣を含む", () => {
    const text = questUserPrompt(base);
    expect(text).toContain("作業日：作家");
    expect(text).toContain("# 罰クエストの数\n1");
    expect(text).toContain("[作家] 短編の題材を1つに決める（達成の基準：メモがある）");
    expect(text).toContain("作家：2 / 5");
    expect(text).toContain("英語を毎日30分やる（英語） メモ：AI英会話と英単語");
    expect(text).toContain("- 12月は準備期間");
  });

  it("作業日でない日・予備日を区別して書く。空の項目は「なし」", () => {
    expect(questUserPrompt({ ...base, workAxis: null })).toContain("作業日ではない");
    expect(questUserPrompt({ ...base, workAxis: "予備" })).toContain("予備日");
    expect(questUserPrompt(base)).toContain("# 四半期の目標\n- なし");
  });

  it("直した理解があれば「必ず従う」として渡す。なければ項目ごと出さない", () => {
    expect(questUserPrompt({ ...base, understandings: ["作家の日は題材決めを先に出す"] })).toContain(
      "# 利用者が直した理解（必ず従う）\n- 作家の日は題材決めを先に出す",
    );
    expect(questUserPrompt(base)).not.toContain("利用者が直した理解");
  });

  it("system には5つの能力値の名前が入る", () => {
    for (const s of ["創造力", "知力", "体力", "忍耐力", "魅力"]) expect(QUEST_SYSTEM).toContain(s);
  });
});
