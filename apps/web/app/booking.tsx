import { useState } from "react";
import { ArrowLeft, ArrowUpRight, Phone, CalendarDays } from "lucide-react";
import { clinic, doctors, services } from "./clinic";

export type BookingStart = { service?: number; doctor?: number };
const times = ["09:30", "11:00", "12:30", "14:00", "15:30", "17:00", "18:30"];

function previewDays() {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", ...options });
  const day = format({ day: "numeric", month: "short" });
  const full = format({ day: "numeric", month: "long", weekday: "long" });
  const week = format({ weekday: "short" });
  return Array.from({ length: 5 }, (_, i) => {
    const date = new Date(Date.now() + (i + 1) * 86400000);
    return {
      day: day.format(date),
      week: week.format(date),
      full: full.format(date),
    };
  });
}

export function Booking({ start }: { start: BookingStart }) {
  const [service, setService] = useState(start.service ?? services.length - 1);
  const [doctor, setDoctor] = useState(
    start.doctor ?? doctors.findIndex((d) => d.services.includes(service)),
  );
  const [dates] = useState(previewDays);
  const [day, setDay] = useState(0);
  const [time, setTime] = useState("");
  const [summary, setSummary] = useState(false);

  function changeService(value: number) {
    setService(value);
    if (!doctors[doctor].services.includes(value))
      setDoctor(doctors.findIndex((d) => d.services.includes(value)));
    setTime("");
  }

  return (
    <>
      <p className="kicker">
        <CalendarDays size={17} /> Демо онлайн-записи
      </p>
      <h2 id="modal-title" tabIndex={-1}>
        {summary ? "Ваш выбор" : "Запись на приём"}
      </h2>
      {summary ? (
        <div aria-live="polite">
          <div className="summary">
            <h3>{services[service].title}</h3>
            <p>
              {doctors[doctor].name} · {doctors[doctor].job}
            </p>
            <strong>
              {dates[day].full}, {time}
            </strong>
          </div>
          <p>
            Это пример. Время не забронировано. Для записи к врачу позвоните в
            клинику.
          </p>
          <a className="btn primary wide" href={clinic.tel}>
            <Phone size={19} />
            {clinic.phone}
          </a>
          <button className="back" onClick={() => setSummary(false)}>
            <ArrowLeft size={17} />
            Изменить выбор
          </button>
        </div>
      ) : (
        <>
          <p className="note">
            Врачи и время приведены для примера. Запись в клинику доступна{" "}
            <a href={clinic.tel}>по телефону</a>.
          </p>
          <label>
            Услуга
            <select
              value={service}
              onChange={(e) => changeService(Number(e.target.value))}
            >
              {services.map((item, i) => (
                <option key={item.title} value={i}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Врач
            <select
              value={doctor}
              onChange={(e) => {
                setDoctor(Number(e.target.value));
                setTime("");
              }}
            >
              {doctors.map(
                (item, i) =>
                  item.services.includes(service) && (
                    <option key={item.name} value={i}>
                      {item.name}
                    </option>
                  ),
              )}
            </select>
          </label>
          <p className="specialty" aria-live="polite">
            {doctors[doctor].job}
          </p>
          <fieldset>
            <legend>Дата</legend>
            <div className="choices dates">
              {dates.map((d, i) => (
                <button
                  key={d.full}
                  aria-pressed={i === day}
                  onClick={() => {
                    setDay(i);
                    setTime("");
                  }}
                >
                  <small>{d.week}</small>
                  {d.day}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Время в Саранске</legend>
            <div className="choices">
              {times
                .filter((_, i) => (i + doctor + day) % 3 !== 0)
                .map((t) => (
                  <button
                    key={t}
                    aria-pressed={t === time}
                    onClick={() => setTime(t)}
                  >
                    {t}
                  </button>
                ))}
            </div>
          </fieldset>
          <button
            disabled={!time}
            className="btn primary wide"
            onClick={() => setSummary(true)}
          >
            Проверить выбор <ArrowUpRight size={20} />
          </button>
        </>
      )}
    </>
  );
}
