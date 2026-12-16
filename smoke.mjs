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
  let scenario = "confirmed";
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
      assert.match(code, /^[0-9]{9}$/);
      if (code !== "001234567")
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
  const code = page.getByAltText("你练了么小程序码");
  await code.waitFor();
  assert(await code.evaluate((img) => img.complete && img.naturalWidth > 0));
  const urls = new Set();
  for (const name of ["山湖日落", "晴海灯塔", "风吹麦浪", "极光松林"]) {
    await page.getByText(name).waitFor();
    urls.add(await page.locator(".scene").getAttribute("src"));
    await page.getByLabel("下一幅风景").click();
  }
  assert.equal(urls.size, 4);
  await page.getByLabel("上一幅风景").click();
  await page.reload();
  await page.getByText("极光松林").waitFor();
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.getByText("先体验桌面版").click();
    await page.getByText("示例数据", { exact: false }).waitFor();
    await page.getByRole("button", { name: "明日" }).click();
    await page.getByRole("button", { name: "今日", exact: true }).click();
    await page.getByRole("button", { name: /只看待完成/ }).click();
    assert.equal(await page.locator(".sheet li").count(), 2);
    await page.getByRole("button", { name: "19:00 定位读书了么" }).click();
    assert(await page.locator(".sheet li button:focus").count());
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.locator(".signout").click();
  }
  await page.getByRole("button", { name: "输入验证码登录" }).click();
  const field = page.getByRole("textbox", { name: "电脑登录验证码" });
  await field.fill("000 000 000");
  await page.getByText("验证码错误、已使用或已过期").waitFor();
  await field.fill("001 234 567");
  await page.locator(".sheet").getByText("学习了么").waitFor();
  await page.getByRole("button", { name: "统计", exact: true }).click();
  await page.getByText("本月 2 天").waitFor();
  await page.locator(".signout").click();
  const scan = page.getByRole("button", { name: "微信扫码登录" });
  scenario = "waiting";
  await scan.click();
  await page.getByAltText("本次电脑登录码").waitFor();
  await page.getByRole("button", { name: "返回验证码登录" }).click();
  await code.waitFor();
  for (const [outcome, message] of [
    ["cancelled", "已取消登录"],
    ["expired", "小程序码已过期"],
    ["unavailable", "扫码暂不可用，请使用验证码登录"],
    ["malformed", "暂时无法连接扫码服务"],
  ]) {
    scenario = outcome;
    await scan.click();
    await page.getByText(message).waitFor();
    await code.waitFor();
    assert(!logged);
  }
  scenario = "confirmed";
  await scan.click();
  await page.getByText("已扫码，请在手机上确认").waitFor();
  await page.locator(".sheet").getByText("学习了么").waitFor();
  await page.locator(".signout").click();
  await code.waitFor();
  assert(!logged);
  assert.deepEqual(errors, []);
  console.log(
    "Responsive layout, preview, code, scan, cancellation, failures, retry and logout passed.",
  );
} finally {
  await browser.close();
}
