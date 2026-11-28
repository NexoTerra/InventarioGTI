"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Enlace = { href: string; texto: string; supervisor?: boolean; gestion?: boolean };
const GRUPOS: { titulo?: string; enlaces: Enlace[] }[] = [
  {
    enlaces: [
      { href: "/", texto: "Inicio" },
      { href: "/registrar", texto: "Registrar movimiento", supervisor: true },
    ],
  },
  {
    titulo: "Equipos",
    enlaces: [
      { href: "/taladros", texto: "Taladros y trípodes" },
      { href: "/equipos", texto: "Hojas de vida" },
    ],
  },
  {
    titulo: "Inventario",
    enlaces: [
      { href: "/inventario", texto: "Existencias" },
      { href: "/movimientos", texto: "Movimientos" },
      { href: "/chatarra", texto: "Chatarra" },
    ],
  },
  { enlaces: [{ href: "/administracion", texto: "Administración", gestion: true }] },
];

export function Navegacion({ esSupervisor, gestiona }: { esSupervisor: boolean; gestiona: boolean }) {
  const ruta = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col md:gap-4" aria-label="Principal">
      {GRUPOS.map((g, i) => {
        const visibles = g.enlaces.filter((e) => (!e.supervisor || esSupervisor) && (!e.gestion || gestiona));
        if (!visibles.length) return null;
        return (
          <div key={i} className="flex gap-1 md:flex-col">
            {g.titulo && <div className="hidden px-3 pb-1 text-xs font-medium uppercase tracking-wide text-tenue md:block">{g.titulo}</div>}
            {visibles.map((e) => {
              const activo = e.href === "/" ? ruta === "/" : ruta.startsWith(e.href);
              return (
                <Link
                  key={e.href}
                  href={e.href}
                  aria-current={activo ? "page" : undefined}
                  className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors ${
                    activo ? "bg-marca-suave font-medium text-marca" : "text-tinta-suave hover:bg-lienzo hover:text-tinta"
                  }`}
                >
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
