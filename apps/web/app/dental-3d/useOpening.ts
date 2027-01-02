import { useEffect, useRef, useState } from "react";

// The range is relative to the exported pose, not a measured bite distance.
export function useOpening() {
  const [value, setValue] = useState(0);
  const [target, setTarget] = useState<number | null>(null);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function set(percent: number) {
    cancelAnimationFrame(frame.current);
    setTarget(null);
    setValue(percent);
  }
  function toggle() {
    const to = target === null ? (value > 0 ? 0 : 100) : 100 - target;
    cancelAnimationFrame(frame.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(to);
      return;
    }
    const start = performance.now();
    const duration = Math.max(150, Math.abs(to - value) * 6);
    setTarget(to);
    function tick(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      if (t === 1) {
        set(to);
        return;
      }
      setValue(value + (to - value) * t * t * (3 - 2 * t));
      frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
  }
  return { value, set, toggle, closing: (target ?? value) > 0 };
}
