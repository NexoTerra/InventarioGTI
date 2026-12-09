"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icono, type NombreIcono } from "@/components/iconos";

type Enlace = { href: string; texto: string; icono: NombreIcono; supervisor?: boolean; gestion?: boolean };
const GRUPOS: { titulo?: string; enlaces: Enlace[] }[] = [
  {
    enlaces: [
      { href: "/", texto: "Inicio", icono: "inicio" },
      { href: "/registrar", texto: "Registrar movimiento", icono: "registrar", supervisor: true },
    ],
  },
  {
    titulo: "Equipos",
    enlaces: [
      { href: "/taladros", texto: "Taladros y trípodes", icono: "taladro" },
      { href: "/equipos", texto: "Hojas de vida", icono: "hojaVida" },
    ],
  },
  {
    titulo: "Inventario",
    enlaces: [
      { href: "/inventario", texto: "Existencias", icono: "existencias" },
      { href: "/movimientos", texto: "Movimientos", icono: "movimientos" },
      { href: "/etiquetas", texto: "Etiquetas QR", icono: "qr" },
      { href: "/chatarra", texto: "Chatarra", icono: "chatarra" },
    ],
  },
  {
    enlaces: [
      { href: "/guia", texto: "Guía de uso", icono: "guia" },
      { href: "/administracion", texto: "Administración", icono: "administracion", gestion: true },
    ],
  },
];

export function Navegacion({ esSupervisor, gestiona }: { esSupervisor: boolean; gestiona: boolean }) {
  const ruta = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col md:gap-5" aria-label="Principal">
      {GRUPOS.map((g, i) => {
        const visibles = g.enlaces.filter((e) => (!e.supervisor || esSupervisor) && (!e.gestion || gestiona));
        if (!visibles.length) return null;
        return (
          <div key={i} className="flex gap-1 md:flex-col md:gap-0.5">
            {g.titulo && <div className="hidden px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-tenue md:block">{g.titulo}</div>}
            {visibles.map((e) => {
              const activo = e.href === "/" ? ruta === "/" : ruta.startsWith(e.href);
              return (
                <Link
                  key={e.href}
                  href={e.href}
                  aria-current={activo ? "page" : undefined}
                  className={`group relative flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors ${
                    activo ? "bg-marca-suave font-medium text-marca" : "text-tinta-suave hover:bg-lienzo hover:text-tinta"
                  }`}
                >
                  {activo && <span className="absolute inset-y-1.5 left-0 hidden w-[3px] rounded-full bg-marca md:block" aria-hidden="true" />}
                  <Icono nombre={e.icono} className={`h-[18px] w-[18px] ${activo ? "text-marca" : "text-tenue group-hover:text-tinta-suave"}`} />
                  {e.texto}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
