import { MathUtils, Vector3 } from "three";

export type Row = "upper" | "lower" | null;
export type CameraState = {
  yaw: number;
  pitch: number;
  zoom: number;
  focus: Vector3;
  lowerWeight: number;
  row: Row;
};
const half = Math.PI / 2;
const presets = {
  front: [0, 0],
  right: [half, 0],
  left: [-half, 0],
  inside: [Math.PI, 0],
  top: [0, half],
  upper: [0, -half],
  lower: [0, half],
} as const;
export type Preset = keyof typeof presets;

export function controls(
  canvas: HTMLCanvasElement,
  startPitch: number,
  draw: (state: CameraState) => void,
  pick: (e: PointerEvent) => void,
  signal: AbortSignal,
) {
  const home: CameraState = {
    yaw: 0.24,
    pitch: startPitch,
    zoom: 1,
    focus: new Vector3(),
    lowerWeight: 0,
    row: null,
  };
  let state = { ...home },
    target = { ...home },
    frame = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function stop() {
    cancelAnimationFrame(frame);
    target = { ...state };
  }
  function move(next: CameraState, duration = 320) {
    stop();
    target = next;
    const from = { ...state },
      start = performance.now();
    const turn = next.yaw - from.yaw;
    const arc = Math.atan2(Math.sin(turn), Math.cos(turn));
    function step(now: number) {
      const t =
        reduced.matches || !duration
          ? 1
          : MathUtils.clamp((now - start) / duration, 0, 1);
      const k = t * t * (3 - 2 * t);
      state =
        t === 1
          ? next
          : {
              yaw: from.yaw + arc * k,
              pitch: MathUtils.lerp(from.pitch, next.pitch, k),
              zoom: MathUtils.lerp(from.zoom, next.zoom, k),
              focus: from.focus.clone().lerp(next.focus, k),
              lowerWeight: MathUtils.lerp(
                from.lowerWeight,
                next.lowerWeight,
                k,
              ),
              row: next.row,
            };
      draw(state);
      if (t < 1) frame = requestAnimationFrame(step);
    }
    step(start);
  }
  function zoom(factor: number, duration = 160) {
    const value = MathUtils.clamp(target.zoom * factor, 1, 4);
    move({ ...target, zoom: value }, duration);
  }
  const points = new Map<number, PointerEvent>();
  let startX = 0,
    startY = 0,
    moved = false,
    base = state,
    distance = 1;
  function span() {
    const [a, b] = points.values();
    return Math.max(
      1,
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    );
  }
  function anchor() {
    const [first] = points.values();
    startX = first.clientX;
    startY = first.clientY;
    base = state;
    if (points.size === 2) distance = span();
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || points.size >= 2) return;
      stop();
      canvas.setPointerCapture(e.pointerId);
      points.set(e.pointerId, e);
      moved = points.size > 1;
      anchor();
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!points.has(e.pointerId)) return;
      points.set(e.pointerId, e);
      if (points.size === 2) {
        state = {
          ...base,
          zoom: MathUtils.clamp((base.zoom * span()) / distance, 1, 4),
        };
      } else {
        const dx = e.clientX - startX,
          dy = e.clientY - startY;
        if (Math.hypot(dx, dy) > 5) moved = true;
        if (!moved) return;
        state = {
          ...base,
          yaw: base.yaw + dx * 0.012,
          pitch: MathUtils.clamp(base.pitch + dy * 0.01, -half, half),
        };
      }
      target = state;
      draw(state);
    },
    { signal },
  );
  function end(e: PointerEvent) {
    if (!points.delete(e.pointerId)) return;
    if (points.size) {
      moved = true;
      anchor();
      return;
    }
    if (
      e.type === "pointerup" &&
      !moved &&
      Math.hypot(e.clientX - startX, e.clientY - startY) <= 5
    )
      pick(e);
  }
  canvas.addEventListener("pointerup", end, { signal });
  canvas.addEventListener("pointercancel", end, { signal });
  canvas.addEventListener("lostpointercapture", end, { signal });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey || !e.deltaY || points.size) return;
      const delta =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
      if ((target.zoom <= 1 && delta > 0) || (target.zoom >= 4 && delta < 0))
        return;
      e.preventDefault();
      zoom(Math.exp(-MathUtils.clamp(delta, -200, 200) * 0.002), 110);
    },
    { signal, passive: false },
  );
  signal.addEventListener("abort", stop, { once: true });
  return {
    draw: () => draw(state),
    snapshot: () => target,
    restore: (saved: CameraState) => move(saved, 0),
    reset: () => move({ ...home }),
    zoom,
    rotate: (amount: number) =>
      move({ ...target, yaw: target.yaw + amount }, 190),
    view: (pitch: number) => move({ ...home, yaw: 0, pitch }),
    preset: (key: Preset) => {
      const [yaw, pitch] = presets[key];
      move({
        ...home,
        yaw,
        pitch,
        row: key === "upper" || key === "lower" ? key : null,
      });
    },
    focus: (focus: Vector3, yaw: number, pitch: number, lowerWeight = 0) =>
      move({ ...home, focus, yaw, pitch, lowerWeight, zoom: 2.35 }, 400),
  };
}
