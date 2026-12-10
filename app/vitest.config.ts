import { defineConfig } from "vitest/config";

// 単体テストは Node で動かす（Cloudflare の実行環境は立ち上げない）。
export default defineConfig({
  test: { include: ["src/**/*.test.ts"] },
});
