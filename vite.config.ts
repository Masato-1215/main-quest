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
      includeAssets: ["favicon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"],
      workbox: {
        // ドット文字のファイルは文字の種類ごとに分かれていて数が多いので、
        // 最初に全部は取らず、使った分だけ端末に残して電波がなくても表示できるようにする。
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === "font",
            handler: "CacheFirst",
            options: { cacheName: "fonts", expiration: { maxEntries: 300 } },
          },
        ],
      },
      manifest: {
        id: base,
        name: "Main Quest",
        short_name: "Main Quest",
        description: "長期のゴールから逆算した計画で、目標に近づけているかを確かめる",
        lang: "ja",
        display: "standalone",
        orientation: "portrait",
        start_url: base,
        scope: base,
        background_color: "#0d1021",
        theme_color: "#0d1021",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          // 丸や角丸に切り抜かれる端末用。主人公が欠けないよう余白を広くした別の絵。
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
});
