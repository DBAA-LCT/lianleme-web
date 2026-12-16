import { preview } from "vite";

// 只提供本地构建产物。即使模拟路由漏配，也不能转发到线上接口。
const server = await preview({
  configFile: false,
  preview: { host: "127.0.0.1", port: 0, strictPort: true },
});
try {
  const { port } = server.httpServer.address();
  process.env.SMOKE_ORIGIN = `http://127.0.0.1:${port}`;
  await import("../smoke.mjs");
} finally {
  await server.close();
}
