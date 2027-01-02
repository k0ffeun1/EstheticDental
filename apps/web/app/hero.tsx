import { useState } from "react";
import { asset } from "./asset";
import { ChevronsDown } from "lucide-react";

export function Hero({ onBook }: { onBook: () => void }) {
  const [tone, setTone] = useState<"petrol" | "cream" | "aqua" | "interior" | "signature">("petrol");
  return (
    <section className="hero" data-tone={tone} aria-label="Знакомство с клиникой">
      <div className="gallery" aria-hidden="true">
        <img className="visible" data-view="patient" src={asset("/photos/3779708.jpg")} alt="" fetchPriority="high" />
      </div>
      <div className="container cover">
        <div className="intro">
          <a className="location" href="#contacts">
            <span>Саранск · Короленко, 6</span>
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
            <span>Направления лечения</span>
            <ChevronsDown size={24} strokeWidth={1.4} aria-hidden="true" />
          </a>
        </div>
      </div>
      <div className="hero-tone-preview">
        <button type="button" aria-pressed={tone === "petrol"} onClick={() => setTone("petrol")}>1 · Petrol Blue</button>
        <button type="button" aria-pressed={tone === "cream"} onClick={() => setTone("cream")}>2 · Cream</button>
        <button type="button" aria-pressed={tone === "aqua"} onClick={() => setTone("aqua")}>3 · Aqua Splash</button>
        <button type="button" aria-pressed={tone === "interior"} onClick={() => setTone("interior")}>4 · Interior Blue</button>
        <button type="button" aria-pressed={tone === "signature"} onClick={() => setTone("signature")}>5 · Signature Blue</button>
      </div>
    </section>
  );
}
