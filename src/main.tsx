import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  CircleCheckBig,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ScanLine,
  LoaderCircle,
  LogOut,
  MonitorCheck,
  Maximize,
  Minimize,
} from "lucide-react";
import { GlassCard } from "./components/liquid-glass/glass-card";
import { GlassButton } from "./components/liquid-glass/glass-button";
import { landscape, scenes } from "./scene";
import "./style.css";
import { OtpVerification } from "./components/otp/OtpVerification";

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
function CodeForm({ enter }: { enter: (user: Home) => void }) {
  const [error, warn] = useState("");
  const account = useRef<Home | null>(null);
  const [busy, working] = useState(false);
  async function verify(code: string) {
    working(true);
    warn("");
    let redeemed = false;
    try {
      await api("exchange", undefined, { code });
      redeemed = true;
      account.current = await api("home");
      return true;
    } catch (e) {
      const message = String(e);
      warn(
        redeemed
          ? "验证码已使用，请刷新网页检查登录状态"
          : message === "Error: 401"
            ? "验证码错误、已使用或已过期"
            : message === "Error: 429"
              ? "尝试过多，请一分钟后再试"
              : "暂时无法登录，请稍后再试",
      );
      working(false);
      return false;
    }
  }
  return (
    <div className="code-form" aria-busy={busy}>
      <p>小程序「我的」→「个人资料」→「获取验证码」</p>
      <OtpVerification
        options={{
          verify,
          onSuccess: () => {
            if (account.current) enter(account.current);
          },
        }}
      />
      {error && <div role="alert">{error}</div>}
    </div>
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
            : String(e) === "Error: 503"
              ? "扫码暂不可用，请使用验证码登录"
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
  const loginMode = !!image || waiting || scanned;
  return (
    <>
      <h1>{loginMode ? "微信扫码登录" : "你练了么"}</h1>
      <p>{loginMode ? "在手机上确认登录这台电脑" : "微信扫一扫，打开小程序"}</p>
      <div className="scan" role="status">
        {image ? (
          <img src={image} alt="本次电脑登录码" />
        ) : waiting ? (
          <LoaderCircle className="spin" />
        ) : scanned ? (
          <MonitorCheck />
        ) : (
          <img className="mini" src="/miniprogram.jpg" alt="你练了么小程序码" />
        )}
      </div>
      {loginMode ? (
        <>
          <div className="message">{status}</div>
          <button
            className="sample"
            onClick={() => {
              start(0);
              show("");
              set("");
            }}
          >
            返回验证码登录
          </button>
        </>
      ) : (
        <>
          <CodeForm enter={enter} />
          {status && <div role="alert">{status}</div>}
          <button
            className="sample qr-action"
            onClick={() => {
              set("正在获取小程序码");
              start(attempt + 1);
            }}
          >
            <ScanLine size={16} />
            微信扫码登录
          </button>
        </>
      )}
      <button className="sample" onClick={() => enter(demo)}>
        先体验桌面版 <ArrowRight size={15} />
      </button>
    </>
  );
}
function initialScene() {
  try {
    return Math.max(0, scenes.indexOf(localStorage.getItem("landscape") ?? ""));
  } catch {
    return 0;
  }
}
function App() {
  const [scene, select] = useState(initialScene);
  function changeScene(step: number) {
    const next = (scene + step + scenes.length) % scenes.length;
    select(next);
    try {
      localStorage.setItem("landscape", scenes[next]);
    } catch {
      /* Private browsing may disable storage. */
    }
  }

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
      <img alt="" className="scene" src={picture(scene)} />{" "}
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
        <nav aria-label="切换风景">
          <button aria-label="上一幅风景" onClick={() => changeScene(-1)}>
            <ChevronLeft size={18} />
          </button>
          <span aria-live="polite">{scenes[scene]}</span>
          <button aria-label="下一幅风景" onClick={() => changeScene(1)}>
            <ChevronRight size={18} />
          </button>
        </nav>
      </footer>
    </>
  );
}
const cache: string[] = [];
function picture(index: number) {
  return (cache[index] ??= landscape(index));
}
createRoot(document.getElementById("root")!).render(<App />);
