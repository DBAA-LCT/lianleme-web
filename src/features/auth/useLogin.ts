import { useEffect, useRef, useState } from "react";
import {
  AuthHttpError,
  exchangeCode,
  loadHome,
  pollScan,
  startScan as requestScan,
  type Home,
} from "./api";

export type ScanState =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "waiting"; qr: string }
  | { phase: "scanned"; qr: string }
  | { phase: "error"; message: string };

function scanError(error: unknown) {
  if (error instanceof AuthHttpError) {
    switch (error.status) {
      case 410:
        return "小程序码已过期";
      case 404:
        return "扫码服务尚未上线";
      case 429:
        return "扫码请求过多，请稍后再试";
      case 503:
        return "扫码暂不可用，请使用验证码登录";
    }
  }
  return "暂时无法连接扫码服务";
}

function codeError(error: unknown) {
  if (error instanceof AuthHttpError) {
    if (error.status === 401) return "验证码错误或已过期";
    if (error.status === 429) return "尝试过多，请一分钟后再试";
  }
  return "暂时无法登录，请稍后再试";
}

// Replacing a login attempt cancels both its outstanding fetch and its next poll.
export function useLogin(enter: (user: Home) => void) {
  const [scanState, setScanState] = useState<ScanState>({ phase: "idle" });
  // The login view waits for the session probe before it asks for a QR code.
  const [checked, setChecked] = useState(false);
  const attempt = useRef<AbortController | null>(null);
  const verified = useRef<Home | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    loadHome(controller.signal)
      .then((home) => {
        if (!controller.signal.aborted) enter(home);
      })
      .catch(() => {
        if (!controller.signal.aborted) setChecked(true);
      });
    return () => controller.abort();
  }, [enter]);

  function begin() {
    attempt.current?.abort();
    const controller = new AbortController();
    attempt.current = controller;
    verified.current = null;
    return controller.signal;
  }

  function stopScan() {
    attempt.current?.abort();
    attempt.current = null;
    setScanState({ phase: "idle" });
  }

  async function startScan() {
    const signal = begin();
    setScanState({ phase: "loading" });
    let timer = 0;
    signal.addEventListener("abort", () => window.clearTimeout(timer), {
      once: true,
    });

    function fail(error: unknown) {
      if (!signal.aborted)
        setScanState({ phase: "error", message: scanError(error) });
    }

    async function poll(key: string, qr: string) {
      const status = await pollScan(key, signal);
      if (signal.aborted) return;
      if (status === "confirmed") {
        const home = await loadHome(signal);
        if (!signal.aborted) enter(home);
        return;
      }
      if (status === "cancelled") {
        setScanState({ phase: "error", message: "已取消登录" });
        return;
      }
      if (status === "scanned") setScanState({ phase: "scanned", qr });
      else setScanState({ phase: "waiting", qr });
      timer = window.setTimeout(() => {
        poll(key, qr).catch(fail);
      }, 2_000);
    }

    try {
      const { qr, key } = await requestScan(signal);
      if (signal.aborted) return;
      setScanState({ phase: "waiting", qr });
      await poll(key, qr);
    } catch (error) {
      fail(error);
    }
  }

  async function verify(code: string): Promise<true | string> {
    const signal = begin();
    let redeemed = false;
    try {
      await exchangeCode(code, signal);
      redeemed = true;
      const home = await loadHome(signal);
      if (signal.aborted) return "登录已取消";
      verified.current = home;
      return true;
    } catch (error) {
      if (signal.aborted) return "登录已取消";
      return redeemed
        ? "验证码已使用，请刷新网页检查登录状态"
        : codeError(error);
    }
  }

  // The OTP component calls this once its success seal starts.
  function finishVerification() {
    if (verified.current && !attempt.current?.signal.aborted)
      enter(verified.current);
  }

  return {
    scanState,
    checked,
    startScan,
    stopScan,
    verify,
    finishVerification,
  };
}
