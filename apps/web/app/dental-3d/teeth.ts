const types = [
  "центральный резец",
  "боковой резец",
  "клык",
  "первый премоляр",
  "второй премоляр",
  "первый моляр",
  "второй моляр",
  "третий моляр",
];
export const teeth = [1, 2, 3, 4].flatMap((q) =>
  types.map((name, i) => {
    const id = q * 10 + i + 1,
      upper = q <= 2,
      right = q === 1 || q === 4;
    return {
      id,
      name,
      upper,
      right,
      position: i + 1,
      node: "tooth_" + id,
      label:
        (upper ? "Верхний" : "Нижний") +
        (right ? " правый " : " левый ") +
        name,
    };
  }),
);
export const byId = new Map(teeth.map((t) => [t.id, t]));
export type Tooth = (typeof teeth)[number];
