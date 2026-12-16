import { useEffect, useRef, type CSSProperties } from "react";
import {
  mountMorphSentence,
  type MorphSentenceInstance,
  type MorphSentenceModel,
} from "./MorphSentenceEngine";

export interface MorphSentenceProps {
  model: MorphSentenceModel;
  /** SVG markup keyed by item.icon. */
  icons: Record<string, string>;
  /** Called when a pill is clicked or cycled from the keyboard. */
  onCycle: (group: string, step: number) => void;
  reducedMotion?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * React wrapper around MorphSentenceEngine. The parent owns the state: pills
 * report cycles through `onCycle`, then pass a fresh `model`; the engine
 * animates the difference without remounting.
 */
export function MorphSentence({
  model,
  icons,
  onCycle,
  reducedMotion,
  className,
  style,
}: MorphSentenceProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<MorphSentenceInstance | null>(null);
  const latest = useRef({ model, icons, onCycle, reducedMotion });
  latest.current = { model, icons, onCycle, reducedMotion };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const instance = mountMorphSentence(host, {
      model: latest.current.model,
      icons: latest.current.icons,
      onCycle: (group, step) => latest.current.onCycle(group, step),
      reducedMotion: latest.current.reducedMotion,
    });
    instanceRef.current = instance;
    return () => {
      instance.destroy();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    instanceRef.current?.setModel(model);
  }, [model]);

  useEffect(() => {
    instanceRef.current?.update({ reducedMotion });
  }, [reducedMotion]);

  return (
    <div
      ref={hostRef}
      className={className}
      style={{ width: "100%", ...style }}
    />
  );
}

export default MorphSentence;
