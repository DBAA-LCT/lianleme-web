import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  let logged = false,
    polls = 0;
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/auth/web/*", async (route) => {
    const name = route.request().url().split("/").pop();
    if (name === "home")
      return route.fulfill(
        logged
          ? {
              json: {
                nickname: "测试用户",
                projects: [{ title: "学习了么", id: "1" }],
              },
            }
          : { status: 401 },
      );
    if (name === "start")
      return route.fulfill({
        json: {
          qr: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
          key: "test",
        },
      });
    if (name === "poll") {
      logged = ++polls === 2;
      return route.fulfill({
        json: { status: logged ? "confirmed" : "scanned" },
      });
    }
    if (name === "logout") logged = false;
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto("http://127.0.0.1:5173/");
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.getByText("先体验桌面版").click();
    await page.getByText("示例数据", { exact: false }).waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.locator(".primary").click();
  }
  await page.locator(".primary").click();
  await page.getByText("已扫码，请在手机上确认").waitFor();
  await page.getByText("学习了么").waitFor();
  await page.locator(".primary").click();
  await page.getByText("微信扫码登录").waitFor();
  assert(!logged);
  assert.deepEqual(errors, []);
  console.log(
    "Responsive layout, preview, scan, confirmation and logout passed.",
  );
} finally {
  await browser.close();
}
