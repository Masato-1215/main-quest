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
import { statusRoutes } from "./status";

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

app.notFound((c) => c.json({ error: "not_found" }, 404));

export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, _env: Env, _ctx: ExecutionContext) {
    // 毎朝の判定・クエスト作成・通知は、後のプルリクエストでここに足す。
  },
} satisfies ExportedHandler<Env>;
