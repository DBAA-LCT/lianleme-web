import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { CircleCheckBig, Maximize, Minimize } from "lucide-react";
import MeadowRiseFooter, {
  type MeadowClientPlatform,
} from "./components/ui/meadow-rise-footer";
import { AgendaView } from "./features/AgendaView";
import { mountScene } from "./scene";
import "./style.css";
import { logout, type Home } from "./features/auth/api";
import { Login } from "./features/auth/Login";

// Windows 安装包尚未发布：点击只提示敬请期待；发布后把 unavailable 去掉并接上 onRun 即可。
const clients: MeadowClientPlatform[] = [
  {
    id: "mobile",
    label: "手机端",
    clients: [
      {
        id: "miniprogram",
        label: "小程序",
        glyph: "miniprogram",
        qr: "/miniprogram.jpg",
        hint: "微信扫一扫，打开小程序",
        sentence: "微信扫码打开。",
      },
      {
        id: "android",
        label: "安卓",
        glyph: "android",
        soon: "安卓版正在准备中",
      },
      { id: "ios", label: "苹果", glyph: "apple", soon: "苹果版正在准备中" },
      {
        id: "harmony",
        label: "鸿蒙",
        glyph: "harmony",
        soon: "鸿蒙版正在准备中",
      },
    ],
  },
  {
    id: "desktop",
    label: "电脑端",
    clients: [
      {
        id: "windows",
        label: "Windows",
        glyph: "windows",
        download: {
          label: "下载",
          busyLabel: "下载中",
          doneLabel: "已下载",
          unavailable: true,
          unavailableHint: "安装包正在准备中，敬请期待",
        },
        hint: "适用于 Windows 10 / 11",
        sentence: "下载桌面版。",
      },
      {
        id: "web",
        label: "Web",
        glyph: "web",
        note: "你正在使用网页版，无需下载",
        login: true,
      },
    ],
  },
];
function App() {
  const canvas = useRef<HTMLCanvasElement>(null);

  const [sessionExpired, showExpired] = useState(false);
  const [user, enter] = useState<Home | null>(null),
    [error, setError] = useState(""),
    [full, toggle] = useState(false);
  useEffect(() => {
    if (!user || !canvas.current) return;
    return mountScene(canvas.current);
  }, [user]);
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
      await logout();
      setError("");
      enter(null);
    } catch {
      setError("退出失败，请重试");
    }
  }
  return user ? (
    <div className="shell">
      <canvas ref={canvas} className="scene" aria-hidden="true" />{" "}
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
      <AgendaView
        user={user}
        preview={false}
        leave={leave}
        error={error}
        expired={() => {
          showExpired(true);
          setError("");
          enter(null);
        }}
      />
    </div>
  ) : (
    <MeadowRiseFooter
      height="100svh"
      heroHeight="clamp(720px, 84svh, 820px)"
      clients={clients}
      defaultPlatform="desktop"
      defaultClient="web"
      cta={null}
      login={({ mode }) => (
        <>
          {sessionExpired ? (
            <p className="landing-expired" role="status">
              登录已过期，请重新登录
            </p>
          ) : null}
          <div className="landing-login">
            <Login enter={enter} mode={mode} />
          </div>
        </>
      )}
    />
  );
}
createRoot(document.getElementById("root")!).render(<App />);
