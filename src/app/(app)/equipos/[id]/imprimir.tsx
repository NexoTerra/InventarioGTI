"use client";
export function BotonImprimir() {
  return (
    <button onClick={() => window.print()} className="rounded-md bg-amber-700 px-3 py-1.5 text-sm font-semibold text-white">
      Imprimir / PDF
    </button>
  );
}
