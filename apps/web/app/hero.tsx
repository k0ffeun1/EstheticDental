import { asset } from "./asset";
import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  MapPin,
} from "lucide-react";
import { clinic } from "./clinic";

const slides = [
  {
    view: "patient",
    image: asset("/photos/3779708.jpg"),
    description: "Осмотр на приёме",
  },
  {
    view: "doctor",
    image: asset("/photos/3779702.jpg"),
    description: "Врач за работой",
  },
  {
    view: "room",
    image: asset("/photos/6812453.jpg"),
    description: "Стоматологический кабинет",
  },
];

export function Hero({ onBook }: { onBook: () => void }) {
  const [active, setActive] = useState(0);
  const start = useRef({ x: 0, y: 0 });
  const move = (step: number) =>
    setActive((current) => (current + step + slides.length) % slides.length);

  return (
    <section
      className="hero"
      aria-label="Знакомство с клиникой"
      onTouchStart={(e) => {
        const t = e.touches[0];
        start.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const t = e.changedTouches[0],
          dx = t.clientX - start.current.x;
        if (
          Math.abs(dx) > 60 &&
          Math.abs(dx) > Math.abs(t.clientY - start.current.y) * 1.5
        )
          move(dx < 0 ? 1 : -1);
      }}
    >
      <div className="gallery" aria-hidden="true">
        {slides.map(({ image, view }, i) => (
          <img
            key={image}
            className={active === i ? "visible" : ""}
            data-view={view}
            src={image}
            alt=""
            fetchPriority={i === 0 ? "high" : "low"}
          />
        ))}
      </div>
      <div className="container cover">
        <div className="intro">
          <a className="location" href="#contacts">
            <MapPin size={17} />
            {clinic.address}
          </a>
          <h1>
            Эстетическая
            <br />
            стоматология
          </h1>
          <p>
            <strong className="hero-tagline">Искусство современной стоматологии.</strong>
            <span className="hero-description">Внимание к деталям, индивидуальное планирование и эстетика результата.</span>
          </p>
          <button className="btn ivory" onClick={onBook}>
            Записаться на приём
            <ArrowUpRight size={21} />
          </button>
        </div>
        <div className="cover-foot">
          <a href="#services" className="down">
            <ArrowDown size={20} />
            Направления лечения
          </a>
          <div className="controls" role="group" aria-label="Фотографии">
            <button aria-label="Предыдущая фотография" onClick={() => move(-1)}>
              <ArrowLeft />
            </button>
            <span aria-live="polite" aria-atomic="true">
              0{active + 1}
              <i style={{ "--step": active } as React.CSSProperties} />
              <span>0{slides.length}</span>
              <span className="sr-only">{slides[active].description}</span>
            </span>
            <button aria-label="Следующая фотография" onClick={() => move(1)}>
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
