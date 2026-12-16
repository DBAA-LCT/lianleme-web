export interface InlineTextMorphOptions {
  /**
   * Scene height. A number is treated as px; CSS lengths such as "100svh" work too.
   * Omit to keep the 1044 × 684 aspect ratio and scale with the container width.
   */
  height?: number | string;
  /** Override the OS prefers-reduced-motion setting for this instance. */
  reducedMotion?: boolean;
}

export interface InlineTextMorphInstance {
  /** Root scene element mounted inside the container. */
  readonly element: HTMLDivElement;
  /** Update options without losing the current selection. */
  update(options?: InlineTextMorphOptions): void;
  /** Stop animation, observers, listeners and remove all DOM owned by the instance. */
  destroy(): void;
}

export function mountInlineTextMorph(
  container: HTMLElement,
  options?: InlineTextMorphOptions,
): InlineTextMorphInstance;
