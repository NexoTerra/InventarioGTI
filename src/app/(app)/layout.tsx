import { Navegacion } from "./navegacion";

export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-stone-900 p-4 md:min-h-screen md:w-60 md:shrink-0">
        <div className="mb-4 px-3">
          <div className="text-lg font-bold text-white">InventarioGTI</div>
          <div className="text-xs text-stone-400">Geotech Ingeniería</div>
        </div>
        <Navegacion />
      </aside>
      <main className="mx-auto w-full max-w-6xl p-4 md:p-8">{children}</main>
    </div>
  );
}
