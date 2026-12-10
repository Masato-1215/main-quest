/**
 * Claude API を呼ぶ入り口。
 * - 出力は JSON スキーマ（zod）で受け取り、SDK が検証してから返す
 * - 呼ぶたびに利用量を ai_usage 表に記録する
 * - Sonnet が安全のための判定で断ったときは、API 側で別のモデルに切り替えて続ける（fallbacks: "default"）
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import type { Env } from "../env";
import { costUsd } from "./pricing";

export class AiUnavailableError extends Error {}

export async function callStructured<T extends z.ZodType>(args: {
  env: Env;
  userId: string;
  month: string;
  purpose: string;
  model: string;
  effort: "low" | "medium" | "high";
  system: string;
  user: string;
  schema: T;
  maxTokens?: number;
}): Promise<z.infer<T>> {
  if (!args.env.ANTHROPIC_API_KEY) throw new AiUnavailableError("ANTHROPIC_API_KEY が設定されていません。");
  const client = new Anthropic({ apiKey: args.env.ANTHROPIC_API_KEY });

  // Sonnet は断られたときに API 側で別モデルに切り替える。Haiku 5.5 にはこの仕組みがない
  const fallback = args.model.startsWith("claude-sonnet")
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
    : {};
  const response = await client.beta.messages.parse({
    model: args.model,
    max_tokens: args.maxTokens ?? 16000,
    ...fallback,
    output_config: { effort: args.effort, format: betaZodOutputFormat(args.schema) },
    system: args.system,
    messages: [{ role: "user", content: args.user }],
  });

  await args.env.DB.prepare(
    "INSERT INTO ai_usage (user_id, month, purpose, model, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(
      args.userId,
      args.month,
      args.purpose,
      response.model,
      response.usage.input_tokens,
      response.usage.output_tokens,
      response.usage.cache_read_input_tokens ?? 0,
      response.usage.cache_creation_input_tokens ?? 0,
      costUsd(response.model, response.usage),
    )
    .run();

  if (response.stop_reason === "refusal") throw new AiUnavailableError("AI に断られました。");
  if (response.stop_reason === "max_tokens") throw new AiUnavailableError("AI の出力が途中で切れました。");
  if (!response.parsed_output) throw new AiUnavailableError("AI の出力を読めませんでした。");
  return response.parsed_output as z.infer<T>;
}

/** その月の AI の推定費用（円） */
export async function monthCostJpy(db: D1Database, userId: string, month: string, jpyPerUsd: number) {
  const row = await db
    .prepare("SELECT COALESCE(SUM(cost_usd), 0) AS usd, COUNT(*) AS calls FROM ai_usage WHERE user_id = ? AND month = ?")
    .bind(userId, month)
    .first<{ usd: number; calls: number }>();
  return { jpy: Math.round((row?.usd ?? 0) * jpyPerUsd * 10) / 10, calls: row?.calls ?? 0 };
}
