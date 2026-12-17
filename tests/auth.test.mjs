import assert from "node:assert/strict";
import test from "node:test";
import {
  AuthHttpError,
  exchangeCode,
  loadHome,
  logout,
  pollScan,
  probeSession,
  startScan,
} from "../src/features/auth/api.ts";

const signal = new AbortController().signal;
const key = Buffer.alloc(32, 1).toString("base64url");

test("only a confirmed 401 opens the login form", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({}, { status: 401 }),
  );
  assert.equal(await probeSession(signal), null);
  for (const status of [429, 503, 200]) {
    fetch.mock.mockImplementation(async () => Response.json({}, { status }));
    await assert.rejects(probeSession(signal));
  }
});

test("a late session response cannot enter an account after cancellation", async (t) => {
  const controller = new AbortController();
  t.mock.method(globalThis, "fetch", async () => {
    controller.abort();
    return Response.json({ nickname: "旧账号", projects: [] });
  });
  await assert.rejects(probeSession(controller.signal), { name: "AbortError" });
});

test("home accepts an empty plan and rejects malformed projects before rendering", async (t) => {
  const home = { nickname: "测试用户", projects: [] };
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json(home),
  );
  assert.deepEqual(await loadHome(signal), home);
  for (const projects of [
    null,
    {},
    [null],
    [{ id: 1, title: "计划" }],
    [{ id: "1" }],
  ]) {
    fetch.mock.mockImplementation(async () =>
      Response.json({ ...home, projects }),
    );
    await assert.rejects(loadHome(signal), /Invalid (home|project) response/);
  }
});

test("HTTP status survives even when an upstream error page is not JSON", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch");
  for (const status of [401, 429, 503]) {
    fetch.mock.mockImplementation(
      async () => new Response("Unavailable", { status }),
    );
    await assert.rejects(
      loadHome(signal),
      (error) => error instanceof AuthHttpError && error.status === status,
    );
  }
});

test("scan rejects invalid tickets, image sources and unknown poll states", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ key: "short", qr: "data:image/png;base64,AA==" }),
  );
  await assert.rejects(startScan(signal), /Invalid scan ticket/);
  fetch.mock.mockImplementation(async () =>
    Response.json({ key, qr: "/invalid.png" }),
  );
  await assert.rejects(startScan(signal), /Invalid scan ticket/);
  fetch.mock.mockImplementation(async () =>
    Response.json({ status: "unknown" }),
  );
  await assert.rejects(pollScan(key, signal), /Invalid scan status/);
});

test("a successful HTTP response alone cannot confirm login or logout", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ ok: false }));
  await assert.rejects(
    exchangeCode("012345", signal),
    /Invalid exchange response/,
  );
  await assert.rejects(logout(), /Invalid logout response/);
});

test("cancelling a scan aborts that poll and leaves a new attempt usable", async (t) => {
  const attempt = new AbortController();
  const fetch = t.mock.method(globalThis, "fetch", async (_, options) => {
    await new Promise((_, reject) => {
      const { signal } = options;
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
    });
  });
  const pending = pollScan(key, attempt.signal);
  attempt.abort();
  await assert.rejects(pending, { name: "AbortError" });
  fetch.mock.mockImplementation(async (_, { signal }) => {
    assert.equal(signal.aborted, false);
    return Response.json({ status: "scanned" });
  });
  assert.equal(await pollScan(key, signal), "scanned");
});

test("short codes retain leading zeroes and stay out of the URL", async (t) => {
  const code = "012345";
  t.mock.method(globalThis, "fetch", async (path, options) => {
    assert.equal(path, "/auth/web/exchange");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), { code });
    assert.equal(options.headers["X-Web-Client"], "1");
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    return Response.json({ ok: true });
  });
  await exchangeCode(code, signal);
});
