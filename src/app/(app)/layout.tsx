import Link from "next/link";
import { signOut } from "@/auth";
import { exigirUsuario } from "@/lib/sesion";
import { Navegacion } from "./navegacion";
import { Lector } from "./lector";
import { Icono } from "@/components/iconos";

export const dynamic = "force-dynamic";

const ROL: Record<string, string> = { SUPERVISOR: "Supervisor / almacenista", ADMIN: "Administrador", DIRECTOR: "Director", CONSULTA: "Consulta" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await exigirUsuario();
  const iniciales = u.nombre
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="min-h-screen md:flex">
      <aside className="z-10 flex flex-col md:sticky md:top-0 border-b border-borde bg-superficie md:h-screen md:w-64 md:shrink-0 md:border-r md:border-b-0 print:hidden">
        <Link href="/" className="flex items-center gap-3 px-5 py-4 md:py-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo.png" alt="Geotech Ingeniería" className="h-11 w-auto md:h-14" />
          <span className="font-display text-sm font-semibold leading-tight text-tinta-suave">
            Inventario
            <br />
            de equipos
          </span>
        </Link>
        <div className="px-3 pb-3 md:flex-1 md:overflow-y-auto">
          <Navegacion esSupervisor={u.rol === "SUPERVISOR"} gestiona={u.rol === "SUPERVISOR" || u.rol === "ADMIN"} />
        </div>
        <div className="hidden items-center gap-3 border-t border-borde px-5 py-4 md:flex">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-marca-suave text-sm font-semibold text-marca">{iniciales}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-tinta">{u.nombre}</div>
            <div className="truncate text-xs text-tenue">{ROL[u.rol]}</div>
          </div>
          <Link href="/cambiar-clave" className="rounded-md p-2 text-tenue hover:bg-lienzo hover:text-tinta" title="Cambiar contraseña" aria-label="Cambiar contraseña">
            <Icono nombre="clave" className="h-4 w-4" />
          </Link>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/ingresar" });
            }}
          >
            <button className="rounded-md p-2 text-tenue hover:bg-lienzo hover:text-tinta" title={`Cerrar sesión (${u.email})`} aria-label="Cerrar sesión">
              <Icono nombre="salir" className="h-4 w-4" />
            </button>
          </form>
        </div>
      </aside>
      <main className="mx-auto w-full min-w-0 max-w-6xl px-4 py-5 md:px-10 md:py-8 print:max-w-none print:p-0">
        <div className="mb-6 flex items-center justify-end gap-3 print:hidden">
          <Lector />
        </div>
        {children}
      </main>
    </div>
  );
}
