"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ENLACES = [
  { href: "/", texto: "Inicio" },
  { href: "/registrar", texto: "Registrar movimiento", supervisor: true },
  { href: "/taladros", texto: "Taladros y trípodes" },
  { href: "/inventario", texto: "Inventario" },
  { href: "/equipos", texto: "Equipos y herramientas" },
  { href: "/movimientos", texto: "Movimientos" },
  { href: "/chatarra", texto: "Chatarra" },
  { href: "/administracion", texto: "Administración", gestion: true },
];

export function Navegacion({ esSupervisor, gestiona }: { esSupervisor: boolean; gestiona: boolean }) {
  const ruta = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {ENLACES.filter((e) => (!e.supervisor || esSupervisor) && (!e.gestion || gestiona)).map((e) => {
        const activo = e.href === "/" ? ruta === "/" : ruta.startsWith(e.href);
        return (
          <Link
            key={e.href}
            href={e.href}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${activo ? "bg-amber-700 text-white" : "text-stone-300 hover:bg-stone-800"}`}
          >
            {e.texto}
          </Link>
        );
      })}
    </nav>
  );
}
