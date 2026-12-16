# 你练了么 · Web

[打开网页版](https://web.lianleme.xyz/) · [微信小程序](https://github.com/DBAA-LCT/lianleme)

网页版使用 React 19、TypeScript、Vite 和 Tailwind CSS 4。山湖、倒影和帆船由 Canvas 在本地绘制。

<p align="center">
  <a href="public/miniprogram.jpg"><img src="public/miniprogram.jpg" width="172" alt="你练了么微信小程序码"></a><br>
  微信扫一扫，打开「你练了么」
</p>

![山湖日落登录页](preview.png)

[桌面端设计构想](docs/DESIGN_VISION.md) · 登录后的「今日」首屏、悬浮导航与液态玻璃交互。

## 当前功能

- 桌面与移动布局、实时时钟、全屏和示例计划预览。底部箭头可切换山湖日落、晴海灯塔、风吹麦浪与极光松林，浏览器会记住上次的选择。
- 首页常驻码可打开小程序。在小程序「我的 → 个人资料」点击「获取验证码」，60 秒内在电脑输入 9 位数字即可登录。每个码只能使用一次，过期后需重新获取。也可选择「微信扫码登录」扫描临时码。
- 微信小程序扫码、手机确认、查看个人计划和退出。验证码可配合开发版小程序使用，扫码需要正式版发布确认页。仅部署这个前端无法完成扫码。
- 登录后可查看北京时间今天起七天的待办排程、今日打卡进度与跳过状态。点表盘定位清单，点清单查看对应时间。切回网页或手动刷新可同步小程序的变化。「统计」显示各待办的本月完成、累计完成和跳过天数。打卡与编辑仍在小程序完成。示例数据只在浏览器内展示。
- 先部署支持网页会话的统一认证后端，在 Web 同源代理开放小程序已有的 `GET /me/plan/projects`、`GET /me/checkins?month=YYYY-MM` 和 `GET /me/statistics/projects`，再更新 Web。原有 `home` 不变，无需数据库迁移或更新小程序。旧版后端只显示计划名称。回退时先回退 Web，再回退代理与后端。

共享接口请求和类型由后端 OpenAPI 生成到 [sharedReads.ts](src/features/sharedReads.ts)，运行时校验在 [planApi.ts](src/features/planApi.ts)。计划接口的 `upcoming` 提供以北京时间为准的七天安排，空对象表示全天，null 表示该日没有安排。更新接口后在三仓工作区运行后端跨仓检查的 `--generate` 模式。

## 本地开发

请先阅读[开发与评审规范](AGENTS.md)。使用 Node.js 24 或更新版本，在仓库目录运行以下命令。

```sh
npm ci
npm run check
```

`npm run check` 执行格式检查、接口单测、TypeScript 检查和生产构建，全程不启动页面。`npm test` 单独运行接口单测。登录相关代码分为[接口校验](src/features/auth/api.ts)、[流程与状态](src/features/auth/useLogin.ts)和[视图](src/features/auth/Login.tsx)。

需要交互验证时，可用 `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` 启动开发服务。浏览器自动化为独立步骤，先完成构建并安装 `npx playwright install chromium`，再运行 `npm run test:smoke`。该命令在本机临时预览构建产物，使用模拟接口，结束时关闭浏览器与预览服务。CI 仅在手动运行 Code quality 时执行此项。

## 接入

网页版在 `https://web.lianleme.xyz` 提供服务。浏览器通过同源路径 `/auth/web/` 请求登录接口，Vite 默认将登录和上述三条读取请求代理到同一站点。本地联调可以在启动 Vite 前设置环境变量 `API_ORIGIN` 指向自己的后端。生产部署需配置 HTTPS 同源反向代理，转发 Cookie 和 Set-Cookie，禁用认证缓存，为生成小程序码的接口设置请求频率限制。请勿将微信密钥或 JWT 密钥写入前端。

后端需要 web_logins 迁移和配套接口。浏览器请求 start 获取小程序码，每两秒用独立凭证请求 poll。手机端调用 decision 确认后，浏览器通过 HttpOnly Cookie 访问 home，退出时调用 logout。扫码请求有效期两分钟，会话有效期十二小时。

## 致谢与许可

感谢 [LeiBox](https://leibox.pantoria.cn) 对组件整理、分发和 React 开发工具的贡献。本项目通过 LeiBox 接入 [液态玻璃卡片](https://leibox.pantoria.cn/docs/components/liquid-glass-card) 和 [液态玻璃按钮](https://leibox.pantoria.cn/docs/components/liquid-glass-button)。感谢 [Bilal Abdullah Gürşen](https://github.com/bilalgursen/liquid-glass) 创作原始组件。组件及渲染引擎保留 [MIT 许可证](src/components/liquid-glass/LICENSE)。不支持 WebGL 2 的设备使用 CSS 回退样式。

验证码登录采用 [LeiBox OTP Verification](https://leibox.pantoria.cn/docs/components/otp-verification)，保留胶囊展开、验证和错误动效，适配九位输入与服务端校验。组件包未附带的动效参数由本项目补充，相关字体和图标声明见组件源文件。

应用代码沿用主项目的 [GNU AGPL v3](LICENSE)。
