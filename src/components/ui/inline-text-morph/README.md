# InlineTextMorph

内联词组变形组件：三行英文句子中各有一个浅灰胶囊按钮，点击后按钮文字按字形（grapheme）做 FLIP 连续变形，内嵌 SVG 贴纸做旋转/缩放换场，按钮宽度以弹簧动画跟随文字实测宽度。全部图形内嵌在组件代码中，不请求图片、字体或接口。

## 文件

- `InlineTextMorph.tsx` — React 入口（`useRef` + `useEffect`，挂载后创建实例，选项变化时转发 `update`，卸载时 `destroy`）。
- `InlineTextMorphEngine.js` — 框架无关的交互核心与默认实例入口 `mountInlineTextMorph(container, options)`；内含完整 CSS、图标 SVG 数据、字形配对、FLIP、弹簧、无障碍播报。
- `motion-runtime.ts` — 实例生命周期：RAF 调度、`ResizeObserver`、`document.fonts` 就绪/加载完成回调、`prefers-reduced-motion` 媒体查询，统一 `dispose()`。
- `InlineTextMorphEngine.d.ts` — 公开类型声明。
- `InlineTextMorph.demo.tsx` — 使用示例，独立预览页见仓库根目录的 `inline-text-morph.html`。

## 安装与运行

项目已包含 `react`、`react-dom`（如单独复制到新项目，运行 `npm install react react-dom`）。本组件无其他依赖。

```tsx
import { InlineTextMorph } from "@/components/ui/inline-text-morph/InlineTextMorph";

export default function App() {
  return <InlineTextMorph />;
}
```

在本仓库预览：`npm run dev` 后打开 `http://127.0.0.1:5173/inline-text-morph.html`（构建产物为 `dist/inline-text-morph.html`）。

### 选项

```tsx
<InlineTextMorph height="100svh" reducedMotion={false} className="..." style={{ ... }} />
```

- `height`：场景高度，数字按 px 处理，也可传 CSS 长度（如 `"100svh"`）。省略时保持 1044 × 684 的宽高比，随容器宽度等比缩放。
- `reducedMotion`：覆盖系统的“减少动态效果”偏好。为 `true` 时文字、按钮宽度和图标直接到终值，仍保留点击、键盘与播报；显式 `false` 会覆盖系统开启的减少动态。
- 实例是隔离的：样式作用域为自身唯一 `#itm-n`，不写 `body`、不注入全局样式、不共享状态；同页可挂载多个实例，卸载后移除全部 DOM、动画、观察器和监听器。

## 交互与无障碍

- 第一行胶囊循环 `languages → themes → systems`（默认 `languages`，静态角 `7° / -9° / 8°`）。
- 第二行胶囊循环 `components → colors → type → spacing → icons → effects → states → motion`（默认 `motion`，静态角 `-8° / -8° / 8° / -13° / -8° / 8° / -9° / -8°`，`colors` 额外右移 `8px`）。
- 第三行胶囊循环 `ChatGPT → Claude → Cursor → Grok`（默认 `ChatGPT`，静态角 `9° / 10° / -9° / -10°`）。
- 鼠标点击、Enter/Space 前进一项并循环；聚焦时 `←` / `→` 前后切换，`Home` / `End` 选首末。三组互不影响，快速连续切换会从当前显示状态继续过渡。
- 胶囊是真正的 `<button>`，`aria-label` 说明当前词与下一项；图标与拆分字母 `aria-hidden`，另有视觉隐藏的完整句子与 `aria-live="polite"` 状态区（操作后播报当前三项）。

## 其他框架入口

引擎本身与框架无关，导出 `mountInlineTextMorph(container, options)`，返回 `{ element, update(options), destroy() }`。其他框架只需在挂载生命周期调用、卸载生命周期销毁（下面代码需宿主项目已安装对应框架）：

```js
// Vanilla
import { mountInlineTextMorph } from "./InlineTextMorphEngine.js";
const instance = mountInlineTextMorph(document.querySelector("#app"), {
  height: "100svh",
});
// 更新：instance.update({ reducedMotion: true }); 卸载：instance.destroy();
```

```vue
<!-- Vue 3 -->
<script setup>
import { onMounted, onBeforeUnmount, ref } from "vue";
import { mountInlineTextMorph } from "./InlineTextMorphEngine.js";
const host = ref(null);
let instance;
onMounted(() => {
  instance = mountInlineTextMorph(host.value);
});
onBeforeUnmount(() => instance?.destroy());
</script>
<template><div ref="host" /></template>
```

```svelte
<!-- Svelte -->
<script>
  import { onMount } from "svelte";
  import { mountInlineTextMorph } from "./InlineTextMorphEngine.js";
  let host;
  onMount(() => {
    const instance = mountInlineTextMorph(host);
    return () => instance.destroy();
  });
</script>
<div bind:this={host} />
```

```jsx
// Preact
import { useEffect, useRef } from "preact/hooks";
import { mountInlineTextMorph } from "./InlineTextMorphEngine.js";
export function Morph() {
  const host = useRef(null);
  useEffect(() => {
    const instance = mountInlineTextMorph(host.current);
    return () => instance.destroy();
  }, []);
  return <div ref={host} style="width:100%" />;
}
```

```jsx
// Solid
import { onMount, onCleanup } from "solid-js";
import { mountInlineTextMorph } from "./InlineTextMorphEngine.js";
export function Morph() {
  let host;
  onMount(() => {
    const instance = mountInlineTextMorph(host);
    onCleanup(() => instance.destroy());
  });
  return <div ref={host} style="width:100%" />;
}
```
