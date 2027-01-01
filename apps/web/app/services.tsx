import { useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { clinic, services } from "./clinic";

export function Services({
  onSelect,
  onBook,
}: {
  onSelect: (index: number) => void;
  onBook: (index: number) => void;
}) {
  const [preview, setPreview] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="container block service-section" id="services">
      <div>
        <h2>Направления лечения</h2>
        <div id="services-list">
          {services.map((item, i) => (
            <div className="service" key={item.title}>
              <button
                className="service-link"
                onPointerEnter={() => setPreview(i)}
                onFocus={() => setPreview(i)}
                onClick={() => onSelect(i)}
              >
                <span className="number">0{i + 1}</span>
                {item.title}
                <ArrowUpRight />
              </button>
              <button
                className="service-toggle"
                aria-expanded={open === i}
                aria-controls={"detail-" + i}
                onClick={() => setOpen(open === i ? null : i)}
              >
                <span className="number">0{i + 1}</span>
                {item.title}
                <Plus />
              </button>
              <div
                hidden={open !== i}
                id={"detail-" + i}
                className="inline-detail"
              >
                <p>{item.text}</p>
                <button className="more" onClick={() => onBook(i)}>
                  Выбрать врача и время
                  <ArrowUpRight size={17} />
                </button>
              </div>
            </div>
          ))}
        </div>
        <p className="note">
          Перечень услуг примерный. Уточните наличие и цены{" "}
          <a href={clinic.tel}>по телефону</a>.
        </p>
      </div>
      <div className="study" aria-hidden="true">
        {services.map((item, i) => (
          <img
            key={item.title}
            loading="lazy"
            src={item.photo}
            alt=""
            className={i === preview ? "visible" : ""}
          />
        ))}
      </div>
    </section>
  );
}
