import { byId } from "./teeth";

export type Settings = Record<string, number>;
export const storageKey = "esthetic-dental:arch:v1";
export const archFields = {
  height: ["Высота десны", "%", 30, 100, 1, 50],
  width: ["Ширина дуги", "%", 92, 108, 1, 100],
  depth: ["Глубина дуги", "%", 92, 108, 1, 100],
  offset: ["Вперёд / назад", "мм", -2, 2, 0.1, 0],
  opening: ["Раскрытие от центра", "мм", -1, 3, 0.1, 0],
} as const;
export const toothFields = {
  x: ["Влево / вправо", "мм", -1, 1, 0.1, 0],
  y: ["Вниз / вверх", "мм", -1, 1, 0.1, 0],
  z: ["Назад / вперёд", "мм", -1, 1, 0.1, 0],
  tilt: ["Наклон", "°", -6, 6, 0.5, 0],
  turn: ["Поворот", "°", -10, 10, 0.5, 0],
  scale: ["Размер", "%", 95, 105, 1, 100],
} as const;
export const fields = { ...archFields, ...toothFields };
export type Field = keyof typeof fields;
export function get(s: Settings, target: string, key: Field) {
  return s[target + "." + key] ?? fields[key][5];
}
export function readSettings(): Settings {
  const data = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw Error("Invalid settings");
  const result: Settings = {};
  for (const [key, value] of Object.entries(data)) {
    const [target, field] = key.split(".");
    const allowed =
      target === "upper" || target === "lower"
        ? archFields
        : byId.has(Number(target))
          ? toothFields
          : null;
    if (
      !allowed ||
      !Object.hasOwn(allowed, field) ||
      key !== target + "." + field
    )
      continue;
    const spec = fields[field as Field];
    if (typeof value === "number" && value >= spec[2] && value <= spec[3])
      result[key] = value;
  }
  return result;
}
