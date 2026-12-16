# 你练了么 · Web

[打开网页版](https://web.lianleme.xyz/) · [微信小程序](https://github.com/DBAA-LCT/lianleme)

网页版使用 React 19、TypeScript、Vite 和 Tailwind CSS 4。未登录首页为 Meadow Rise Footer 背景，标题下是一句可点选的胶囊句子（InlineTextMorph 变形），句子下方是对应面板（小程序码 / 下载按钮 / 登录区）。登录后的「今日」页以绿蓝光斑 Canvas 为背景，指针移动时产生折射光影与星光涟漪。

<p align="center">
  <a href="public/miniprogram.jpg"><img src="public/miniprogram.jpg" width="172" alt="你练了么微信小程序码"></a><br>
  微信扫一扫，打开「你练了么」
</p>

![山湖日落登录页](preview.png)

[桌面端设计构想](docs/DESIGN_VISION.md) · 登录后的「今日」首屏、悬浮导航与液态玻璃交互。

## 当前功能

- 桌面与移动布局与全屏。未登录首页为 Meadow Rise Footer 背景：Canvas 绘制的雾中山丘、订阅表单、链接列与野花线稿。标题下是一句内联胶囊句子：`用 [电脑端] 的 [Web]，以 [微信扫码] 登录。`点「平台」在电脑端 / 手机端间切换，点「客户端」在所选端内循环（手机端：小程序 / 安卓 / 苹果 / 鸿蒙；电脑端：Windows / Web），点「登录方式」在微信扫码 / 验证码间切换；句子随选择变形，下方卡片同步显示对应内容：小程序显示小程序码，Windows 显示「下载」进度按钮（安装包未发布时点击提示「安装包正在准备中，敬请期待」），Web 且需登录时显示登录区。不需要登录的客户端把句子收尾为对应说明（如「微信扫码打开。」「下载桌面版。」「敬请期待。」）。默认 `电脑端 → Web → 微信扫码`，各端记住上次选的客户端，切换平台或客户端时登录方式回到微信扫码。
- 登录后桌面背景是虚化的绿蓝光斑与暖白光池，指针移动时折射光层并浮现星光微粒与水面涟漪；系统启用「减少动态效果」时保持静止。
- 登录区默认「微信扫码」，选中 Web 后即请求临时小程序码并轮询，可点「重新获取小程序码」重试；点「验证码」切换为六位验证码输入（Sigil 组件，带逐格动效、错误提示与成功封缄动画）。在小程序「我的 → 个人资料」点击「获取验证码」，60 秒内在电脑输入 6 位数字即可登录。每个码只能使用一次，过期后需重新获取；切回「微信扫码」或切到其他客户端会取消当前轮询。
- 微信小程序扫码、手机确认、查看个人计划和退出。验证码可配合开发版小程序使用，扫码需要正式版发布确认页。仅部署这个前端无法完成扫码。
- 登录后可查看北京时间今天起七天的待办排程、今日打卡进度与跳过状态。点表盘定位清单，点清单查看对应时间。切回网页或手动刷新可同步小程序的变化。「统计」显示各待办的本月完成、累计完成和跳过天数。打卡与编辑仍在小程序完成。
- 先部署支持网页会话的统一认证后端，在 Web 同源代理开放小程序已有的 `GET /me/plan/projects`、`GET /me/checkins?month=YYYY-MM` 和 `GET /me/statistics/projects`，再更新 Web。原有 `home` 不变，无需数据库迁移或更新小程序。旧版后端只显示计划名称。回退时先回退 Web，再回退代理与后端。

共享接口请求和类型由后端 OpenAPI 生成到 [sharedReads.ts](src/features/sharedReads.ts)，运行时校验在 [planApi.ts](src/features/planApi.ts)。计划接口的 `upcoming` 提供以北京时间为准的七天安排，空对象表示全天，null 表示该日没有安排。更新接口后在三仓工作区运行后端跨仓检查的 `--generate` 模式。

## 组件

组件目录遵循 shadcn 结构：`@/` 指向 `src/`（`tsconfig.json` 与 `vite.config.ts` 同步配置），`components.json` 描述 Tailwind 4 与路径别名，通用 `cn` 位于 `src/lib/utils.ts`。

- `src/components/ui/meadow-rise-footer.tsx`：Meadow Rise Footer 组件，Canvas 绘制山丘背景并内置标题、一句式客户端选择器、CTA、订阅表单与链接列；样式全部限定在 `.mrf-` 作用域内，不请求外部资源。`clients` 配置平台与客户端（`sentence`、`qr`、`download`、`login` 等）；`login` 插槽在需要登录的客户端下渲染登录区并传入 `{ mode, setMode }`，与句子里的「登录方式」胶囊共享同一份状态。未登录首页的配置见 `src/main.tsx`（默认 `desktop → web → scan`）；演示见 `src/components/ui/meadow-rise-footer.demo.tsx`。
- `src/components/ui/progress-button.tsx`：ProgressButton 进度按钮（白色胶囊 + 液态分离的停止圆钮 + 柔光进度填充 + 完成回融），供客户端面板的 Windows「下载」使用；`unavailable` 时点击只显示提示气泡，传入 `onRun` 即可接入真实下载进度。
- `src/components/ui/sigil-otp-field.tsx`：Sigil 动态验证码输入组件，适配为可注入 `verify` 服务端校验与中文文案，登录卡片使用 `length={6}`。
- `src/components/ui/inline-text-morph/`：内联词组变形组件，独立预览 `/inline-text-morph.html`。其中 `MorphSentence.tsx` + `MorphSentenceEngine.ts` + `sentence-icons.ts` 是首页一句话胶囊句子使用的引擎（受控：React 持有状态，引擎按新旧模型做文字逐字变形、图标切换与整行替换；支持方向键、`prefers-reduced-motion` 与读屏朗读）。`Login` 的登录方式完全由 `mode` 受控（卡片内不再有切换标签或「先体验桌面版」入口）。
- 独立预览：`npm run dev` 后打开 `/meadow.html`，构建产物为 `dist/meadow.html`。

## 本地开发

请先阅读[开发与评审规范](AGENTS.md)。使用 Node.js 24 或更新版本，在仓库目录运行以下命令。

```sh
npm ci
npm run check
```

`npm run check` 执行格式检查、接口单测、TypeScript 检查和生产构建，全程不启动页面。`npm test` 单独运行接口单测。登录相关代码分为[接口校验](src/features/auth/api.ts)、[流程与状态](src/features/auth/useLogin.ts)和[视图](src/features/auth/Login.tsx)。

需要交互验证时，可用 `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` 启动开发服务。浏览器自动化为独立步骤，先完成构建并安装 `npx playwright install chromium`，再运行 `npm run test:smoke`。该命令在本机临时预览构建产物，使用模拟接口，结束时关闭浏览器与预览服务。CI 仅在手动运行 Code quality 时执行此项。

## 自动部署

推送到 `main` 会触发 `.github/workflows/web-deploy.yml`：先运行部署脚本回归测试与 `npm run check`，再把 `dist/` 连同 `LICENSE.txt`、`liquid-glass-license.txt`、`source.txt` 打包，通过 SSH 交给服务器上的 `lianleme-web-deploy` 强制命令。服务器端脚本把版本解压到 `/www/server/nginx/html/lianleme-web/<短提交>/`，原子切换同目录的 `current` 链接，并把原始包与升级前链接记录到 `/root/lianleme/web-releases/<短提交>/`。

首次启用需在服务器以管理员身份安装一次（仓库 `deploy/` 目录下）：

```sh
sudo sh deploy/install-web-ci.sh /path/to/web-deploy-key.pub
```

GitHub 仓库需配置 `WEB_DEPLOY_HOST`、`WEB_DEPLOY_KEY`、`WEB_DEPLOY_KNOWN_HOSTS` 三个 Actions Secrets。本工作流只更新 `web.lianleme.xyz` 的静态目录；`mp.lianleme.xyz` 的小程序码页仍按后端仓库 `docs/WEB_RELEASE.md` 处理。

## 接入

网页版在 `https://web.lianleme.xyz` 提供服务。浏览器通过同源路径 `/auth/web/` 请求登录接口，Vite 默认将登录和上述三条读取请求代理到同一站点。本地联调可以在启动 Vite 前设置环境变量 `API_ORIGIN` 指向自己的后端。生产部署需配置 HTTPS 同源反向代理，转发 Cookie 和 Set-Cookie，禁用认证缓存，为生成小程序码的接口设置请求频率限制。请勿将微信密钥或 JWT 密钥写入前端。

后端需要 web_logins 迁移和配套接口。浏览器请求 start 获取小程序码，每两秒用独立凭证请求 poll。手机端调用 decision 确认后，浏览器通过 HttpOnly Cookie 访问 home，退出时调用 logout。扫码请求有效期两分钟，会话有效期十二小时。

## 致谢与许可

首页「流光」背景的视觉灵感来自 [Stella Peng 的 Name card](https://bencho.dev/finds/abtste11a-name-card)，画面由本项目用 Canvas 原创绘制，未使用原作品素材。

感谢 [LeiBox](https://leibox.pantoria.cn) 对组件整理、分发和 React 开发工具的贡献。本项目通过 LeiBox 接入 [液态玻璃卡片](https://leibox.pantoria.cn/docs/components/liquid-glass-card) 和 [液态玻璃按钮](https://leibox.pantoria.cn/docs/components/liquid-glass-button)。感谢 [Bilal Abdullah Gürşen](https://github.com/bilalgursen/liquid-glass) 创作原始组件。组件及渲染引擎保留 [MIT 许可证](src/components/liquid-glass/LICENSE)。不支持 WebGL 2 的设备使用 CSS 回退样式。

验证码登录采用 [Sigil — Animated OTP Input](https://codeandchill.store/components/sigil)（Code and Chill），适配服务端校验与中文文案。下载按钮的液态分离交互参考 [Aviral 的 Progress button](https://bencho.dev/finds/aviralj02-progress-button)，由本项目用 React 与 SVG goo 滤镜重新实现。

应用代码沿用主项目的 [GNU AGPL v3](LICENSE)。
