"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  MapPin,
  Menu,
  Phone,
  Plus,
  X,
} from "lucide-react";
import { Brand } from "./art";
import { asset } from "./asset";
import { Hero } from "./hero";
import { Services } from "./services";
import { Booking, type BookingStart } from "./booking";
import { clinic, doctors, questions, services } from "./clinic";

type Modal =
  { type: "service"; index: number } | { type: "booking"; start: BookingStart };
const links = [
  ["О клинике", "about"],
  ["Врачи", "doctors"],
  ["Пациентам", "faq"],
  ["Контакты", "contacts"],
];

export default function Home() {
  const [menu, setMenu] = useState(false);
  const [dropdown, setDropdown] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null);
  const header = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  function collapse() {
    setMenu(false);
    setDropdown(false);
  }
  function showService(index: number) {
    collapse();
    setModal({ type: "service", index });
  }
  function book(start: BookingStart = {}) {
    collapse();
    setModal({ type: "booking", start });
  }

  useEffect(() => {
    function outside(e: Event) {
      if (!header.current?.contains(e.target as Node)) collapse();
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") collapse();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
      document.getElementById("modal-title")?.focus({ preventScroll: true });
    }
  }, [modal]);

  return (
    <div id="home">
      <a className="skip" href="#main">
        К содержанию
      </a>
      <header ref={header}>
        <div className="container bar">
          <div onClick={collapse}>
            <Brand />
          </div>
          <nav
            id="navigation"
            aria-label="Основное меню"
            className={menu ? "open" : ""}
          >
            <div className="nav-services">
              <button
                aria-expanded={dropdown}
                aria-controls="catalog"
                onClick={() => setDropdown(!dropdown)}
              >
                Услуги
                <ChevronDown size={15} />
              </button>
              <div className="catalog" id="catalog" hidden={!dropdown}>
                {services.map((s, i) => (
                  <button key={s.title} onClick={() => showService(i)}>
                    {s.title}
                  </button>
                ))}
                <a href="#services" onClick={collapse}>
                  Все услуги <ArrowDown size={16} />
                </a>
              </div>
            </div>
            {links.map(([name, id]) => (
              <a key={id} href={"#" + id} onClick={collapse}>
                {name}
              </a>
            ))}
            <a className="mobile-phone" href={clinic.tel}>
              <Phone size={18} />
              {clinic.phone}
            </a>
          </nav>
          <div className="actions">
            <a
              className="phone"
              aria-label={"Позвонить " + clinic.phone}
              href={clinic.tel}
            >
              <Phone size={18} />
              <span>{clinic.phone}</span>
            </a>
            <button className="btn small primary" onClick={() => book()}>
              Записаться
              <ArrowUpRight size={18} />
            </button>
            <button
              className="toggle"
              aria-expanded={menu}
              aria-controls="navigation"
              aria-label={menu ? "Закрыть меню" : "Открыть меню"}
              onClick={() => {
                setMenu(!menu);
                setDropdown(false);
              }}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main id="main">
        <Hero onBook={() => book()} />
        <Services
          onSelect={showService}
          onBook={(service) => book({ service })}
        />

        <section id="about" className="tint">
          <div className="container about block">
            <img
              loading="lazy"
              src={asset("/photos/6812479.jpg")}
              alt="Кресло в стоматологическом кабинете"
            />
            <div>
              <p className="kicker">О клинике</p>
              <h2>Первый визит</h2>
              <p>
                Если вам трудно решиться на лечение, начните со знакомства. На
                консультации можно задать вопросы и вместе с врачом определить,
                что делать в первую очередь.
              </p>
              <p>
                Возьмите с собой снимки, если они у вас есть. Расскажите, что
                для вас важно и как проходили предыдущие визиты к стоматологу.
              </p>
              <button className="more" onClick={() => book()}>
                Записаться на консультацию <ArrowUpRight size={19} />
              </button>
            </div>
          </div>
        </section>

        <section id="doctors" className="container block split">
          <div>
            <h2>Врачи</h2>
            <p className="note">Имена и расписание приведены для примера.</p>
          </div>
          <div className="doctors">
            {doctors.map((d, i) => (
              <article key={d.name}>
                <div>
                  <h3>{d.name}</h3>
                  <p>{d.job}</p>
                </div>
                <button className="more" onClick={() => book({ doctor: i })}>
                  Выбрать время
                  <ArrowUpRight size={18} />
                </button>
              </article>
            ))}
          </div>
        </section>
        <section id="faq" className="container block split faq">
          <div>
            <p className="kicker">Пациентам</p>
            <h2>Частые вопросы</h2>
          </div>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus size={22} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="contacts">
          <div className="container block contact">
            <div>
              <h2>Контакты</h2>
              <p className="score">
                Рейтинг клиники 4,8 &nbsp; / &nbsp; 162 отзыва
              </p>
              <a href={clinic.tel}>
                <Phone />
                {clinic.phone}
              </a>
              <a href={clinic.maps} target="_blank" rel="noopener noreferrer">
                <MapPin />
                {clinic.address}
              </a>
            </div>
            <div>
              <a
                className="btn"
                href={clinic.maps}
                target="_blank"
                rel="noopener noreferrer"
              >
                Открыть на карте
                <ArrowUpRight size={20} />
              </a>
              <p>Часы работы уточняйте по телефону</p>
            </div>
          </div>
        </section>
      </main>
      <footer>
        <div className="container">
          <Brand />
          <p>
            Предварительная версия сайта. Фотографии иллюстративные.
            <br />
            Имеются противопоказания. Необходима консультация специалиста.
          </p>
        </div>
      </footer>
      <dialog
        ref={dialog}
        aria-labelledby="modal-title"
        onClose={() => setModal(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="dialog-content">
          <button
            aria-label="Закрыть"
            className="close"
            onClick={() => dialog.current?.close()}
          >
            <X size={21} />
          </button>
          {modal?.type === "service" && (
            <div className="info">
              <p className="kicker">Услуги / 0{modal.index + 1}</p>
              <h2 id="modal-title" tabIndex={-1}>
                {services[modal.index].title}
              </h2>
              <p>{services[modal.index].text}</p>
              <p className="note">
                Наличие услуги и её стоимость уточняйте по телефону{" "}
                <a href={clinic.tel}>{clinic.phone}</a>.
              </p>
              <button
                className="btn primary wide"
                onClick={() => book({ service: modal.index })}
              >
                Выбрать врача и время
                <ArrowUpRight size={20} />
              </button>
            </div>
          )}
          {modal?.type === "booking" && <Booking start={modal.start} />}
        </div>
      </dialog>
    </div>
  );
}
