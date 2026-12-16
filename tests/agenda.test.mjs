import test from "node:test";
import assert from "node:assert/strict";
import { beijing, example, timeline } from "../src/features/agenda.ts";
import {
  buildWeek,
  loadAgenda,
  loadStatistics,
  SharedReadsUnavailable,
} from "../src/features/planApi.ts";
const now = Date.parse("2026-12-31T15:59:59Z");
test("Beijing midnight rolls over and next task respects ranges, deadlines and skipped tasks", () => {
  assert.equal(beijing(now + 1000).date, "2027-01-01");
  const items = example(now).days[0].items;
  assert.equal(timeline(items, "19:20").next.id, "1");
  assert.equal(timeline(items, "19:45").next.id, "2");
  assert.equal(timeline(items, "23:01").next, undefined);
  assert.equal(timeline(items, "00:00").done, 1);
  assert.equal(timeline(items, "00:00").pending.length, 2);
});
const home = { nickname: "测试", projects: [] };
const today = "2026-12-31";
const plan = {
  id: "1",
  title: "读书",
  upcoming: {
    [today]: { deadline: "18:00" },
    "2027-01-01": null,
    "2027-01-02": {},
    "2027-01-03": null,
    "2027-01-04": { start_time: "10:00", end_time: "11:00" },
    "2027-01-05": {},
    "2027-01-06": null,
  },
};
test("shared mobile reads use confirmed dates and repeated checkins", async (t) => {
  const data = plan;
  const log = { project_id: "1", date: today, skipped: false };
  const urls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.headers["X-Web-Client"], "1");
    assert.equal(init.method, "GET");
    init.signal.throwIfAborted();
    urls.push(url);
    return Response.json(
      url === "/me/plan/projects" ? [data] : [log, { ...log, skipped: true }],
    );
  });
  const { days } = await loadAgenda(new AbortController().signal, home, today);
  assert.deepEqual(urls, ["/me/plan/projects", "/me/checkins?month=2026-12"]);
  assert.deepEqual(
    days.map((d) => d.items.length),
    [1, 0, 1, 0, 1, 1, 0],
  );
  assert.equal(days[0].items[0].deadline, "18:00");
  assert.equal(days[0].items[0].status, "done");
  assert.equal(days[2].items[0].status, "pending");
  await assert.rejects(loadAgenda(AbortSignal.abort(), home, today), {
    name: "AbortError",
  });
});
test("server overrides are authoritative even when a local schedule differs", () => {
  const days = buildWeek(
    [{ ...plan, schedule: { mode: "daily" } }],
    [{ project_id: "1", date: today, skipped: true }],
    today,
  );
  assert.equal(days[0].items[0].status, "skipped");
  assert.deepEqual(days[1].items, []);
  assert.equal(days[2].items[0].start, null);
  assert.equal(days[4].items[0].start, "10:00");
  assert.throws(() => buildWeek([{ ...plan, upcoming: {} }], [], today));
});
test("statistics use the shared endpoint and reject invalid counts", async (t) => {
  const row = {
    id: "1",
    title: "读书",
    completed_days: 10,
    month_completed_days: 3,
    skipped_days: 2,
  };
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url, "/me/statistics/projects");
    return Response.json([row]);
  });
  const signal = new AbortController().signal;
  assert.deepEqual(await loadStatistics(signal), [row]);
  row.completed_days = -1;
  await assert.rejects(loadStatistics(signal), /Invalid/);
});
test("rejects duplicate, malformed and ambiguous records", () => {
  assert.throws(() => buildWeek([plan, plan], [], today));
  for (const value of [
    { deadline: "12:00", start_time: "10:00", end_time: "11:00" },
    { deadline: "25:00" },
    { start_time: "08:00" },
  ]) {
    assert.throws(() =>
      buildWeek(
        [{ ...plan, upcoming: { ...plan.upcoming, [today]: value } }],
        [],
        today,
      ),
    );
  }
  assert.throws(() =>
    buildWeek(
      [plan],
      [{ project_id: "1", date: today, skipped: "false" }],
      today,
    ),
  );
});
test("legacy API keeps a valid login, expired session exits, retry succeeds", async (t) => {
  let expired = false,
    upgraded = false;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url === "/auth/web/home" && !expired) return Response.json(home);
    if (upgraded) return Response.json([]);
    return new Response(null, { status: 401 });
  });
  const read = () => loadAgenda(new AbortController().signal, home, today);
  await assert.rejects(read(), SharedReadsUnavailable);
  expired = true;
  await assert.rejects(read(), { status: 401 });
  upgraded = true;
  assert.equal((await read()).days.length, 7);
});
