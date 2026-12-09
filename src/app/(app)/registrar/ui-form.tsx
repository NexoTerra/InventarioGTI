import type { ReactNode } from "react";

/** Los textos del inventario se ven y se guardan en MAYÚSCULAS (correo y datos de personas marcados con data-normal no). */
export const clasesCampo =
  "block w-full rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm text-tinta placeholder:text-tenue focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20 [&:is(input:not([type=email]):not([data-normal]),textarea)]:uppercase";

export function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium text-tinta-suave">
      <span className="mb-1 block">{etiqueta}</span>
      {children}
    </label>
  );
}

export function Aviso({ tono, children }: { tono: "ok" | "error"; children: ReactNode }) {
  const c = tono === "ok" ? "bg-marca-suave text-tinta ring-1 ring-inset ring-marca/20" : "bg-red-50 text-red-800 ring-1 ring-inset ring-red-200";
  return <div role={tono === "error" ? "alert" : "status"} className={`rounded-lg p-3 text-sm ${c}`}>{children}</div>;
}

export function Boton({ children, deshabilitado }: { children: ReactNode; deshabilitado?: boolean }) {
  return (
    <button type="submit" disabled={deshabilitado} className="rounded-lg bg-marca px-5 py-2.5 text-sm font-medium text-white shadow-suave hover:bg-marca-hover disabled:cursor-not-allowed disabled:opacity-50">
      {children}
    </button>
  );
}
