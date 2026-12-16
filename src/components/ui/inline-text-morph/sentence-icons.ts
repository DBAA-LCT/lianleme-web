// Sticker-style glyphs used inside the landing sentence pills.
// Each entry is a complete, self-contained 64×64 SVG with a white outline so the
// icon reads like a sticker sitting on the pill; no ids, so instances never clash.

const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${body}</svg>`;

export const SENTENCE_ICONS: Record<string, string> = {
  // 电脑端
  desktop: wrap(
    `<path d="M27 43v8M37 43v8" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>` +
      `<path d="M20 52h24" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>` +
      `<path d="M27 43v8M37 43v8" fill="none" stroke="#3a76e0" stroke-width="3.6" stroke-linecap="round"/>` +
      `<path d="M20 52h24" fill="none" stroke="#3a76e0" stroke-width="4.2" stroke-linecap="round"/>` +
      `<rect x="6" y="8" width="52" height="37" rx="8" fill="#4f8ff7" stroke="#fff" stroke-width="6"/>` +
      `<rect x="13" y="15" width="38" height="23" rx="4" fill="#d3e8ff"/>` +
      `<path d="M19 22h12M19 29h19" fill="none" stroke="#4f8ff7" stroke-width="3.4" stroke-linecap="round"/>`,
  ),
  // 手机端
  mobile: wrap(
    `<rect x="16" y="5" width="32" height="54" rx="9" fill="#35c26b" stroke="#fff" stroke-width="6"/>` +
      `<path d="M27 11h10" fill="none" stroke="#d9ffe8" stroke-width="2.8" stroke-linecap="round"/>` +
      `<rect x="22" y="16" width="20" height="30" rx="3" fill="#d9ffe8"/>` +
      `<circle cx="32" cy="51" r="2.8" fill="#fff"/>`,
  ),
  // 小程序
  miniprogram: wrap(
    `<circle cx="32" cy="32" r="24" fill="#22c55e" stroke="#fff" stroke-width="6"/>` +
      `<g transform="translate(3.8 3.8) scale(2.35)" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">` +
      `<path d="M15.3 8.4c-.8-1-2-1.5-3.3-1.5-1.6 0-2.8.8-3.1 2-.2 1 .3 1.8 1.4 2.2l2.5 1c1.1.5 1.6 1.2 1.4 2.2-.3 1.2-1.5 2-3.1 2-1.4 0-2.6-.6-3.4-1.6"/>` +
      `</g>`,
  ),
  // 安卓
  android: wrap(
    `<path d="M22 14l-4-7M42 14l4-7" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M22 14l-4-7M42 14l4-7" fill="none" stroke="#3ddc84" stroke-width="3.6" stroke-linecap="round"/>` +
      `<path d="M13 30a19 19 0 0 1 38 0v12a9 9 0 0 1-9 9H22a9 9 0 0 1-9-9Z" fill="#3ddc84" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>` +
      `<circle cx="25" cy="31" r="3.2" fill="#fff"/><circle cx="39" cy="31" r="3.2" fill="#fff"/>`,
  ),
  // 苹果
  apple: wrap(
    `<path d="M33.6 21.8c-3.1 0-5.8-1.9-9.1-1.7-4.7.2-9 3.9-9 10.6 0 7.5 5.2 15.7 9.4 15.7 2.5 0 3.9-1.7 6.7-1.7s4 1.7 6.6 1.7c4.5 0 9.3-8.5 9.3-12.4-4.5-1.8-5.2-8.4-.8-11.1-2.3-3.5-6-3.9-7.6-3.9-2.5 0-4.3 1.8-5.5 1.8Z" fill="#1f2328" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M35.6 15.4c1.9-1.9 2.9-4.6 2.7-7.1-2.5.2-5 1.7-6.4 3.6-1.4 1.7-2.3 4.2-1.9 6.7 2.5.2 4.6-1.3 5.6-3.2Z" fill="#1f2328" stroke="#fff" stroke-width="5.4" stroke-linejoin="round"/>`,
  ),
  // 鸿蒙
  harmony: wrap(
    `<g fill="#2f7bff" stroke="#fff" stroke-width="6" stroke-linejoin="round">` +
      `<path d="M32 5c6 6.5 6 15 0 27-6-12-6-20.5 0-27Z"/>` +
      `<path d="M32 59c6-6.5 6-15 0-27-6 12-6 20.5 0 27Z"/>` +
      `<path d="M5 32c6.5-6 15-6 27 0-12 6-20.5 6-27 0Z"/>` +
      `<path d="M59 32c-6.5-6-15-6-27 0 12 6 20.5 6 27 0Z"/>` +
      `</g>` +
      `<circle cx="32" cy="32" r="5.2" fill="#2f7bff" stroke="#fff" stroke-width="3"/>`,
  ),
  // Windows
  windows: wrap(
    `<g stroke="#fff" stroke-width="4" stroke-linejoin="round">` +
      `<path d="M6 14 29 11v19H6Z" fill="#00a4ef"/>` +
      `<path d="M34 10.5 58 7.5V30H34Z" fill="#00a4ef"/>` +
      `<path d="M6 34h23v19L6 50.5Z" fill="#00a4ef"/>` +
      `<path d="M34 34h24v22.5l-24-3.5Z" fill="#00a4ef"/>` +
      `</g>`,
  ),
  // Web
  web: wrap(
    `<circle cx="32" cy="32" r="23" fill="#3b82f6" stroke="#fff" stroke-width="6"/>` +
      `<ellipse cx="32" cy="32" rx="10.5" ry="22.5" fill="none" stroke="#fff" stroke-width="3.4"/>` +
      `<path d="M10 25.5h44M10 38.5h44" fill="none" stroke="#fff" stroke-width="3.4"/>`,
  ),
  // 微信扫码
  wxscan: wrap(
    `<g stroke="#fff" stroke-width="5.4" stroke-linejoin="round">` +
      `<path d="M24.5 10.5C15.4 10.5 8 16.4 8 24c0 4.2 2.3 7.9 6 10.4L12.4 42l7.6-4.2c1.4.3 2.9.5 4.5.5 1.1 0 2.2-.1 3.2-.3-.7-1.8-1.1-3.7-1.1-5.7 0-7.6 7.5-13.7 16.9-14.4-2.5-4.3-9.6-7.4-19-7.4Z" fill="#22c55e"/>` +
      `<path d="M43 22.4c-8.2 0-14.9 5.1-14.9 11.4s6.7 11.4 14.9 11.4c1.5 0 2.9-.2 4.3-.5L53.4 48l-1.2-4.4c2.6-2.1 4.3-5 4.3-8.2 0-6.3-5.9-13-13.5-13Z" fill="#16a34a"/>` +
      `</g>` +
      `<circle cx="18.5" cy="22.5" r="2.5" fill="#fff"/><circle cx="30.5" cy="22.5" r="2.5" fill="#fff"/>` +
      `<circle cx="38" cy="33.5" r="2.1" fill="#fff"/><circle cx="48" cy="33.5" r="2.1" fill="#fff"/>`,
  ),
  // 验证码（短信气泡）
  code: wrap(
    `<path d="M9 16a8 8 0 0 1 8-8h30a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H31L18 56l2.4-12H17a8 8 0 0 1-8-8V16Z" fill="#8b5cf6" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>` +
      `<circle cx="21.5" cy="26" r="3.4" fill="#fff"/><circle cx="32" cy="26" r="3.4" fill="#fff"/><circle cx="42.5" cy="26" r="3.4" fill="#fff"/>`,
  ),
};
