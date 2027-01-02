import type { services } from "../clinic";

export type Direction = (typeof services)[number]["key"];

type Example = {
  target: number | null;
  teeth: number[];
  label: string;
  options?: string[];
  captions?: string[];
};

export const examples: Record<Direction, Example> = {
  treatment: {
    target: 16,
    teeth: [16],
    label: "Зуб 16 · верхний правый моляр",
  },
  aesthetics: {
    target: null,
    teeth: [13, 12, 11, 21, 22, 23],
    label: "Передние зубы · пример оттенка виниров",
    options: ["Исходный", "Светлее"],
  },
  implant: {
    target: 36,
    teeth: [36],
    label: "Участок зуба 36 · схема",
    options: ["По этапам", "Далее", "Сначала"],
    captions: [
      "Участок зуба 36 · схема",
      "1 из 2 · участок без зуба",
      "2 из 2 · пример восстановления формы",
    ],
  },
  hygiene: {
    target: 31,
    teeth: [31, 41],
    label: "Граница нижних резцов и десны",
  },
  prosthetics: {
    target: 46,
    teeth: [46],
    label: "Коронка нижнего правого моляра · зуб 46",
  },
  whitening: {
    target: null,
    teeth: [13, 12, 11, 21, 22, 23, 33, 32, 31, 41, 42, 43],
    label: "Пример оттенка на экране",
    options: ["Тёплый", "Естественный", "Светлый"],
  },
  consultation: {
    target: null,
    teeth: [],
    label: "Выберите на модели интересующий зуб",
  },
};
