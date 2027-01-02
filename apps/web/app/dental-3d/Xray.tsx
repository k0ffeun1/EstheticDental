import { useState, type RefObject, type PointerEvent } from "react";
import css from "./explorer.module.css";

export type FilmView = "full" | "lens" | "split";
export function Xray({
  view,
  canvas,
}: {
  view: FilmView;
  canvas: RefObject<HTMLCanvasElement | null>;
}) {
  const [point, setPoint] = useState({ x: 50, y: 50 });
  const lens = view === "lens";
  function move(x: number, y: number) {
    const limit = (v: number) => Math.max(3, Math.min(97, v));
    setPoint({ x: limit(x), y: limit(y) });
  }
  function locate(e: PointerEvent<HTMLDivElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    move(
      ((e.clientX - b.left) * 100) / b.width,
      ((e.clientY - b.top) * 100) / b.height,
    );
  }
  const x = point.x + "%",
    y = point.y + "%";
  const clipPath = lens
    ? "circle(var(--radius) at " + x + " " + y + ")"
    : view === "split"
      ? "inset(0 " + (100 - point.x) + "% 0 0)"
      : "none";
  return (
    <div
      className={css.film}
      data-view={view}
      data-x={point.x}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        locate(e);
      }}
      onPointerMove={(e) => {
        if (
          e.currentTarget.hasPointerCapture(e.pointerId) ||
          (lens && e.pointerType === "mouse" && !e.buttons)
        )
          locate(e);
      }}
    >
      <canvas ref={canvas} aria-hidden="true" style={{ clipPath }} />
      {view !== "full" && (
        <div
          className={lens ? css.lens : css.divider}
          style={{ left: x, top: lens ? y : 0 }}
        >
          <button
            type="button"
            aria-label={
              lens
                ? "Переместить лупу стрелками"
                : "Переместить разделитель стрелками"
            }
            onKeyDown={(e) => {
              const dx =
                Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
              const dy =
                Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
              if (dx || dy) {
                e.preventDefault();
                move(point.x + dx * 4, point.y + dy * 4);
              }
              if (e.key === "Home") {
                e.preventDefault();
                move(50, 50);
              }
            }}
          >
            {lens ? "✥" : "↔"}
          </button>
        </div>
      )}
      <span>Имитация рентгеновского вида</span>
    </div>
  );
}
