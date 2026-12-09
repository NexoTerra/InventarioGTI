"use client";
import { useMemo, useState } from "react";
import { Icono } from "@/components/iconos";

export type FilaDotacion = { articuloId: string; codigo: string; nombre: string; categoria: string; unidad: string; cantidad: number };

const fmt = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 3 });
/** Compara sin tildes ni mayúsculas: "tuberia" encuentra "Tubería". */
const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function TablaDotacion({ filas }: { filas: FilaDotacion[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const categorias = useMemo(() => [...new Set(filas.map((f) => f.categoria))], [filas]);
  const visibles = useMemo(() => {
    const t = normal(q.trim());
    return filas.filter((f) => (!cat || f.categoria === cat) && (!t || normal(`${f.nombre} ${f.codigo}`).includes(t)));
  }, [filas, q, cat]);
  const grupos = categorias
    .map((c) => ({ categoria: c, filas: visibles.filter((f) => f.categoria === c) }))
    .filter((g) => g.filas.length);
  const filtrando = !!q.trim() || !!cat;

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <label className="relative min-w-56 flex-1">
          <span className="sr-only">Buscar en la dotación</span>
          <Icono nombre="buscar" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-tenue" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre o código…"
            className="w-full rounded-lg border border-borde-fuerte bg-superficie py-2 pr-3 pl-9 text-sm placeholder:text-tenue focus:border-marca focus:outline-none"
          />
        </label>
        <label>
          <span className="sr-only">Categoría</span>
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm focus:border-marca focus:outline-none"
          >
            <option value="">Todas las categorías</option>
            {categorias.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>

      {filtrando && (
        <p className="mb-3 text-xs text-tenue print:hidden" aria-live="polite">
          {visibles.length} de {filas.length} artículos
          <button type="button" onClick={() => (setQ(""), setCat(""))} className="ml-2 font-medium text-marca hover:underline">
            Quitar filtros
          </button>
        </p>
      )}

      {grupos.length === 0 ? (
        <p className="py-8 text-center text-sm text-tenue">{filas.length ? "Ningún artículo coincide con la búsqueda." : "Este equipo no tiene dotación asignada."}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-borde-fuerte text-left text-xs text-tenue">
                <th className="py-2 pr-3 font-medium">Código</th>
                <th className="py-2 pr-3 font-medium">Artículo</th>
                <th className="py-2 pr-3 text-right font-medium">Cantidad</th>
                <th className="hidden w-24 py-2 text-center font-medium print:table-cell">Verificado</th>
              </tr>
            </thead>
            {grupos.map((g) => (
              <tbody key={g.categoria} className="break-inside-avoid-page">
                <tr>
                  <th colSpan={4} scope="colgroup" className="bg-lienzo px-2 py-1.5 text-left text-xs font-semibold tracking-wide text-tinta-suave uppercase">
                    {g.categoria}
                    <span className="ml-2 font-normal normal-case text-tenue">
                      {g.filas.length} artículos · {fmt(g.filas.reduce((n, f) => n + f.cantidad, 0))} unidades
                    </span>
                  </th>
                </tr>
                {g.filas.map((f) => (
                  <tr key={f.articuloId} className="border-b border-borde last:border-0 hover:bg-lienzo/60">
                    <td className="py-1.5 pr-3 font-mono text-xs whitespace-nowrap text-tenue">{f.codigo}</td>
                    <td className="py-1.5 pr-3">{f.nombre}</td>
                    <td className="py-1.5 pr-3 text-right whitespace-nowrap tabular-nums">
                      <span className="font-medium">{fmt(f.cantidad)}</span> <span className="text-xs text-tenue">{f.unidad}</span>
                    </td>
                    <td className="hidden py-1.5 text-center print:table-cell">☐</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </div>
  );
}

export function BotonImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm font-medium text-tinta hover:bg-lienzo print:hidden"
    >
      <Icono nombre="imprimir" className="h-4 w-4" />
      Imprimir lista de chequeo
    </button>
  );
}
