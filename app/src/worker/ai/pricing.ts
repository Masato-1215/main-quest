/**
 * AI の費用の計算。単価は 100万トークンあたりのドル（2026-12 時点の公開価格）。
 * 円は 1ドル = 155円 の仮の値で計算する（為替で変わる）。
 */

export const MODELS = {
  /** 考える処理：クエスト作成、対話、月の目標 */
  think: "claude-sonnet-5-5",
  /** 単純な処理：報告からの数字の抜き出し */
  extract: "claude-haiku-5-5",
} as const;

interface Price {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

const PRICES: Record<string, Price> = {
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-sonnet-5": { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
};

export const JPY_PER_USD = 155;
export const BUDGET = {
  /** 月の予算（円） */
  limitJpy: 500,
  /** これを超えたら画面で知らせる */
  warnJpy: 400,
  /** これを超えたら、毎朝のクエスト以外の AI（対話など）を止める */
  stopExtrasJpy: 450,
};

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}

/** 1回の呼び出しの費用（ドル）。知らないモデルは Sonnet の単価で高めに見積もる */
export function costUsd(model: string, usage: Usage): number {
  const p = PRICES[model] ?? PRICES["claude-sonnet-5-5"]!;
  return (
    (usage.input_tokens * p.input +
      usage.output_tokens * p.output +
      (usage.cache_read_input_tokens ?? 0) * p.cacheRead +
      (usage.cache_creation_input_tokens ?? 0) * p.cacheWrite) /
    1_000_000
  );
}

export function budgetState(costJpy: number): "ok" | "warn" | "stop_extras" | "over" {
  if (costJpy >= BUDGET.limitJpy) return "over";
  if (costJpy >= BUDGET.stopExtrasJpy) return "stop_extras";
  if (costJpy >= BUDGET.warnJpy) return "warn";
  return "ok";
}
