import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages では https://<ユーザー名>.github.io/main-quest/ に置かれるので、その下を基準にする。
const base = process.env.BASE_PATH ?? "/main-quest/";

export default defineConfig({
  base,
  plugins: [
    react(),
    // PWA：ホーム画面に追加でき、電波がなくても開けるようにする。
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Main Quest",
        short_name: "Main Quest",
        description: "長期のゴールから逆算した計画で、目標に近づけているかを確かめる",
        lang: "ja",
        display: "standalone",
        start_url: base,
        scope: base,
        background_color: "#f7f7f5",
        theme_color: "#2f6feb",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
});
