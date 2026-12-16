import { useState, useEffect, useEffectEvent } from "react";
import {
  CheckCircle2,
  Circle,
  CircleMinus,
  RefreshCw,
  LogOut,
  CalendarDays,
  ChartNoAxesColumn,
  Sun,
} from "lucide-react";
import {
  SharedReadsUnavailable,
  loadAgenda,
  loadStatistics,
  type Agenda,
  type Task,
} from "./planApi";
import { AuthHttpError, type Home } from "./auth/api";
import { beijing, example, minutes, slot, timeline } from "./agenda";
import "./agenda.css";

function label(item: Task) {
  return item.start
    ? item.start + "–" + item.end
    : item.deadline
      ? item.deadline + " 截止"
      : "随时可做";
}
const statuses = { pending: "待完成", done: "已完成", skipped: "已跳过" };
function point(minute: number, r: number) {
  const a = (minute * Math.PI) / 720;
  return { left: 50 + r * Math.sin(a) + "%", top: 50 - r * Math.cos(a) + "%" };
}
function Dial({
  items,
  active,
  time,
  select,
}: {
  items: Task[];
  active?: Task;
  time: string;
  select: (item: Task) => void;
}) {
  const groups = new Map<string, Task[]>();
  for (const item of items) {
    const key = slot(item);
    if (key) groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return (
    <section className="dial" aria-label="24 小时表盘">
      <div className="ticks" />
      {Array.from({ length: 8 }, (_, i) => (
        <span className="hour" key={i} style={point(i * 180, 35)}>
          {String(i * 3).padStart(2, "0")}
        </span>
      ))}
      {time && (
        <div
          className="hand"
          style={{ transform: "rotate(" + minutes(time) / 4 + "deg)" }}
        />
      )}
      <div className="face">
        <small>{time ? "北京时间" : "计划时间"}</small>
        <strong>{time || (active && slot(active)) || "全天"}</strong>
        <span>{active ? label(active) : "暂无待办"}</span>
      </div>
      {[...groups].map(([key, group]) => {
        const index = group.findIndex((t) => active === t);
        const target = group[(index + 1) % group.length];
        return (
          <button
            key={key}
            aria-pressed={index >= 0}
            aria-label={key + " 定位" + target.title}
            title={target.title}
            style={point(minutes(key), 45)}
            onClick={() => select(target)}
          >
            {group.length > 1 ? group.length : ""}
          </button>
        );
      })}
    </section>
  );
}
type Props = {
  user: Home;
  preview: boolean;
  leave: () => Promise<void>;
  expired: () => void;
  error: string;
};
export function AgendaView({ user, preview, leave, expired, error }: Props) {
  const [now, setNow] = useState(Date.now);
  const { date, time } = beijing(now);
  const [agenda, setAgenda] = useState<Agenda | null>(() =>
    preview ? example(now) : null,
  );
  const [fallback, setFallback] = useState<Home | null>(null);
  const [failure, fail] = useState("");
  const [busy, setBusy] = useState(!preview);
  const [leaving, setLeaving] = useState(false);
  const [revision, reload] = useState(0);
  const [statistics, showStatistics] = useState(false);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof loadStatistics>>>(
    [],
  );
  const [dayKey, choose] = useState("");
  const [selected, pick] = useState("");
  const [onlyPending, filter] = useState(false);
  const onExpired = useEffectEvent(expired);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000);
    function resume() {
      if (!document.hidden) {
        setNow(Date.now());
        reload((n) => n + 1);
      }
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  useEffect(() => {
    if (leaving) return;
    if (preview) {
      setRows(
        example(Date.now()).days[0].items.map((item, i) => ({
          id: item.id,
          title: item.title,
          completed_days: [42, 36, 24, 15][i],
          month_completed_days: Math.min(
            Number(date.slice(-2)),
            [12, 9, 8, 4][i],
          ),
          skipped_days: i,
        })),
      );
      setAgenda(example(Date.now()));
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    fail("");
    async function sync() {
      if (statistics) {
        const stats = await loadStatistics(signal);
        if (!signal.aborted) setRows(stats);
      } else {
        const data = await loadAgenda(signal, user, date);
        if (!signal.aborted) {
          setFallback(null);
          setAgenda(data);
        }
      }
    }
    sync()
      .catch((e: unknown) => {
        if (signal.aborted) return;
        if (e instanceof SharedReadsUnavailable) {
          setAgenda(null);
          setFallback(e.home);
          return;
        }
        const status = e instanceof AuthHttpError ? e.status : 0;
        if (status === 401) {
          onExpired();
          return;
        }
        fail(
          status === 429
            ? "刷新太频繁，请稍后重试"
            : statistics
              ? "统计同步失败，请重试"
              : "日程同步失败，请重试",
        );
      })
      .finally(() => {
        if (!signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [preview, revision, date, leaving, user, statistics]);
  const days = agenda?.days ?? [];
  const stale = days.length > 0 && days[0].date !== date;
  const day = days.find((d) => d.date === dayKey) ?? days[0];
  const today = day === days[0] && !stale;
  const { ordered, pending, next, done } = timeline(
    day?.items ?? [],
    today ? time : "00:00",
  );
  const visible = today && onlyPending ? pending : ordered;
  const active =
    visible.find((item) => item.id === selected) ??
    next ??
    pending[0] ??
    visible[0];
  function change(key: string) {
    showStatistics(false);
    choose(key);
    pick("");
    filter(false);
  }
  return (
    <main
      className="agenda"
      onKeyDown={(event) => {
        if (event.key === "Escape") pick("");
      }}
    >
      {day && !statistics && (
        <div className="instrument">
          <Dial
            items={visible}
            active={active}
            time={today ? time : ""}
            select={(item) => {
              pick(item.id);
              document.getElementById("task-" + item.id)?.focus();
            }}
          />
          {active && (
            <div className="caption">
              <small>
                {selected === active.id
                  ? "已选中"
                  : active === next
                    ? "下一项"
                    : "当前待办"}{" "}
                · {label(active)}
              </small>
              <b>{active.title}</b>
            </div>
          )}
        </div>
      )}
      <section className={statistics ? "sheet statistics" : "sheet"}>
        <div className="toolbar">
          <span>{agenda?.nickname ?? fallback?.nickname ?? user.nickname}</span>
          {!preview && (
            <button
              disabled={busy || leaving}
              onClick={() => reload((n) => n + 1)}
              aria-label={statistics ? "刷新统计" : "刷新日程"}
            >
              <RefreshCw className={busy ? "spin" : ""} size={17} />
            </button>
          )}
          <button
            className="signout"
            disabled={leaving}
            onClick={async () => {
              setLeaving(true);
              await leave();
              setLeaving(false);
            }}
          >
            <LogOut size={16} />
            {preview ? "返回登录" : "退出登录"}
          </button>
        </div>
        {(failure || error) && <p role="alert">{failure || error}</p>}
        {stale && !statistics && (
          <p role="status">当前显示的是上次同步的日程，请核对日期。</p>
        )}
        {busy && (
          <p role="status">{statistics ? "同步统计中…" : "同步日程中…"}</p>
        )}
        {statistics && (
          <>
            <div className="summary">
              <h1>打卡统计</h1>
              <strong>{rows.length} 项</strong>
            </div>
            <p>按待办统计完成天数，同一天多次打卡只计一天。</p>
            <ul>
              {rows.map((row) => (
                <li key={row.id}>
                  <span>
                    {row.title}
                    <small>
                      累计完成 {row.completed_days} 天 · 跳过 {row.skipped_days}{" "}
                      天
                    </small>
                  </span>
                  <strong>本月 {row.month_completed_days} 天</strong>
                </li>
              ))}
            </ul>
            {!busy && !failure && !rows.length && (
              <p className="empty">还没有打卡记录</p>
            )}
          </>
        )}
        {!day && (failure || fallback) && (
          <>
            <h1>我的计划</h1>
            {fallback && (
              <p role="status">
                当前服务仅支持查看计划名称，七天日程暂未开放。
              </p>
            )}
            <ul>
              {(fallback ?? user).projects.map((item) => (
                <li key={item.id}>{item.title}</li>
              ))}
            </ul>
          </>
        )}
        {day && !statistics && (
          <>
            <div className="summary">
              <h1>
                {today && day.date === date
                  ? "今日清单"
                  : day.date.slice(5).replace("-", " 月 ") + " 日"}
              </h1>
              <strong>
                {today
                  ? done + " / " + ordered.length + " 已完成"
                  : ordered.length + " 项"}
              </strong>
            </div>
            {today && (
              <progress
                aria-label="今日完成进度"
                max={ordered.length || 1}
                value={done}
              />
            )}
            <nav className="week" aria-label="七天日程">
              {days.map((d, i) => (
                <button
                  key={d.date}
                  aria-label={d.date}
                  aria-pressed={day === d}
                  onClick={() => change(d.date)}
                >
                  {i === 0 && d.date === date
                    ? "今天"
                    : "日一二三四五六"[new Date(d.date).getUTCDay()]}
                  <b>{Number(d.date.slice(-2))}</b>
                </button>
              ))}
            </nav>
            <div className="filters">
              <span>
                {day.date} · 北京时间 {time}
              </span>
              {today && (
                <button
                  aria-pressed={onlyPending}
                  onClick={() => {
                    filter(!onlyPending);
                    pick("");
                  }}
                >
                  {onlyPending
                    ? "显示全部 " + ordered.length
                    : "只看待完成 " + pending.length}
                </button>
              )}
            </div>
            <ul>
              {visible.map((item) => {
                const Icon =
                  item.status === "done"
                    ? CheckCircle2
                    : item.status === "skipped"
                      ? CircleMinus
                      : Circle;
                return (
                  <li key={item.id}>
                    <button
                      id={"task-" + item.id}
                      aria-pressed={item === active}
                      onClick={() => pick(item.id === selected ? "" : item.id)}
                    >
                      <Icon size={19} />
                      <span>
                        {item.title}
                        <small>{label(item)}</small>
                      </span>
                      <small>{statuses[item.status]}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!visible.length && (
              <p className="empty">
                {ordered.length ? "没有待完成的事项" : "这一天没有安排"}
              </p>
            )}
            <p>{preview ? "仅供预览" : "在小程序打卡后，回到这里刷新进度"}</p>
          </>
        )}
      </section>
      {day && (!stale || statistics) && (
        <nav className="dock" aria-label="日程导航">
          <button
            aria-pressed={!statistics && today}
            onClick={() => change("")}
          >
            <Sun size={18} />
            今日
          </button>
          <button
            aria-pressed={!statistics && day === days[1]}
            onClick={() => change(days[1].date)}
          >
            <CalendarDays size={18} />
            明日
          </button>
          <button
            aria-pressed={statistics}
            onClick={() => showStatistics(true)}
          >
            <ChartNoAxesColumn size={18} />
            统计
          </button>
        </nav>
      )}
    </main>
  );
}
