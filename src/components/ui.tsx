import type { ReactNode } from "react";

export function Titulo({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{children}</h1>
      {sub && <p className="mt-1 text-sm text-stone-500">{sub}</p>}
    </div>
  );
}

export function Tarjeta({ titulo, children, className = "" }: { titulo?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-stone-200 bg-white p-4 shadow-sm ${className}`}>
      {titulo && <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">{titulo}</h2>}
      {children}
    </section>
  );
}

const TONOS = {
  gris: "bg-stone-100 text-stone-700",
  verde: "bg-emerald-100 text-emerald-800",
  ambar: "bg-amber-100 text-amber-800",
  rojo: "bg-red-100 text-red-800",
  azul: "bg-sky-100 text-sky-800",
} as const;

export function Etiqueta({ children, tono = "gris" }: { children: ReactNode; tono?: keyof typeof TONOS }) {
  return <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${TONOS[tono]}`}>{children}</span>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-stone-400">{children}</p>;
}

export const ESTADO_ITEM: Record<string, { texto: string; tono: keyof typeof TONOS }> = {
  DISPONIBLE: { texto: "Disponible", tono: "verde" },
  ASIGNADO: { texto: "Asignado", tono: "azul" },
  EN_MANTENIMIENTO: { texto: "En mantenimiento", tono: "ambar" },
  EN_TRANSITO: { texto: "En tránsito", tono: "ambar" },
  FUERA_DE_SERVICIO: { texto: "Fuera de servicio", tono: "rojo" },
  BAJA_PENDIENTE_VENTA: { texto: "Baja — chatarra", tono: "rojo" },
  VENDIDO_CHATARRA: { texto: "Vendido chatarra", tono: "gris" },
};

export const TIPO_MOVIMIENTO: Record<string, string> = {
  ENTRADA_COMPRA: "Entrada por compra",
  DESPACHO: "Despacho",
  DESPACHO_DIRECTO: "Despacho directo a campo",
  TRASLADO: "Traslado",
  DEVOLUCION: "Devolución",
  CONSUMO: "Consumo",
  BAJA: "Baja",
  VENTA_CHATARRA: "Venta de chatarra",
  AJUSTE: "Ajuste / inventario inicial",
};

export const TIPO_CORTE: Record<string, string> = { BROCA: "Brocas", ZAPATA: "Zapatas", ESCARIADOR: "Escariadores" };

export function fmt(n: number) {
  return n.toLocaleString("es-CO", { maximumFractionDigits: 3 });
}

export function fecha(d: Date) {
  return d.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });
}
