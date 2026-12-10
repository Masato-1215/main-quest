/**
 * サーバー（Cloudflare Worker）の入り口。
 *
 * - /api/... … アプリの API。ログイン以外はログインが必要
 * - それ以外 … 画面（PWA）のファイル。wrangler.jsonc の assets 設定で自動的に返る
 * - scheduled … 定時実行（Cron）。毎朝のクエスト作成と通知をここに足していく
 */
import { Hono } from "hono";
import { authRoutes, requireLogin } from "./auth";
import type { AppBindings, Env } from "./env";
import { calendarRoutes } from "./calendar";
import { goalRoutes } from "./goals";
import { habitRoutes } from "./habits";
import { questRoutes } from "./quests";
import { reportRoutes } from "./reports";
import { runMornings } from "./morning";
import { pushRoutes } from "./push/routes";
import { statusRoutes } from "./status";
import { understandingRoutes } from "./understanding";

const app = new Hono<AppBindings>().basePath("/api");

app.route("/auth", authRoutes);

app.use("*", async (c, next) => {
  if (c.req.path.startsWith("/api/auth/")) return next();
  return requireLogin(c, next);
});

app.get("/me", (c) => c.json({ userId: c.get("userId") }));
app.route("/", goalRoutes);
app.route("/", habitRoutes);
app.route("/", calendarRoutes);
app.route("/", questRoutes);
app.route("/", reportRoutes);
app.route("/", statusRoutes);
app.route("/", pushRoutes);
app.route("/", understandingRoutes);

app.notFound((c) => c.json({ error: "not_found" }, 404));

export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    // 15分ごと。毎朝の時刻を過ぎた利用者の、判定・クエスト作成・通知
    ctx.waitUntil(runMornings(env));
  },
} satisfies ExportedHandler<Env>;
