import css from "./explorer.module.css";

const stages = [
  ["Здоровый зуб", "Эмаль покрывает коронку и защищает дентин."],
  [
    "Деминерализация",
    "На эмали может появиться меловое пятно из-за потери минералов.",
  ],
  [
    "Полость в эмали",
    "На жевательной поверхности появляется дефект в пределах эмали.",
  ],
  [
    "Кариес дентина",
    "Поражение проходит через эмаль и распространяется в дентине.",
  ],
  ["Глубокое поражение", "В этом примере поражение доходит до пульпы."],
];

export function Caries({
  stage,
  setStage,
  surface,
  setSurface,
  playing,
  setPlaying,
}: {
  stage: number;
  setStage: (stage: number) => void;
  surface: boolean;
  setSurface: (surface: boolean) => void;
  playing: boolean;
  setPlaying: (playing: boolean) => void;
}) {
  const [title, description] = stages[stage];
  function seek(index: number) {
    setPlaying(false);
    setStage(index);
  }
  return (
    <div className={css.sectionTools}>
      <div className={css.cariesViews} role="group" aria-label="Вид поражения">
        <button aria-pressed={!surface} onClick={() => setSurface(false)}>
          На разрезе
        </button>
        <button aria-pressed={surface} onClick={() => setSurface(true)}>
          На поверхности
        </button>
      </div>
      <p role="status">
        <strong>{title}</strong>
        <br />
        {description}
      </p>
      <label>
        Стадия
        <input
          type="range"
          min={0}
          max={4}
          value={stage}
          aria-label="Стадия кариеса"
          aria-valuetext={title}
          onChange={(event) => seek(event.target.valueAsNumber)}
        />
        <span>{stage + 1}/5</span>
      </label>
      <div className={css.cariesViews}>
        <button disabled={stage === 0} onClick={() => seek(stage - 1)}>
          Предыдущая
        </button>
        <button
          onClick={() => {
            if (!playing && stage === 4) setStage(0);
            setPlaying(!playing);
          }}
        >
          {playing ? "Пауза" : stage === 4 ? "Повторить" : "Воспроизвести"}
        </button>
        <button disabled={stage === 4} onClick={() => seek(stage + 1)}>
          Следующая
        </button>
      </div>
      <p>Учебная модель развития кариеса.</p>
    </div>
  );
}
