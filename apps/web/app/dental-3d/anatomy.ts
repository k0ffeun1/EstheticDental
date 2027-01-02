export const parts = [
  { id: "enamel", name: "Эмаль", color: "#fff8df" },
  { id: "dentin", name: "Дентин", color: "#e5ac5c" },
  { id: "pulp", name: "Пульпа", color: "#cb4c59" },
  { id: "canals", name: "Каналы", color: "#8c2641" },
] as const;
export type Part = (typeof parts)[number]["id"];
export const initialSection = {
  step: 3,
  selected: "dentin" as Part,
  opacity: { enamel: 100, dentin: 100, pulp: 100, canals: 100 },
};
export type Section = typeof initialSection;
