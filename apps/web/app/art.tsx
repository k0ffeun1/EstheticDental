export function Brand() {
  return (
    <a
      className="brand"
      href="#home"
      aria-label="Эстетическая стоматология — на главную"
    >
      <svg
        viewBox="0 0 74 52"
        width="69"
        height="49"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M4 17 5 2h1c1 6 6 0 15 0 14 0 24 10 24 24S35 50 21 50C11 50 4 44 2 36l1.5-.5C7 43 12 47 20 47c12 0 18-9 18-21S32 4 21 4C13 4 7 9 5.5 17ZM35 25.2v1.6H12v-1.6z" />
        <path d="M69 17 68 2h-1c-1 6-7 0-15 0-14 0-24 10-24 24s10 24 24 24c10 0 17-6 19-14l-1.5-.5C66 43 61 47 53 47c-12 0-18-9-18-21S41 4 52 4c8 0 14 5 15.5 13Z" />
      </svg>
      <span>
        Эстетическая
        <br />
        стоматология
      </span>
    </a>
  );
}
