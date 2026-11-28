import { signOut } from "@/auth";
import { exigirUsuario } from "@/lib/sesion";
import { Navegacion } from "./navegacion";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await exigirUsuario();
  return (
    <div className="min-h-screen md:flex">
      <aside className="flex flex-col bg-stone-900 p-4 md:min-h-screen md:w-60 md:shrink-0 print:hidden">
        <div className="mb-4 px-3">
          <div className="text-lg font-bold text-white">InventarioGTI</div>
          <div className="text-xs text-stone-400">Geotech Ingeniería</div>
        </div>
        <Navegacion esSupervisor={u.rol === "SUPERVISOR"} gestiona={u.rol === "SUPERVISOR" || u.rol === "ADMIN"} />
        <div className="mt-4 border-t border-stone-700 px-3 pt-4 text-xs text-stone-400 md:mt-auto">
          <div className="text-stone-200">{u.nombre}</div>
          <div>{u.email}</div>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/ingresar" });
            }}
          >
            <button className="mt-2 underline hover:text-white">Cerrar sesión</button>
          </form>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl p-4 md:p-8 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
