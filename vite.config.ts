import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
const proxy = {
  "/auth/web/": {
    target: process.env.API_ORIGIN || "https://good-luck-lct.icu",
    changeOrigin: true,
  },
};
export default defineConfig({
  plugins: [tailwind()],
  server: { proxy },
  preview: { proxy },
});
