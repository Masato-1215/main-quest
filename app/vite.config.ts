import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// 画面（React）と Worker を Vite でまとめてビルドする。
// `npm run dev` で、本番とほぼ同じ形（D1 もローカルで動く）で手元確認できる。
export default defineConfig({
  plugins: [react(), cloudflare()],
});
