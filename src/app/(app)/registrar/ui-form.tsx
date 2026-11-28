import type { ReactNode } from "react";

export const clasesCampo = "block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none";

export function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium text-stone-700">
      <span className="mb-1 block">{etiqueta}</span>
      {children}
    </label>
  );
}

export function Aviso({ tono, children }: { tono: "ok" | "error"; children: ReactNode }) {
  const c = tono === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800";
  return <div className={`rounded-md p-3 text-sm ${c}`}>{children}</div>;
}

export function Boton({ children, deshabilitado }: { children: ReactNode; deshabilitado?: boolean }) {
  return (
    <button type="submit" disabled={deshabilitado} className="rounded-md bg-amber-700 px-5 py-2.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-50">
      {children}
    </button>
  );
}
