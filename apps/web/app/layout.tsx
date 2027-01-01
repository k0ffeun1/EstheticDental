import type { Metadata } from "next";
import "@fontsource-variable/onest";
import "@fontsource/prata";
import "./globals.css";
import "./responsive.css";

export const metadata: Metadata = {
  title: "Эстетическая стоматология — Саранск, ул. Короленко, 6",
  description:
    "Стоматологическая клиника в Саранске. Направления лечения, первый визит, специалисты и контакты.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
