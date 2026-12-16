import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
// 本地调试默认代理到旧域名上的生产 API（新域名备案期间 web.lianleme.xyz 暂不可用），可用 API_ORIGIN 覆盖。
const backend = {
  target: process.env.API_ORIGIN || "https://good-luck-lct.icu",
  changeOrigin: true,
};
const proxy = {
  "/auth/web/": { ...backend },
  "^/me/(plan/projects|checkins|statistics/projects)([?]|$)": { ...backend },
};
export default defineConfig({
  plugins: [tailwind()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        meadow: fileURLToPath(new URL("./meadow.html", import.meta.url)),
        inlineTextMorph: fileURLToPath(
          new URL("./inline-text-morph.html", import.meta.url),
        ),
      },
    },
  },
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy },
  preview: { proxy },
});
