import type { Metadata, Viewport } from "next";
import { Quicksand } from "next/font/google";
import "./globals.css";

/** Quicksand: redondeada y geométrica, la más cercana a la tipografía «biysk» del logo. Solo para títulos. */
const quicksand = Quicksand({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-quicksand", display: "swap" });

export const metadata: Metadata = {
  title: "InventarioGTI · Geotech Ingeniería",
  description: "Inventario y seguimiento de equipos de perforación — Geotech Ingeniería",
  applicationName: "InventarioGTI",
  appleWebApp: { capable: true, title: "InventarioGTI", statusBarStyle: "default" },
  icons: { apple: "/marca/apple-touch-icon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f3f7f9" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={quicksand.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
