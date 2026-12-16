import { useEffect, useRef, type CSSProperties } from "react";
import {
  mountInlineTextMorph,
  type InlineTextMorphInstance,
  type InlineTextMorphOptions,
} from "./InlineTextMorphEngine";

export interface InlineTextMorphProps extends InlineTextMorphOptions {
  className?: string;
  style?: CSSProperties;
}

/**
 * React entry for InlineTextMorph. DOM work happens after mount; option changes
 * update the running instance so the chosen words are preserved.
 */
export function InlineTextMorph({
  height,
  reducedMotion,
  className,
  style,
}: InlineTextMorphProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<InlineTextMorphInstance | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const instance = mountInlineTextMorph(host, { height, reducedMotion });
    instanceRef.current = instance;
    return () => {
      instance.destroy();
      instanceRef.current = null;
    };
    // Initial mount only; option updates are forwarded below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    instanceRef.current?.update({ height, reducedMotion });
  }, [height, reducedMotion]);

  return (
    <div
      ref={hostRef}
      className={className}
      style={{ width: "100%", ...style }}
    />
  );
}

export default InlineTextMorph;
