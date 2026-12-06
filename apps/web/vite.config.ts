import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const apiTarget = process.env.VITE_API_PROXY_TARGET ?? "http://127.0.0.1:3000";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "prompt",
      // Staging on sslip: destroy sticky Telegram WebView service workers.
      selfDestroying: true,
      includeAssets: ["favicon.svg", "icons/*.png"],
      manifest: {
        name: "Lawyer Chess Club",
        short_name: "LCC",
        description: "Закрытый шахматный клуб юристов Москвы",
        theme_color: "#1B4332",
        background_color: "#F5F1E8",
        display: "standalone",
        start_url: "/",
        lang: "ru",
        icons: [
          {
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,ico,svg,woff2,png}"],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/v1": { target: apiTarget, changeOrigin: true },
      "/live": { target: apiTarget, changeOrigin: true },
      "/ready": { target: apiTarget, changeOrigin: true },
    },
  },
  preview: {
    host: true,
    port: 5173,
  },
});
