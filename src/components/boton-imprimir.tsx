"use client";
import { Icono } from "./iconos";

export function BotonImprimir({ texto = "Imprimir / PDF" }: { texto?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-lg bg-marca px-3 py-2 text-sm font-medium text-white shadow-suave hover:bg-marca-hover"
    >
      <Icono nombre="imprimir" className="h-4 w-4" />
      {texto}
    </button>
  );
}
