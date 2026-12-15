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
    if (name === "exchange") {
      if (route.request().postDataJSON().code !== "001234567")
        return route.fulfill({ status: 401 });
      logged = true;
      return route.fulfill({ json: { ok: true } });
    }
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
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.locator(".primary").click();
  }
  await page.getByRole("button", { name: "输入验证码登录" }).click();
  const field = page.getByRole("textbox", { name: "电脑登录验证码" });
  await field.fill("000 000 000");
  await page.getByRole("alert").waitFor();
  await field.fill("001 234 567");
  await page.getByText("学习了么").waitFor();
  await page.locator(".primary").click();
  await page.locator(".qr-action").click();
  await page.getByText("已扫码，请在手机上确认").waitFor();
  await page.getByText("学习了么").waitFor();
  await page.locator(".primary").click();
  await code.waitFor();
  assert(!logged);
  assert.deepEqual(errors, []);
  console.log(
    "Responsive layout, preview, scan, confirmation and logout passed.",
  );
} finally {
  await browser.close();
}
