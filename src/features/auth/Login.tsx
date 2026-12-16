import { ArrowRight, LoaderCircle, MonitorCheck, ScanLine } from "lucide-react";
import { OtpVerification } from "../../components/otp/OtpVerification";
import { type Home } from "./api";
import { useLogin } from "./useLogin";

const scanMessages = {
  loading: "正在获取小程序码",
  waiting: "请用微信扫一扫",
  scanned: "已扫码，请在手机上确认",
};

export function Login({
  enter,
  preview,
}: {
  enter: (user: Home) => void;
  preview: () => void;
}) {
  const { state, scan, cancel, verify, finishVerification } = useLogin(enter);
  const scanning = state.phase !== "code";
  return (
    <>
      <h1>{scanning ? "微信扫码登录" : "你练了么"}</h1>
      <p>{scanning ? "在手机上确认登录这台电脑" : "微信扫一扫，打开小程序"}</p>
      <div className="scan" role="status">
        {state.phase === "code" && (
          <img className="mini" src="/miniprogram.jpg" alt="你练了么小程序码" />
        )}
        {state.phase === "loading" && <LoaderCircle className="spin" />}
        {state.phase === "waiting" && (
          <img src={state.qr} alt="本次电脑登录码" />
        )}
        {state.phase === "scanned" && <MonitorCheck />}
      </div>
      {scanning ? (
        <>
          <div className="message" aria-live="polite">
            {scanMessages[state.phase]}
          </div>
          <button className="sample" onClick={cancel}>
            返回验证码登录
          </button>
        </>
      ) : (
        <>
          <div className="code-form" aria-busy={!!state.busy}>
            <p>小程序「我的」→「个人资料」→「获取验证码」</p>
            <OtpVerification
              options={{ verify, onSuccess: finishVerification }}
            />
            {state.error && <div role="alert">{state.error}</div>}
          </div>
          <button className="sample qr-action" onClick={scan}>
            <ScanLine size={16} />
            微信扫码登录
          </button>
        </>
      )}
      <button className="sample" onClick={preview}>
        先体验桌面版 <ArrowRight size={15} />
      </button>
    </>
  );
}
