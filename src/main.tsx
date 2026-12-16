import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  CircleCheckBig,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
} from "lucide-react";
import { GlassCard } from "./components/liquid-glass/glass-card";
import { AgendaView } from "./features/AgendaView";
import { landscape, scenes } from "./scene";
import "./style.css";
import { Login } from "./features/auth/Login";
import { logout, type Home } from "./features/auth/api";

const demo: Home = {
  nickname: "体验用户",
  projects: [],
};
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

  const [sessionExpired, showExpired] = useState(false);
  const [user, enter] = useState<Home | null>(null),
    [error, setError] = useState(""),
    [full, toggle] = useState(false);
  useEffect(() => {
    const change = () => toggle(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    if (user) showExpired(false);
  }, [user]);
  async function leave() {
    try {
      if (user !== demo) await logout();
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
      {user ? (
        <AgendaView
          user={user}
          preview={user === demo}
          leave={leave}
          error={error}
          expired={() => {
            showExpired(true);
            setError("");
            enter(null);
          }}
        />
      ) : (
        <main>
          <Clock />
          <GlassCard tint={0.55} blur={18} className="panel rounded-[38px]">
            {sessionExpired && <p role="status">登录已过期，请重新登录</p>}
            <Login enter={enter} preview={() => enter(demo)} />
          </GlassCard>
        </main>
      )}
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
