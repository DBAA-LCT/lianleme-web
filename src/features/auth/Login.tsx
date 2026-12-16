import { useEffect, useRef } from "react";
import { LoaderCircle, MonitorCheck, RotateCw, ScanLine } from "lucide-react";
import SigilOtpField from "../../components/ui/sigil-otp-field";
import { type Home } from "./api";
import { useLogin } from "./useLogin";

export type LoginMode = "scan" | "code";

const scanMessages = {
  loading: "加载中…",
  waiting: "请用微信扫码",
  scanned: "请在手机上确认",
};

export function Login({
  enter,
  mode,
}: {
  enter: (user: Home) => void;
  /** Chosen by the sentence pill on the landing page. */
  mode: LoginMode;
}) {
  const {
    scanState,
    checked,
    startScan,
    stopScan,
    verify,
    finishVerification,
  } = useLogin(enter);
  const enterTimer = useRef(0);

  // 微信扫码 is the default; switching to 验证码 cancels any outstanding scan.
  useEffect(() => {
    if (mode !== "scan" || !checked) return;
    void startScan();
    return () => stopScan();
    // startScan/stopScan only touch refs and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, checked]);

  useEffect(() => () => window.clearTimeout(enterTimer.current), []);

  // Let the seal animation play for a beat before the app view takes over.
  function sealVerified() {
    window.clearTimeout(enterTimer.current);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    enterTimer.current = window.setTimeout(
      finishVerification,
      reduced ? 150 : 1250,
    );
  }

  const scanErrorPhase = scanState.phase === "error";
  const message =
    scanState.phase === "error"
      ? scanState.message
      : scanState.phase === "waiting" || scanState.phase === "scanned"
        ? scanMessages[scanState.phase]
        : scanMessages.loading;

  return (
    <div className="login">
      <h1 className="login-title">登录你练了么</h1>
      <div
        className="login-panel"
        id="login-panel"
        role="region"
        aria-label={mode === "scan" ? "微信扫码登录" : "验证码登录"}
      >
        {mode === "scan" ? (
          <div className="login-scan">
            <div className="scan">
              {scanState.phase === "waiting" ? (
                <img src={scanState.qr} alt="本次电脑登录码" />
              ) : scanState.phase === "scanned" ? (
                <MonitorCheck aria-hidden="true" />
              ) : scanState.phase === "error" ? (
                <ScanLine aria-hidden="true" />
              ) : (
                <LoaderCircle className="spin" aria-hidden="true" />
              )}
            </div>
            <p
              className="login-status"
              role="status"
              aria-live="polite"
              data-error={scanErrorPhase ? "" : undefined}
            >
              {message}
            </p>
            {scanErrorPhase ? (
              <button
                type="button"
                className="login-retry"
                onClick={() => void startScan()}
              >
                <RotateCw size={14} aria-hidden="true" />
                重新获取
              </button>
            ) : null}
          </div>
        ) : (
          <SigilOtpField
            length={6}
            theme="light"
            className="login-otp"
            ariaLabel="验证码登录"
            title="输入验证码"
            okTitle="登录成功"
            subtitle="小程序「我的」→「个人资料」获取"
            okSubtitle="正在进入…"
            helper={<span>60 秒内有效</span>}
            errorMessage="验证码错误或已过期"
            againLabel="重新输入"
            verify={verify}
            onVerified={sealVerified}
          />
        )}
      </div>
    </div>
  );
}
