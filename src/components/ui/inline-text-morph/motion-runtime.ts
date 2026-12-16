// Instance lifecycle shell shared by every InlineTextMorph instance:
// frame scheduling, resize observation, font readiness and the motion media query.
// No module-level mutable state, so several instances can live on one page.

export type FrameTask = (now: number) => boolean;

export interface RuntimeOptions {
  onResize: () => void;
  onFonts: () => void;
  onMotionChange: (reduced: boolean) => void;
}

export class MotionRuntime {
  private readonly root: HTMLElement;
  private readonly options: RuntimeOptions;
  private readonly tasks = new Set<FrameTask>();
  private raf = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private mediaQuery: MediaQueryList | null = null;
  private onMediaChange: (() => void) | null = null;
  private fontCleanup: (() => void) | null = null;

  constructor(root: HTMLElement, options: RuntimeOptions) {
    this.root = root;
    this.options = options;

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.disposed) this.options.onResize();
      });
      this.resizeObserver.observe(root);
    }

    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function"
    ) {
      const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.mediaQuery = mediaQuery;
      const onChange = () => {
        if (!this.disposed)
          this.options.onMotionChange(!!this.mediaQuery?.matches);
      };
      this.onMediaChange = onChange;
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", onChange);
      } else if (typeof mediaQuery.addListener === "function") {
        mediaQuery.addListener(onChange);
      }
    }

    if (typeof document !== "undefined") {
      // FontFaceSet is typed loosely so the file works across TS DOM lib versions.
      const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
      if (fonts) {
        const onFonts = () => {
          if (!this.disposed) this.options.onFonts();
        };
        if (fonts.ready && typeof fonts.ready.then === "function") {
          fonts.ready.then(onFonts).catch(() => {});
        }
        if (typeof fonts.addEventListener === "function") {
          fonts.addEventListener("loadingdone", onFonts);
          this.fontCleanup = () => {
            fonts.removeEventListener("loadingdone", onFonts);
          };
        }
      }
    }
  }

  get prefersReduced(): boolean {
    return !!this.mediaQuery?.matches;
  }

  /** Register a per-frame task. Return false (or call the returned stop) to retire it. */
  add(task: FrameTask): () => void {
    if (this.disposed) return () => {};
    this.tasks.add(task);
    this.wake();
    return () => {
      this.tasks.delete(task);
    };
  }

  wake(): void {
    if (this.disposed || this.raf || this.tasks.size === 0) return;
    this.raf = requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    if (this.disposed) return;
    for (const task of Array.from(this.tasks)) {
      if (!this.tasks.has(task)) continue;
      let keep = false;
      try {
        keep = task(now);
      } catch {
        keep = false;
      }
      if (!keep) this.tasks.delete(task);
    }
    if (this.tasks.size > 0) this.raf = requestAnimationFrame(this.frame);
  };

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.tasks.clear();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.mediaQuery && this.onMediaChange) {
      if (typeof this.mediaQuery.removeEventListener === "function") {
        this.mediaQuery.removeEventListener("change", this.onMediaChange);
      } else if (typeof this.mediaQuery.removeListener === "function") {
        this.mediaQuery.removeListener(this.onMediaChange);
      }
    }
    this.mediaQuery = null;
    this.onMediaChange = null;
    this.fontCleanup?.();
    this.fontCleanup = null;
  }
}
