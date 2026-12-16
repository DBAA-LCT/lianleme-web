import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
const backend = {
  target: process.env.API_ORIGIN || "https://web.lianleme.xyz",
  changeOrigin: true,
};
const proxy = {
  "/auth/web/": { ...backend },
  "^/me/(plan/projects|checkins|statistics/projects)([?]|$)": { ...backend },
};
export default defineConfig({
  plugins: [tailwind()],
  server: { proxy },
  preview: { proxy },
});
