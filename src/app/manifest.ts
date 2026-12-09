import type { MetadataRoute } from "next";

/** Manifiesto PWA: permite «instalar» la aplicación desde Edge/Chrome o el celular. Íconos: scripts/generar-iconos.ps1. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "InventarioGTI · Geotech Ingeniería",
    short_name: "InventarioGTI",
    description: "Inventario y seguimiento de equipos de perforación — Geotech Ingeniería",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f3f7f9",
    theme_color: "#f3f7f9",
    icons: [
      { src: "/marca/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/marca/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/marca/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
