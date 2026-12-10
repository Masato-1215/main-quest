import { describe, expect, it } from "vitest";
import { MonthOutput, monthUserPrompt } from "./monthPrompt";

const context = {
  today: "2027-01-01",
  weekday: "金",
  workAxis: null,
  penaltyCount: 0,
  monthGoals: [{ axis: "作家", title: "古い月の目標", measure: null }],
  monthQuota: [],
  quarterGoals: [{ axis: "作家", period: "2027-Q1", title: "短編の題材を決め、書き始める", measure: "冒頭3枚" }],
  yearGoals: [],
  finalGoals: [],
  habits: [],
  notes: [],
  understandings: ["作家の日は題材決めを先に出す"],
  recent: [],
};

describe("monthUserPrompt", () => {
  it("四半期の目標・直した理解・先月の数字とクエストの実績を渡す", () => {
    const p = monthUserPrompt({
      month: "2027-01",
      context,
      review: {
        month: "2026-12",
        axes: [{ axis: "作家", planned: 5, scheduled: 5, past: 5, done: 3.5, behind: 1.5, lagging: true }],
        judgedDays: 10,
        clearedDays: 6,
        xpTotal: 120,
      },
      lastGoals: [{ axis: "作家", title: "題材を1つに決める", measure: "メモがある" }],
      lastQuests: [{ date: "2026-12-21", title: "題材の候補を出す", target: 3, actual: 2, unit: "個", memo: "悪役の案" }],
      defaultSessions: [{ axis: "作家", count: 8 }],
    });
    expect(p).toContain("短編の題材を決め、書き始める");
    expect(p).toContain("作家の日は題材決めを先に出す");
    expect(p).toContain("作家：できた 3.5 回 / 目標 5 回");
    expect(p).toContain("判定した日：10日、そのうち全部達成：6日");
    expect(p).toContain("2026-12-21 題材の候補を出す：2 / 3個（メモ：悪役の案）");
    expect(p).toContain("- 作家：8");
    // 先月の「今月の目標」を、今月の目標として混ぜない
    expect(p).not.toContain("古い月の目標");
  });

  it("先月の記録がなければ「記録なし」", () => {
    const p = monthUserPrompt({ month: "2027-01", context, review: null, lastGoals: [], lastQuests: [], defaultSessions: [] });
    expect(p).toContain("# 先月の数字\n- 記録なし");
  });
});

describe("MonthOutput", () => {
  it("振り返りと、月の目標 JSON と同じ形の goals・sessions を持つ", () => {
    const ok = MonthOutput.safeParse({
      message: "1月の目標を設定しました。",
      review: { summary: "s", axes: [{ axis: "作家", comment: "c" }] },
      sessions: [{ axis: "作家", count: 8 }],
      goals: [{ axis: "作家", goal: "g", done_when: "d" }],
    });
    expect(ok.success).toBe(true);
  });
});
