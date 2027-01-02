"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
} from "lucide-react";
import type { CameraState, Preset } from "./camera";
import { teeth, byId } from "./teeth";

import css from "./explorer.module.css";
import type { Layer } from "./Jaw";
import { Editor } from "./Editor";
import { readSettings, type Settings } from "./settings";
import { services } from "../clinic";
import { examples, type Direction } from "./presets";
import { useOpening } from "./useOpening";
import { initialSection, parts, type Part } from "./anatomy";
import { Xray, type FilmView } from "./Xray";
import { Caries } from "./Caries";

const layers = [
  ["gum", "Дёсны"],
  ["bone", "Кость"],
  ["roots", "Корни"],
] as const;

export function DentalExplorer({
  children,
  direction,
  changeDirection,
  onSelect,
  onBook,
}: {
  children: ReactNode;
  direction: number | null;
  changeDirection: (index: number | null) => void;
  onSelect: (index: number) => void;
  onBook: (index: number) => void;
}) {
  const [mode, setMode] = useState<"photo" | "loading" | "ready" | "error">(
    "photo",
  );
  const [tooth, setTooth] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const chosen = tooth ? byId.get(tooth) : null;
  const [layer, setLayer] = useState<Layer>("gum");
  const [film, setFilm] = useState<FilmView | null>(null);
  const filmCanvas = useRef<HTMLCanvasElement>(null);
  const opening = useOpening();
  const [editing, setEditing] = useState(false);
  const [variant, setVariant] = useState<{
    key: Direction;
    index: number;
  } | null>(null);
  const service =
    direction !== null && !editing && !chosen ? services[direction] : null;
  const key = service?.key ?? null;
  const example = key ? examples[key] : null;
  const option =
    variant?.key === key ? variant.index : key === "whitening" ? 1 : 0;
  function clearDirection() {
    changeDirection(null);
    setVariant(null);
  }
  const [settings, setSettings] = useState<Settings>({});
  useEffect(() => {
    try {
      setSettings(readSettings());
    } catch {
      /* Storage can be disabled. */
    }
  }, []);
  const [isolated, setIsolated] = useState<number | null>(null);
  const [cut, setCut] = useState(false);
  const [caries, setCaries] = useState(false);
  const [cariesStage, setCariesStage] = useState(0);
  const [cariesSurface, setCariesSurface] = useState(false);
  const [playing, setPlaying] = useState(false);
  function toggleCaries() {
    setCaries(!caries);
    setCariesStage(0);
    setCariesSurface(false);
    setPlaying(false);
    setMode("loading");
  }
  const [section, setSection] = useState(initialSection);
  function inspect(part: Part) {
    setSection((prev) => ({ ...prev, selected: part }));
  }
  function toggleCut() {
    setCaries(false);
    setPlaying(false);
    setCut(!cut);
    setSection(initialSection);
    setMode("loading");
  }
  const restore = useRef<number | null>(null);
  const saved = useRef<{ camera: CameraState; id: number } | null>(null);
  const crown = isolated && isolated > 30 ? Math.PI / 2 : -Math.PI / 2;
  function openModel(single: boolean) {
    if (enabled && single === !!isolated) return;
    setCut(false);
    setCaries(false);
    setPlaying(false);
    opening.set(opening.value);
    setHovered(null);
    restore.current = single ? (tooth ?? 16) : tooth;
    if (single && scene.current && !isolated)
      saved.current = {
        camera: scene.current.snapshot(),
        id: restore.current!,
      };
    setTooth(restore.current);
    setIsolated(single ? restore.current : null);
    setMode("loading");
  }
  const [message, setMessage] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const callout = useRef<HTMLSpanElement>(null);
  function hideLabel() {
    if (callout.current) callout.current.hidden = true;
  }
  const trigger = useRef<HTMLButtonElement>(null);
  const scene = useRef<ReturnType<typeof import("./Scene").mount> | null>(null);
  const enabled = mode === "loading" || mode === "ready";
  useEffect(() => {
    if (mode === "ready" && caries)
      scene.current?.caries(cariesStage, cariesSurface ? "surface" : "section");
  }, [mode, caries, cariesStage, cariesSurface]);
  useEffect(() => {
    if (mode !== "ready" || !caries || !playing) return;
    const timer = window.setTimeout(() => {
      if (cariesStage >= 3) setPlaying(false);
      setCariesStage(Math.min(4, cariesStage + 1));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [mode, caries, cariesStage, playing]);
  useEffect(() => {
    if (mode === "ready" && cut) scene.current?.section(section);
  }, [mode, cut, section]);
  useEffect(() => {
    if (mode === "ready" && !isolated) scene.current?.setOpening(opening.value);
  }, [mode, isolated, opening.value]);
  function showLower() {
    if (scene.current?.snapshot().row === "upper")
      scene.current.preset("front");
  }
  useEffect(() => {
    if (mode === "ready" && !isolated)
      scene.current?.configure(
        settings,
        film === "full" ? "bone" : layer,
        filmCanvas.current,
      );
  }, [layer, mode, isolated, settings, film]);
  useEffect(() => {
    if (mode !== "ready" || isolated) return;
    scene.current?.example(key, option);
  }, [mode, isolated, key, option]);
  useEffect(() => {
    setVariant(null);
    if (key) setLayer("gum");
  }, [key]);
  function select(id: number | null, align = true) {
    clearDirection();
    setTooth(id);
    scene.current?.select(id, align);
  }
  function exit() {
    setCaries(false);
    setPlaying(false);
    setFilm(null);
    setCut(false);
    opening.set(0);
    clearDirection();
    setEditing(false);
    setMode("photo");
    setLayer("gum");
    setIsolated(null);
    restore.current = null;
    saved.current = null;
    setTooth(null);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const request = new AbortController();
    let stage = "Не удалось загрузить модуль 3D. Обновите страницу.";
    function fail(error?: unknown) {
      if (current) {
        console.warn(stage, error);
        setMessage(stage);
        setMode("error");
      }
    }
    import("./Scene")
      .then(async ({ mount, loadJaw }) => {
        if (!current) return;
        stage = "Не удалось загрузить файлы модели.";
        const jaw = await loadJaw(request.signal, isolated, cut, caries);
        if (!current || !canvas.current) return;
        stage = "Браузер не смог отобразить модель.";
        scene.current = mount(
          canvas.current,
          (id) => select(id),
          fail,
          jaw,
          setHovered,
          inspect,
        );
        if (!isolated && restore.current) {
          const previous = saved.current;
          if (previous?.id === restore.current) {
            scene.current.select(restore.current, false);
            scene.current.restore(previous.camera);
          } else scene.current.select(restore.current);
          saved.current = null;
        }
        setMode("ready");
      })
      .catch(fail);
    return () => {
      current = false;
      request.abort();
      scene.current?.dispose();
      scene.current = null;
    };
  }, [enabled, isolated, cut, caries]);
  return (
    <div
      className={css.explorer}
      onKeyDown={(e) => {
        if (enabled && e.key === "Escape") {
          e.stopPropagation();
          if (caries) toggleCaries();
          else if (cut) toggleCut();
          else if (isolated) openModel(false);
          else if (film) setFilm(null);
          else if (editing) setEditing(false);
          else exit();
        }
      }}
    >
      {children}
      <div className={css.tabs} role="group" aria-label="Вид иллюстрации">
        <button aria-pressed={!enabled} onClick={exit}>
          Фото
        </button>
        <button
          ref={trigger}
          aria-pressed={enabled && !isolated}
          onClick={() => openModel(false)}
        >
          3D
        </button>
        <button
          aria-pressed={enabled && !!isolated}
          onClick={() => (cut ? toggleCut() : openModel(true))}
        >
          Зуб {isolated ?? tooth ?? 16}
        </button>
      </div>
      {mode === "error" && (
        <div role="alert" className={css.status}>
          {message}{" "}
          <button
            onClick={() => {
              trigger.current?.focus();
              setMode("loading");
            }}
          >
            Повторить
          </button>
        </div>
      )}
      {mode === "loading" && (
        <div role="status" className={css.status}>
          Загружаем модель…
        </div>
      )}
      {enabled && (
        <div
          key={
            cut
              ? (caries ? "caries-" : "section-") + isolated
              : (isolated ?? "jaw")
          }
          className={css.panel}
          style={{ visibility: mode === "ready" ? "visible" : "hidden" }}
        >
          {isolated === 16 || isolated === 26 ? (
            <button
              className={css.tune}
              aria-pressed={cut && !caries}
              onClick={caries ? toggleCaries : toggleCut}
            >
              {caries ? "К анатомии" : cut ? "Целиком" : "Разрез"}
            </button>
          ) : isolated ? (
            <span className={css.tag}>Прототип</span>
          ) : (
            <button
              className={css.tune}
              aria-pressed={editing}
              onClick={() => {
                clearDirection();
                if (!editing && !tooth) setLayer("gum");
                setEditing(!editing);
              }}
            >
              {editing ? "Готово" : "Настроить"}
            </button>
          )}
          <canvas
            ref={canvas}
            onPointerMove={
              cut && !caries
                ? (e) => {
                    const label = callout.current;
                    if (!label || e.pointerType !== "mouse") return;
                    const name = scene.current?.sectionLabel(e.nativeEvent);
                    e.currentTarget.style.cursor = name ? "pointer" : "";
                    if (!name) return hideLabel();
                    const { offsetX: x, offsetY: y } = e.nativeEvent;
                    label.hidden = false;
                    label.textContent = name;
                    label.dataset.side =
                      x > e.currentTarget.clientWidth / 2 ? "left" : "right";
                    label.style.left = x + "px";
                    label.style.top = y + e.currentTarget.offsetTop + "px";
                  }
                : undefined
            }
            onPointerLeave={hideLabel}
            onPointerDown={hideLabel}
            onWheel={hideLabel}
            aria-label={
              isolated
                ? "Зуб " +
                  isolated +
                  ". Вращайте перетаскиванием или выберите ракурс."
                : "Модель челюсти. Вращайте перетаскиванием или используйте кнопки ниже."
            }
          />
          {cut && (
            <span role="tooltip" ref={callout} className={css.callout} hidden />
          )}
          {film && !isolated && <Xray view={film} canvas={filmCanvas} />}
          {hovered && !isolated && (
            <span className={css.preview} aria-hidden="true">
              FDI {hovered} · {byId.get(hovered)?.label}
            </span>
          )}
          <div className={css.tools}>
            <button
              aria-label="Отдалить"
              onClick={() => scene.current?.zoom(0.8)}
            >
              <Minus size={17} />
            </button>
            <button
              aria-label="Повернуть влево"
              onClick={() => scene.current?.rotate(-0.4)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={() => {
                setTooth(isolated);
                if (cut) setSection(initialSection);
                if (caries) {
                  setPlaying(false);
                  setCariesStage(0);
                  setCariesSurface(false);
                }
                clearDirection();
                if (!isolated) {
                  setFilm(null);
                  opening.set(0);
                  setLayer("gum");
                }
                scene.current?.reset();
              }}
            >
              <RotateCcw size={15} />
              Сброс
            </button>
            <button
              aria-label="Повернуть вправо"
              onClick={() => scene.current?.rotate(0.4)}
            >
              <ChevronRight size={18} />
            </button>
            <button
              aria-label="Приблизить"
              onClick={() => scene.current?.zoom(1.25)}
            >
              <Plus size={17} />
            </button>
          </div>
          {isolated ? (
            <div className={css.info}>
              <select
                aria-label="Отдельный зуб по номеру FDI"
                value={isolated}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setPlaying(false);
                  if (id !== 16 && id !== 26) {
                    setCut(false);
                    setCaries(false);
                  }
                  setTooth(id);
                  setIsolated(id);
                  setMode("loading");
                }}
              >
                {teeth.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id} · {t.label}
                  </option>
                ))}
              </select>
              {caries ? (
                <Caries
                  stage={cariesStage}
                  setStage={setCariesStage}
                  playing={playing}
                  setPlaying={setPlaying}
                  surface={cariesSurface}
                  setSurface={(value) => {
                    if (cariesSurface === value) return;
                    setCariesSurface(value);
                    scene.current?.view(value ? crown : -0.1);
                  }}
                />
              ) : cut ? (
                <div className={css.sectionTools}>
                  <button className={css.cariesEntry} onClick={toggleCaries}>
                    Как развивается кариес ↗
                  </button>
                  <label>
                    Срез
                    <input
                      type="range"
                      min="0"
                      max="8"
                      value={section.step}
                      aria-label="Глубина среза"
                      onChange={(e) =>
                        setSection({ ...section, step: e.target.valueAsNumber })
                      }
                    />
                    <span>{section.step}/8</span>
                  </label>
                  <div role="group" aria-label="Слои зуба">
                    {parts.map((p) => (
                      <button
                        key={p.id}
                        aria-pressed={section.selected === p.id}
                        onClick={() => inspect(p.id)}
                      >
                        <i aria-hidden="true" style={{ background: p.color }} />
                        {p.name}
                      </button>
                    ))}
                  </div>
                  <label>
                    Видимость
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      aria-label={
                        "Видимость слоя " +
                        parts.find((p) => p.id === section.selected)?.name
                      }
                      value={section.opacity[section.selected]}
                      onChange={(e) =>
                        setSection({
                          ...section,
                          opacity: {
                            ...section.opacity,
                            [section.selected]: e.target.valueAsNumber,
                          },
                        })
                      }
                    />
                    <span>{section.opacity[section.selected]}%</span>
                  </label>
                </div>
              ) : (
                <div className={css.quick}>
                  <button onClick={() => scene.current?.view(0)}>Сбоку</button>
                  <button onClick={() => scene.current?.view(crown)}>
                    Коронка
                  </button>
                  <button onClick={() => scene.current?.view(-crown)}>
                    Корни
                  </button>
                </div>
              )}
              {!caries && (
                <p>
                  {cut
                    ? "Учебная схема. Выберите слой на модели или в списке."
                    : "Учебная модель. Форму ещё предстоит проверить со стоматологом."}
                </p>
              )}
            </div>
          ) : (
            <div className={css.info}>
              <div className={css.opening}>
                <button
                  onClick={() => {
                    showLower();
                    opening.toggle();
                  }}
                >
                  {opening.closing ? "Закрыть челюсть" : "Открыть челюсть"}
                </button>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={Math.round(opening.value)}
                  aria-label="Раскрытие челюсти"
                  aria-valuetext={Math.round(opening.value) + " %"}
                  onChange={(e) => {
                    showLower();
                    opening.set(e.target.valueAsNumber);
                  }}
                />
                <span aria-hidden="true">{Math.round(opening.value)}%</span>
              </div>
              {film ? (
                <div
                  className={css.quick + " " + css.filmControls}
                  role="group"
                  aria-label="Рентгеновский вид"
                >
                  {(
                    [
                      ["full", "Целиком"],
                      ["lens", "Лупа"],
                      ["split", "Сравнить"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      aria-pressed={film === v}
                      onClick={() => setFilm(v)}
                    >
                      {label}
                    </button>
                  ))}
                  <button onClick={() => setFilm(null)}>Назад</button>
                </div>
              ) : (
                <div
                  className={css.quick + " " + css.filmControls}
                  role="group"
                  aria-label="Слои челюсти"
                >
                  {layers.map(([value, label]) => (
                    <button
                      key={value}
                      aria-pressed={layer === value}
                      onClick={() => setLayer(value)}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setHovered(null);
                      setFilm("full");
                    }}
                  >
                    Рентген
                  </button>
                </div>
              )}
              {editing ? (
                <Editor
                  tooth={tooth}
                  select={select}
                  settings={settings}
                  change={setSettings}
                  showGums={() => {
                    setFilm(null);
                    setLayer("gum");
                  }}
                />
              ) : (
                <>
                  {service && example && direction !== null ? (
                    <div className={css.service}>
                      <select
                        aria-label="Направление в 3D"
                        value={direction}
                        onChange={(e) => {
                          if (e.target.value === "") {
                            clearDirection();
                            scene.current?.reset();
                          } else changeDirection(Number(e.target.value));
                        }}
                      >
                        <option value="">Общий вид</option>
                        {services.map((item, i) => (
                          <option key={item.key} value={i}>
                            {item.title}
                          </option>
                        ))}
                      </select>
                      <div className={css.description} role="status">
                        {example.captions?.[option] ?? example.label}
                      </div>
                      {example.options && (
                        <div className={css.quick}>
                          {service.key === "implant" ? (
                            <button
                              onClick={() =>
                                setVariant({
                                  key: service.key,
                                  index: (option + 1) % 3,
                                })
                              }
                            >
                              {example.options[option]}
                            </button>
                          ) : (
                            example.options.map((title, i) => (
                              <button
                                key={title}
                                aria-pressed={i === option}
                                onClick={() =>
                                  setVariant({ key: service.key, index: i })
                                }
                              >
                                {title}
                              </button>
                            ))
                          )}
                        </div>
                      )}
                      <div className={css.actions}>
                        <button onClick={() => onSelect(direction)}>
                          Об услуге ↗
                        </button>
                        <button onClick={() => onBook(direction)}>
                          Выбрать врача и время
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className={css.angles}>
                        <select
                          aria-label="Ракурс челюсти"
                          value=""
                          onChange={(e) =>
                            scene.current?.preset(e.target.value as Preset)
                          }
                        >
                          <option value="" disabled>
                            Ракурс
                          </option>
                          <option value="front">Спереди</option>
                          <option value="right">Справа у пациента</option>
                          <option value="left">Слева у пациента</option>
                          <option value="inside">Изнутри</option>
                          <option value="top">Сверху</option>
                          <option value="upper">
                            Верхний ряд · со стороны коронок
                          </option>
                          <option value="lower">
                            Нижний ряд · со стороны коронок
                          </option>
                        </select>
                        <div className={css.quick}>
                          {[11, 16, 21, 31, 41].map((id) => (
                            <button
                              key={id}
                              aria-pressed={tooth === id}
                              onClick={() => select(id)}
                            >
                              {id}
                            </button>
                          ))}
                        </div>
                      </div>
                      <select
                        aria-label="Выберите зуб по номеру FDI"
                        value={tooth ?? ""}
                        onChange={(e) => select(Number(e.target.value) || null)}
                      >
                        <option value="">
                          Выберите зуб на модели или в списке
                        </option>
                        {teeth.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.id} · {t.label}
                          </option>
                        ))}
                      </select>
                      <div className={css.card}>
                        {chosen ? (
                          <>
                            <div role="status" aria-atomic="true">
                              <strong>
                                FDI {chosen.id} · {chosen.name}
                              </strong>
                              <p>
                                {chosen.upper ? "Верхняя" : "Нижняя"} челюсть ·{" "}
                                {chosen.right ? "справа" : "слева"} у пациента
                              </p>
                            </div>
                            <button onClick={() => openModel(true)}>
                              Отдельно ↗
                            </button>
                          </>
                        ) : (
                          <select
                            aria-label="Направление в 3D"
                            value=""
                            onChange={(e) => {
                              setLayer("gum");
                              changeDirection(Number(e.target.value));
                            }}
                          >
                            <option disabled value="">
                              Показать услугу на модели
                            </option>
                            {services.map((item, i) => (
                              <option key={item.key} value={i}>
                                {item.title}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
