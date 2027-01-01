import { useState } from "react";
import {
  archFields,
  toothFields,
  fields,
  type Field,
  type Settings,
  get,
  readSettings,
  storageKey,
} from "./settings";
import { teeth } from "./teeth";
import css from "./explorer.module.css";

export function Editor({
  tooth,
  select,
  settings,
  change,
  showGums,
}: {
  tooth: number | null;
  select: (id: number | null) => void;
  settings: Settings;
  change: (value: Settings) => void;
  showGums: () => void;
}) {
  const [arch, setArch] = useState("upper");
  const [archKey, setArchKey] = useState<Field>("height");
  const [toothKey, setToothKey] = useState<Field>("x");
  const [notice, setNotice] = useState("");
  const target = tooth ? String(tooth) : arch;
  const field = tooth ? toothKey : archKey;
  const [label, unit, min, max, step, initial] = fields[field];
  const current = get(settings, target, field);
  function edit(value: number) {
    const key = target + "." + field;
    const next = { ...settings };
    if (value === initial) delete next[key];
    else next[key] = value;
    if (field === "height") showGums();
    change(next);
    setNotice("");
  }
  return (
    <div className={css.editor}>
      <div className={css.options}>
        <select
          aria-label="Объект настройки"
          value={target}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "upper" || v === "lower") {
              setArch(v);
              select(null);
              if (archKey === "height") showGums();
            } else select(Number(v));
            setNotice("");
          }}
        >
          <option value="upper">Верхняя дуга</option>
          <option value="lower">Нижняя дуга</option>
          {teeth.map((t) => (
            <option key={t.id} value={t.id}>
              Зуб {t.id} · {t.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Параметр модели"
          value={field}
          onChange={(e) => {
            const key = e.target.value as Field;
            if (key === "height") showGums();
            (tooth ? setToothKey : setArchKey)(key);
            setNotice("");
          }}
        >
          {Object.entries(tooth ? toothFields : archFields).map(([k, s]) => (
            <option key={k} value={k}>
              {s[0]}
            </option>
          ))}
        </select>
      </div>
      <label>
        <input
          aria-label={label}
          type="range"
          min={min}
          max={max}
          step={step}
          value={current}
          onChange={(e) => edit(e.target.valueAsNumber)}
        />
        <output>
          {current} {unit}
        </output>
      </label>
      <div className={css.quick}>
        <button
          onClick={() => {
            try {
              localStorage.setItem(storageKey, JSON.stringify(settings));
              setNotice("Сохранено в этом браузере");
            } catch {
              setNotice("Не удалось сохранить в браузере");
            }
          }}
        >
          Сохранить
        </button>
        <button
          onClick={() => {
            try {
              change(readSettings());
              setNotice("Загружены сохранённые значения");
            } catch {
              setNotice("Не удалось прочитать настройки");
            }
          }}
        >
          Загрузить
        </button>
        <button
          onClick={() => {
            change({});
            showGums();
            setNotice("Исходная форма. Сохранённая копия осталась.");
          }}
        >
          Сбросить всё
        </button>
      </div>
      <span role="status">
        {notice || "Настройки сохраняются только в этом браузере"}
      </span>
    </div>
  );
}
