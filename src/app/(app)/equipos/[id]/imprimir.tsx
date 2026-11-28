"use client";
export function BotonImprimir() {
  return (
    <button onClick={() => window.print()} className="rounded-lg bg-marca px-3 py-1.5 text-sm font-medium text-white hover:bg-marca-hover">
      Imprimir / PDF
    </button>
  );
}
