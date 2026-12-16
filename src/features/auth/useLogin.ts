import { useEffect, useRef, useState } from "react";
import {
  AuthHttpError,
  exchangeCode,
  loadHome,
  pollScan,
  startScan,
  type Home,
} from "./api";

type LoginState =
  | { phase: "code"; error?: string; busy?: boolean }
  | { phase: "loading" }
  | { phase: "waiting"; qr: string }
  | { phase: "scanned" };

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
    if (error.status === 401) return "验证码错误、已使用或已过期";
    if (error.status === 429) return "尝试过多，请一分钟后再试";
  }
  return "暂时无法登录，请稍后再试";
}

// Replacing a login attempt cancels both its outstanding fetch and its next poll.
export function useLogin(enter: (user: Home) => void) {
  const [state, setState] = useState<LoginState>({ phase: "code" });
  const attempt = useRef<AbortController | null>(null);
  const verified = useRef<Home | null>(null);

  function begin() {
    attempt.current?.abort();
    verified.current = null;
    attempt.current = new AbortController();
    return attempt.current.signal;
  }

  function showCode(error?: string) {
    attempt.current?.abort();
    setState({ phase: "code", error });
  }

  useEffect(() => {
    const signal = begin();
    loadHome(signal)
      .then((home) => {
        if (!signal.aborted) enter(home);
      })
      .catch((error: unknown) => {
        if (
          signal.aborted ||
          (error instanceof AuthHttpError && error.status === 401)
        )
          return;
        showCode("暂时无法恢复登录，请刷新或重新登录");
      });
    return () => attempt.current?.abort();
  }, [enter]);

  async function verify(code: string) {
    const signal = begin();
    setState({ phase: "code", busy: true });
    let redeemed = false;
    try {
      await exchangeCode(code, signal);
      redeemed = true;
      const home = await loadHome(signal);
      if (signal.aborted) return false;
      verified.current = home;
      return true;
    } catch (error) {
      if (!signal.aborted)
        showCode(
          redeemed ? "验证码已使用，请刷新网页检查登录状态" : codeError(error),
        );
      return false;
    }
  }

  // The OTP component calls this after its success animation.
  function finishVerification() {
    if (verified.current && !attempt.current?.signal.aborted)
      enter(verified.current);
  }

  async function scan() {
    const signal = begin();
    setState({ phase: "loading" });
    let timer: number;
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });

    function fail(error: unknown) {
      if (!signal.aborted) showCode(scanError(error));
    }

    async function poll(key: string) {
      const status = await pollScan(key, signal);
      if (signal.aborted) return;
      if (status === "confirmed") {
        const home = await loadHome(signal);
        if (!signal.aborted) enter(home);
        return;
      }
      if (status === "cancelled") return showCode("已取消登录");
      if (status === "scanned") setState({ phase: "scanned" });
      timer = window.setTimeout(() => poll(key).catch(fail), 2_000);
    }

    try {
      const { qr, key } = await startScan(signal);
      if (signal.aborted) return;
      setState({ phase: "waiting", qr });
      await poll(key);
    } catch (error) {
      fail(error);
    }
  }

  return { state, scan, verify, finishVerification, cancel: () => showCode() };
}
