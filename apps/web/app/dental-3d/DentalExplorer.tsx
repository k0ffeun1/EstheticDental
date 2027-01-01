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

const layers = [
  ["gum", "Дёсны"],
  ["bone", "Кость"],
  ["roots", "Корни"],
] as const;

export function DentalExplorer({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<"photo" | "loading" | "ready" | "error">(
    "photo",
  );
  const [tooth, setTooth] = useState<number | null>(null);
  const [layer, setLayer] = useState<Layer>("gum");
  const [editing, setEditing] = useState(false);
  const [settings, setSettings] = useState<Settings>({});
  useEffect(() => {
    try {
      setSettings(readSettings());
    } catch {
      /* Storage can be disabled. */
    }
  }, []);
  const [isolated, setIsolated] = useState<number | null>(null);
  const restore = useRef<number | null>(null);
  const saved = useRef<{ camera: CameraState; id: number } | null>(null);
  const crown = isolated && isolated > 30 ? Math.PI / 2 : -Math.PI / 2;
  function openModel(single: boolean) {
    if (enabled && single === !!isolated) return;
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
  const trigger = useRef<HTMLButtonElement>(null);
  const scene = useRef<ReturnType<typeof import("./Scene").mount> | null>(null);
  const enabled = mode === "loading" || mode === "ready";
  useEffect(() => {
    if (mode === "ready" && !isolated)
      scene.current?.configure(settings, layer);
  }, [layer, mode, isolated, settings]);
  function select(id: number | null, align = true) {
    setTooth(id);
    scene.current?.select(id, align);
  }
  function exit() {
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
        const jaw = await loadJaw(request.signal, isolated);
        if (!current || !canvas.current) return;
        stage = "Браузер не смог отобразить модель.";
        scene.current = mount(canvas.current, (id) => select(id), fail, jaw);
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
  }, [enabled, isolated]);
  return (
    <div
      className={css.explorer}
      onKeyDown={(e) => {
        if (enabled && e.key === "Escape") {
          e.stopPropagation();
          if (isolated) openModel(false);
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
          onClick={() => openModel(true)}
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
          key={isolated ?? "jaw"}
          className={css.panel}
          style={{ visibility: mode === "ready" ? "visible" : "hidden" }}
        >
          {isolated ? (
            <span className={css.tag}>Прототип</span>
          ) : (
            <button
              className={css.tune}
              aria-pressed={editing}
              onClick={() => {
                if (!editing && !tooth) setLayer("gum");
                setEditing(!editing);
              }}
            >
              {editing ? "Готово" : "Настроить"}
            </button>
          )}
          <canvas
            ref={canvas}
            aria-label={
              isolated
                ? "Зуб " +
                  isolated +
                  ". Вращайте перетаскиванием или выберите ракурс."
                : "Модель челюсти. Вращайте перетаскиванием или используйте кнопки ниже."
            }
          />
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
                if (!isolated) setLayer("gum");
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
              <div className={css.quick}>
                <button onClick={() => scene.current?.view(0)}>Сбоку</button>
                <button onClick={() => scene.current?.view(crown)}>
                  Коронка
                </button>
                <button onClick={() => scene.current?.view(-crown)}>
                  Корни
                </button>
              </div>
              <p>
                Учебная модель. Форму ещё предстоит проверить со стоматологом.
              </p>
            </div>
          ) : (
            <div className={css.info}>
              <div className={css.quick} role="group" aria-label="Слои челюсти">
                {layers.map(([value, label]) => (
                  <button
                    key={value}
                    aria-pressed={layer === value}
                    onClick={() => setLayer(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {editing ? (
                <Editor
                  tooth={tooth}
                  select={select}
                  settings={settings}
                  change={setSettings}
                  showGums={() => setLayer("gum")}
                />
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
                  <span role="status">
                    {tooth
                      ? "FDI " + tooth + " · " + byId.get(tooth)?.label
                      : "Стороны указаны со стороны пациента"}
                  </span>
                  <p>
                    Выберите зуб и нажмите «Зуб {tooth ?? 16}», чтобы
                    рассмотреть его отдельно.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
