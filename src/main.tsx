import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  CircleCheckBig,
  ScanLine,
  ArrowRight,
  RefreshCw,
  LoaderCircle,
  LogOut,
  MonitorCheck,
  Maximize,
  Minimize,
} from "lucide-react";
import { GlassCard } from "./components/liquid-glass/glass-card";
import { GlassButton } from "./components/liquid-glass/glass-button";
import { landscape } from "./scene";
import "./style.css";

type Home = { nickname: string; projects: { title: string; id: string }[] };
const demo: Home = {
  nickname: "体验用户",
  projects: ["晨跑了么", "读书了么", "冥想了么", "早睡了么"].map(
    (title, i) => ({ title, id: String(i) }),
  ),
};
async function api(path: string, signal?: AbortSignal, body?: object) {
  const result = await fetch("/auth/web/" + path, {
    method: body ? "POST" : "GET",
    signal: AbortSignal.any([
      AbortSignal.timeout(20000),
      ...(signal ? [signal] : []),
    ]),
    headers: { "X-Web-Client": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
  });
  if (!result.ok) throw Error(String(result.status));
  return result.json();
}
function Clock() {
  const [now, set] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => set(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <section className="clock">
      <time>{now.toTimeString().slice(0, 5)}</time>
      <div>
        {now
          .toLocaleDateString("zh-CN", {
            month: "long",
            day: "numeric",
            weekday: "long",
          })
          .replace("星期", "　星期")}
      </div>
    </section>
  );
}
function Login({ enter }: { enter: (user: Home) => void }) {
  const [attempt, start] = useState(0),
    [status, set] = useState(""),
    [image, show] = useState("");
  useEffect(() => {
    const ctl = new AbortController(),
      s = ctl.signal;
    let timer: number;
    async function run() {
      try {
        if (!attempt) {
          enter(await api("home", s));
          return;
        }
        const { qr, key } = await api("start", s, {});
        if (!qr || !key) throw Error();
        show(qr);
        set("请用微信扫一扫");
        async function poll() {
          const r = await api("poll", s, { key });
          if (r.status === "confirmed") {
            enter(await api("home", s));
            return;
          }
          if (r.status === "cancelled") {
            show("");
            set("已取消登录");
            return;
          }
          if (r.status === "scanned") {
            show("");
            set("已扫码，请在手机上确认");
          }
          timer = window.setTimeout(() => poll().catch(fail), 2000);
        }
        await poll();
      } catch (e) {
        fail(e);
      }
    }
    function fail(e: unknown) {
      if (s.aborted || !attempt) return;
      show("");
      set(
        String(e) === "Error: 410"
          ? "小程序码已过期"
          : String(e) === "Error: 404"
            ? "扫码服务尚未上线"
            : "暂时无法连接扫码服务",
      );
    }
    void run();
    return () => {
      ctl.abort();
      clearTimeout(timer);
    };
  }, [attempt, enter]);
  const waiting = status === "正在获取小程序码",
    scanned = status.startsWith("已扫码");
  return (
    <>
      <h1>微信扫码登录</h1>
      <p>同步小程序里的习惯与计划</p>
      <div className="scan" role="status">
        {image ? (
          <img src={image} alt="微信小程序码" />
        ) : waiting ? (
          <LoaderCircle className="spin" />
        ) : scanned ? (
          <MonitorCheck />
        ) : (
          <ScanLine strokeWidth={1.25} />
        )}
      </div>
      {image || waiting || scanned ? (
        <div className="message">{status}</div>
      ) : (
        <>
          {status && <div role="alert">{status}</div>}
          <GlassButton
            material="tinted"
            className="primary"
            icon={attempt ? <RefreshCw size={17} /> : <ArrowRight size={18} />}
            onClick={() => {
              set("正在获取小程序码");
              start(attempt + 1);
            }}
          >
            {attempt ? "重新获取" : "获取小程序码"}
          </GlassButton>
        </>
      )}
      <button className="sample" onClick={() => enter(demo)}>
        先体验桌面版 <ArrowRight size={15} />
      </button>
    </>
  );
}
function App() {
  const [user, enter] = useState<Home | null>(null),
    [error, setError] = useState(""),
    [full, toggle] = useState(false);
  useEffect(() => {
    const change = () => toggle(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  async function leave() {
    try {
      if (user !== demo) await api("logout", undefined, {});
      setError("");
      enter(null);
    } catch {
      setError("退出失败，请重试");
    }
  }
  return (
    <>
      <header>
        <CircleCheckBig size={31} strokeWidth={2.5} />
        你练了么
        {document.fullscreenEnabled && (
          <button
            aria-label={full ? "退出全屏" : "全屏"}
            onClick={() =>
              full
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        )}
      </header>
      <main>
        <Clock />
        <GlassCard tint={0.55} blur={18} className="panel rounded-[38px]">
          {user ? (
            <>
              <h1>我的计划</h1>
              <p>{user === demo ? "示例数据 · 仅供预览" : user.nickname}</p>
              <ul>
                {user.projects.map((item) => (
                  <li key={item.id}>
                    <CircleCheckBig size={18} />
                    {item.title}
                  </li>
                ))}
                {!user.projects.length && <li>还没有计划，请在小程序中添加</li>}
              </ul>
              {error}
              <GlassButton
                className="primary"
                material="tinted"
                icon={<LogOut size={16} />}
                onClick={leave}
              >
                {user === demo ? "返回登录" : "退出登录"}
              </GlassButton>
            </>
          ) : (
            <Login enter={enter} />
          )}
        </GlassCard>
      </main>
      <footer>
        山湖日落 <span>01</span>
      </footer>
    </>
  );
}
const bg = new Image();
bg.alt = "";
bg.className = "scene";
bg.src = landscape();
document.body.prepend(bg);
createRoot(document.getElementById("root")!).render(<App />);
