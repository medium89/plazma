import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PLAZMA · Заявка №853933",
  description: "Кабинет покупателя: учебная заявка, товарные позиции, этапы обработки и счёт.",
};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="ru"><body>{children}</body></html>;
}
