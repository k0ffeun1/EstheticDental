import { useState } from "react";
import { asset } from "./asset";
import { ArrowDown, MapPin } from "lucide-react";
import { clinic } from "./clinic";

export function Hero({ onBook }: { onBook: () => void }) {
  const [tone, setTone] = useState<"petrol" | "cream" | "aqua">("petrol");
  return (
    <section className="hero" data-tone={tone} aria-label="Знакомство с клиникой">
      <div className="gallery" aria-hidden="true">
        <img className="visible" data-view="patient" src={asset("/photos/3779708.jpg")} alt="" fetchPriority="high" />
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
            <strong>Искусство современной стоматологии.</strong>
            <br />
            Внимание к деталям, индивидуальное планирование и эстетика результата.
          </p>
          <button className="btn ivory" onClick={onBook}>
            Записаться на приём
          </button>
        </div>
        <div className="cover-foot">
          <a href="#services" className="down">
            <ArrowDown size={20} />
            Направления лечения
          </a>
        </div>
      </div>
      <div className="hero-tone-preview">
        <button type="button" aria-pressed={tone === "petrol"} onClick={() => setTone("petrol")}>1 · Petrol Blue</button>
        <button type="button" aria-pressed={tone === "cream"} onClick={() => setTone("cream")}>2 · Cream</button>
        <button type="button" aria-pressed={tone === "aqua"} onClick={() => setTone("aqua")}>3 · Aqua Splash</button>
      </div>
    </section>
  );
}
