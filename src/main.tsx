import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  CircleCheckBig,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Maximize,
  Minimize,
} from "lucide-react";
import { GlassCard } from "./components/liquid-glass/glass-card";
import { GlassButton } from "./components/liquid-glass/glass-button";
import { landscape, scenes } from "./scene";
import "./style.css";
import { Login } from "./features/auth/Login";
import { logout, type Home } from "./features/auth/api";

const demo: Home = {
  nickname: "体验用户",
  projects: ["晨跑了么", "读书了么", "冥想了么", "早睡了么"].map(
    (title, i) => ({ title, id: String(i) }),
  ),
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
            <Login enter={enter} preview={() => enter(demo)} />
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
