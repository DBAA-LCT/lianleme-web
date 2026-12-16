import { chromium } from "playwright";
import assert from "node:assert/strict";

// The real service returns 32 bytes encoded as unpadded base64url and a PNG/JPEG.
const qr =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  let logged = false;
  let scenario = "waiting";
  let ticket;
  let attempts = 0;
  let polls = 0;
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/me/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    assert.equal(req.method(), "GET");
    assert.equal(req.headers()["x-web-client"], "1");
    if (!logged)
      return route.fulfill({ status: 401, json: { detail: "Unauthorized" } });
    if (url.pathname === "/me/checkins") return route.fulfill({ json: [] });
    if (url.pathname === "/me/statistics/projects")
      return route.fulfill({
        json: [
          {
            id: "1",
            title: "学习了么",
            completed_days: 7,
            month_completed_days: 2,
            skipped_days: 1,
          },
        ],
      });
    assert.equal(url.pathname, "/me/plan/projects");
    return route.fulfill({
      json: [
        {
          title: "学习了么",
          id: "1",
          upcoming: Object.fromEntries(
            Array.from({ length: 7 }, (_, i) => [
              new Date(Date.now() + 28800000 + i * 86400000)
                .toISOString()
                .slice(0, 10),
              {},
            ]),
          ),
          visibility: "private",
          is_project_member: true,
          included: true,
          history: [
            {
              effective_date: "2020-01-01",
              hidden: false,
              schedule: { mode: "daily" },
            },
          ],
          included_dates: [],
          excluded_dates: [],
        },
      ],
    });
  });
  await page.route("**/auth/web/*", async (route) => {
    const request = route.request();
    const name = new URL(request.url()).pathname.split("/").pop();
    assert.equal(request.headers()["x-web-client"], "1");
    assert.equal(request.method(), name === "home" ? "GET" : "POST");
    if (name === "home")
      return route.fulfill(
        logged
          ? {
              json: {
                nickname: "测试用户",
                projects: [{ title: "学习了么", id: "1" }],
              },
            }
          : { status: 401, json: { detail: "Unauthorized" } },
      );
    if (name === "exchange") {
      const { code } = request.postDataJSON();
      assert.match(code, /^[0-9]{6}$/);
      if (code !== "012345")
        return route.fulfill({
          status: 401,
          json: { detail: "验证码错误或已过期" },
        });
      logged = true;
      return route.fulfill({ json: { ok: true } });
    }
    if (name === "start") {
      if (scenario === "unavailable")
        return route.fulfill({
          status: 503,
          json: { detail: "小程序码生成失败" },
        });
      polls = 0;
      ticket = Buffer.alloc(32, ++attempts).toString("base64url");
      return route.fulfill({ json: { qr, key: ticket } });
    }
    if (name === "poll") {
      assert.equal(request.postDataJSON().key, ticket);
      if (scenario === "expired")
        return route.fulfill({ status: 410, json: { detail: "Gone" } });
      if (scenario === "cancelled")
        return route.fulfill({ json: { status: "cancelled" } });
      if (scenario === "waiting")
        return route.fulfill({ json: { status: "waiting" } });
      if (scenario === "malformed")
        return route.fulfill({ json: { status: "unexpected" } });
      logged = ++polls === 2;
      return route.fulfill({
        json: { status: logged ? "confirmed" : "scanned" },
      });
    }
    assert.equal(name, "logout");
    logged = false;
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto(process.env.SMOKE_ORIGIN || "http://127.0.0.1:5173/");
  const meadow = page.locator("footer.mrf-root");
  await meadow.waitFor();
  const meadowCanvas = page.locator(".mrf-scene canvas");
  assert(await meadowCanvas.evaluate((c) => c.width > 0 && c.height > 0));
  await page.waitForTimeout(400);

  // Clients: 电脑端 → Web is the default. The chooser is a sentence whose options
  // are inline pills; the panel under it answers the current choice.
  const sentence = meadow.locator(".mrf-sentence .ms-root");
  await sentence.waitFor();
  const platformPill = sentence.locator(
    '.ms-line .ms-pill[aria-label^="平台："]',
  );
  const clientPill = sentence.locator(
    '.ms-line .ms-pill[aria-label^="客户端："]',
  );
  const loginPill = sentence.locator(
    '.ms-line .ms-pill[aria-label^="登录方式："]',
  );
  const spoken = sentence.locator(".ms-sr").first();
  assert.match(await platformPill.getAttribute("aria-label"), /^平台：电脑端/);
  assert.match(await clientPill.getAttribute("aria-label"), /^客户端：Web/);
  assert.match(
    await loginPill.getAttribute("aria-label"),
    /^登录方式：微信扫码/,
  );
  assert.equal(
    await spoken.textContent(),
    "用 电脑端 的 Web，以 微信扫码 登录。",
  );
  assert.equal(
    await sentence.locator('.ms-sr[role="status"]').textContent(),
    "当前选择：电脑端、Web、微信扫码",
  );
  const card = meadow.locator(".mrf-client-card");
  // Web is the default, so the sign-in card starts fetching a scan code at once.
  await page.getByAltText("本次电脑登录码").waitFor();

  // The sentence sits above the panel.
  const sentenceBox = await sentence.boundingBox();
  const stageBox = await meadow.locator(".mrf-client-stage").boundingBox();
  assert(
    sentenceBox &&
      stageBox &&
      sentenceBox.y + sentenceBox.height <= stageBox.y + 1,
  );

  // Clicking the client pill cycles to Windows, whose download button only hints.
  await clientPill.click();
  await page.waitForFunction(() =>
    document.querySelector('.ms-pill[aria-label^="客户端：Windows"]'),
  );
  assert.equal(
    await spoken.textContent(),
    "用 电脑端 的 Windows，下载桌面版。",
  );
  assert.equal(await sentence.locator(".ms-line .ms-pill").count(), 2);
  await meadow.getByRole("button", { name: "下载", exact: true }).click();
  const hint = page.locator(".pb-hint.is-open");
  await hint.waitFor();
  assert.equal(await hint.textContent(), "安装包正在准备中，敬请期待");

  // 手机端 defaults to 小程序 with its QR code; cycling shows coming-soon panels.
  await platformPill.click();
  await page.waitForFunction(() =>
    document.querySelector('.ms-pill[aria-label^="平台：手机端"]'),
  );
  assert.match(await clientPill.getAttribute("aria-label"), /^客户端：小程序/);
  assert.equal(
    await spoken.textContent(),
    "用 手机端 的 小程序，微信扫码打开。",
  );
  const qrCard = meadow.locator(".mrf-client-qr-card");
  await qrCard.waitFor();
  const qrImg = qrCard.locator("img");
  await qrImg.evaluate((img) =>
    img.complete
      ? null
      : new Promise((resolve) => {
          img.onload = img.onerror = resolve;
        }),
  );
  assert(await qrImg.evaluate((img) => img.complete && img.naturalWidth > 0));
  await clientPill.click();
  await page.waitForFunction(() =>
    document.querySelector('.ms-pill[aria-label^="客户端：安卓"]'),
  );
  await meadow.locator(".mrf-client-ghost").getByText("敬请期待").waitFor();
  assert.equal(await spoken.textContent(), "用 手机端 的 安卓，敬请期待。");

  // Each platform remembers the client picked last.
  await platformPill.click();
  await page.waitForFunction(() =>
    document.querySelector('.ms-pill[aria-label^="客户端：Windows"]'),
  );
  assert.equal(
    await spoken.textContent(),
    "用 电脑端 的 Windows，下载桌面版。",
  );

  // Back to Web on desktop: the sign-in flow returns and defaults to 微信扫码.
  await clientPill.click();
  await page.waitForFunction(() =>
    document.querySelector('.ms-pill[aria-label^="客户端：Web"]'),
  );
  // The card carries no switch of its own; the sentence pill is the only control.
  assert.equal(await card.getByRole("tab").count(), 0);
  assert.equal(await card.locator(".login-tabs").count(), 0);
  await page.getByAltText("本次电脑登录码").waitFor();
  await page.getByText("请用微信扫码", { exact: true }).waitFor();

  // The login pill flips the sentence and the sign-in panel together.
  await loginPill.click();
  await card.locator(".sg").waitFor();
  assert.match(await loginPill.getAttribute("aria-label"), /^登录方式：验证码/);
  assert.equal(
    await spoken.textContent(),
    "用 电脑端 的 Web，以 验证码 登录。",
  );
  assert.equal(
    await card.locator("#login-panel").getAttribute("aria-label"),
    "验证码登录",
  );
  await loginPill.click();
  await page.getByAltText("本次电脑登录码").waitFor();
  assert.match(
    await loginPill.getAttribute("aria-label"),
    /^登录方式：微信扫码/,
  );
  assert.equal(
    await spoken.textContent(),
    "用 电脑端 的 Web，以 微信扫码 登录。",
  );

  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.equal(await page.getByText("先体验桌面版").count(), 0);
    await loginPill.click();
    const loopOtp = card.locator(".sg");
    await loopOtp.waitFor();
    await loopOtp.locator(".sg-input").first().click();
    await page.keyboard.type("012345");
    await page.locator('.sg[data-state="ok"]').waitFor();
    await page.locator(".sheet").getByText("学习了么").waitFor();
    const scene = page.locator("canvas.scene");
    assert(await scene.evaluate((c) => c.width > 0 && c.height > 0));
    await page.getByRole("button", { name: "明日" }).click();
    await page.getByRole("button", { name: "今日", exact: true }).click();
    await page.getByRole("button", { name: /只看待完成/ }).click();
    assert.equal(await page.locator(".sheet li").count(), 1);
    const task = page.locator(".sheet li button").first();
    await task.click();
    assert.equal(await task.getAttribute("aria-pressed"), "true");
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.locator(".signout").click();
    await meadow.waitFor();
    await card.locator(".login-scan").waitFor();
    await page.getByAltText("本次电脑登录码").waitFor();
  }

  // Keyboard: arrows cycle the focused pill.
  await clientPill.focus();
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() =>
    document.querySelector('.ms-pill[aria-label^="客户端：Windows"]'),
  );
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() =>
    document.querySelector('.ms-pill[aria-label^="客户端：Web"]'),
  );
  await page.getByAltText("本次电脑登录码").waitFor();

  await loginPill.click();
  const otp = card.locator(".sg");
  await otp.waitFor();
  assert.equal(await otp.locator(".sg-input").count(), 6);
  await otp.locator(".sg-input").first().click();
  await page.keyboard.type("000000");
  await otp.locator(".sg-err").getByText("验证码错误或已过期").waitFor();
  await otp.locator(".sg-input").first().click();
  await page.keyboard.type("012345");
  await page.locator('.sg[data-state="ok"]').waitFor();
  await page.locator(".sheet").getByText("学习了么").waitFor();
  await page.getByRole("button", { name: "统计", exact: true }).click();
  await page.getByText("本月 2 天").waitFor();
  await page.locator(".signout").click();
  await meadow.waitFor();
  // 微信扫码 stays the default on every mount: waiting codes, cancellations,
  // expiry, unavailability, malformed answers and finally a confirmed login.
  await page.getByAltText("本次电脑登录码").waitFor();
  scenario = "cancelled";
  await page.getByText("已取消登录").waitFor();
  for (const [outcome, message] of [
    ["expired", "小程序码已过期"],
    ["unavailable", "扫码暂不可用，请使用验证码登录"],
    ["malformed", "暂时无法连接扫码服务"],
  ]) {
    scenario = outcome;
    await page.getByRole("button", { name: "重新获取", exact: true }).click();
    await page.getByText(message).waitFor();
    assert(!logged);
  }
  scenario = "confirmed";
  await page.getByRole("button", { name: "重新获取", exact: true }).click();
  await page.getByText("请在手机上确认", { exact: true }).waitFor();
  await page.locator(".sheet").getByText("学习了么").waitFor();
  // Switching to 验证码 cancels the outstanding scan so it can never log in behind the form.
  scenario = "waiting";
  await page.locator(".signout").click();
  await meadow.waitFor();
  await page.getByAltText("本次电脑登录码").waitFor();
  await loginPill.click();
  await page.locator(".sg").waitFor();
  await page.waitForTimeout(2600);
  assert(!logged);
  assert.deepEqual(errors, []);
  console.log(
    "Responsive layout, code, scan, cancellation, failures, retry and logout passed.",
  );
} finally {
  await browser.close();
}
