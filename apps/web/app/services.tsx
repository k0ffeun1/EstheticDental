import { useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { clinic, services } from "./clinic";
import { DentalExplorer } from "./dental-3d/DentalExplorer";

export function Services({
  onSelect,
  onBook,
}: {
  onSelect: (index: number) => void;
  onBook: (index: number) => void;
}) {
  const [preview, setPreview] = useState(0);
  const [direction, setDirection] = useState<number | null>(null);
  function show(index: number) {
    setPreview(index);
    setDirection(index);
  }
  const [open, setOpen] = useState<number | null>(null);
  const photo = (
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
  );
  return (
    <section className="container block service-section" id="services">
      <div>
        <h2>Направления лечения</h2>
        <div id="services-list">
          {services.map((item, i) => (
            <div className="service" key={item.title}>
              <button
                className="service-link"
                onPointerEnter={() => show(i)}
                onFocus={() => show(i)}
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
                onClick={() => {
                  show(i);
                  setOpen(open === i ? null : i);
                }}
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
      {process.env.NEXT_PUBLIC_JAW_PREVIEW === "on" ||
      (process.env.NODE_ENV === "development" &&
        process.env.NEXT_PUBLIC_JAW_PREVIEW !== "off") ? (
        <DentalExplorer
          direction={direction}
          changeDirection={setDirection}
          onSelect={onSelect}
          onBook={onBook}
        >
          {photo}
        </DentalExplorer>
      ) : (
        photo
      )}
    </section>
  );
}
