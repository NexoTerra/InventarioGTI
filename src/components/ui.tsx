import type { ReactNode } from "react";

export function Titulo({ children, sub, acciones }: { children: ReactNode; sub?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-semibold text-tinta md:text-[1.75rem]">{children}</h1>
        {sub && <p className="mt-1 max-w-3xl text-sm text-tenue">{sub}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

export function Tarjeta({ titulo, children, className = "" }: { titulo?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-borde bg-superficie p-5 shadow-suave print:border-0 print:p-0 print:shadow-none ${className}`}>
      {titulo && <h2 className="mb-3 font-display text-base font-semibold text-tinta">{titulo}</h2>}
      {children}
    </section>
  );
}

const TONOS = {
  gris: "bg-slate-100 text-tinta-suave",
  verde: "bg-marca-suave text-marca",
  ambar: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200",
  rojo: "bg-red-50 text-red-800 ring-1 ring-inset ring-red-200",
  azul: "bg-slate-100 text-tinta",
} as const;

export function Etiqueta({ children, tono = "gris" }: { children: ReactNode; tono?: keyof typeof TONOS }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${TONOS[tono]}`}>{children}</span>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-tenue">{children}</p>;
}

/** Encabezado de formatos GTI (hoja de vida, plan anual) con el logo de la empresa. */
export function EncabezadoGTI({ subtitulo, codigo }: { subtitulo: string; codigo?: string | null }) {
  return (
    <header className="pb-3">
      <div className="flex items-center justify-between gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/logo.png" alt="Geotech Ingeniería" className="h-16 w-auto" />
        <div className="text-center">
          <div className="font-display text-lg font-semibold text-tinta">GEOTECH INGENIERÍA S.A.S.</div>
          <div className="text-sm text-marca">{subtitulo}</div>
        </div>
        <div className="whitespace-nowrap text-right text-xs text-tenue">
          CÓDIGO: {codigo ?? "—"}
          <br />
          VERSIÓN: 1
        </div>
      </div>
      <div className="linea-marca mt-3 h-1 rounded-full print:[print-color-adjust:exact]" />
    </header>
  );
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

export function soloFecha(d: Date) {
  return d.toLocaleDateString("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" });
}

/** Para columnas de solo fecha (@db.Date): llegan a medianoche UTC y no deben correrse de día. */
export function dia(d: Date) {
  return d.toLocaleDateString("es-CO", { dateStyle: "medium", timeZone: "UTC" });
}

/** Cifra destacada para tableros (artículos, unidades, salidas...). */
export function Cifra({ valor, etiqueta, detalle }: { valor: ReactNode; etiqueta: ReactNode; detalle?: ReactNode }) {
  return (
    <div className="rounded-xl border border-borde bg-superficie px-4 py-3 shadow-suave print:shadow-none">
      <div className="text-xs font-medium text-tenue">{etiqueta}</div>
      <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-tinta">{valor}</div>
      {detalle && <div className="mt-0.5 text-xs text-tenue">{detalle}</div>}
    </div>
  );
}

export function fecha(d: Date) {
  return d.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });
}
