"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Icono } from "@/components/iconos";

export type FilaExistencia = {
  id: string;
  codigo: string;
  nombre: string;
  categoria: string;
  unidad: string;
  enBodega: number;
  total: number;
  minimo: number | null;
  bajoMinimo: boolean;
  ubicaciones: { nombre: string; cantidad: number }[];
};

type Orden = "nombre" | "codigo" | "enBodega" | "total";
const fmt = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 3 });
const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Existencias con búsqueda instantánea, filtros por categoría/estado y orden por columna. */
export function TablaExistencias({ filas }: { filas: FilaExistencia[] }) {
  const [texto, setTexto] = useState("");
  const [categoria, setCategoria] = useState("");
  const [vista, setVista] = useState<"todo" | "bajo" | "bodega" | "campo">("todo");
  const [orden, setOrden] = useState<{ por: Orden; asc: boolean }>({ por: "nombre", asc: true });

  const categorias = useMemo(() => [...new Set(filas.map((f) => f.categoria))].sort((a, b) => a.localeCompare(b, "es")), [filas]);
  const visibles = useMemo(() => {
    const q = sinTildes(texto.trim());
    const r = filas.filter(
      (f) =>
        (!categoria || f.categoria === categoria) &&
        (vista !== "bajo" || f.bajoMinimo) &&
        (vista !== "bodega" || f.enBodega > 0) &&
        (vista !== "campo" || f.total - f.enBodega > 0) &&
        (!q || sinTildes(`${f.codigo} ${f.nombre} ${f.categoria} ${f.ubicaciones.map((u) => u.nombre).join(" ")}`).includes(q)),
    );
    const s = orden.asc ? 1 : -1;
    return r.sort((a, b) =>
      orden.por === "enBodega" || orden.por === "total" ? s * (a[orden.por] - b[orden.por]) : s * a[orden.por].localeCompare(b[orden.por], "es", { numeric: true }),
    );
  }, [filas, texto, categoria, vista, orden]);

  const ordenar = (por: Orden) => setOrden((o) => ({ por, asc: o.por === por ? !o.asc : por === "nombre" || por === "codigo" }));
  const Cab = ({ por, children, derecha }: { por: Orden; children: React.ReactNode; derecha?: boolean }) => (
    <th className={`py-2 pr-3 ${derecha ? "text-right" : ""}`} aria-sort={orden.por === por ? (orden.asc ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => ordenar(por)} className="inline-flex items-center gap-1 font-semibold hover:text-tinta">
        {children}
        <span className="text-[10px]">{orden.por === por ? (orden.asc ? "▲" : "▼") : ""}</span>
      </button>
    </th>
  );
  const chips: [typeof vista, string, number][] = [
    ["todo", "Todo", filas.length],
    ["bajo", "Bajo mínimo", filas.filter((f) => f.bajoMinimo).length],
    ["bodega", "Con stock en bodega", filas.filter((f) => f.enBodega > 0).length],
    ["campo", "En campo", filas.filter((f) => f.total - f.enBodega > 0).length],
  ];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="relative min-w-56 flex-1">
          <span className="sr-only">Filtrar existencias</span>
          <Icono nombre="buscar" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tenue" />
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Filtrar por código, nombre, categoría o ubicación"
            className="block w-full rounded-lg border border-borde-fuerte bg-superficie py-2 pl-9 pr-3 text-sm placeholder:text-tenue focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20"
          />
        </label>
        <select
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
          aria-label="Categoría"
          className="rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm focus:border-marca focus:outline-none"
        >
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Vista">
        {chips.map(([v, t, n]) => (
          <button
            key={v}
            type="button"
            onClick={() => setVista(v)}
            aria-pressed={vista === v}
            className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition-colors ${
              vista === v ? "bg-marca text-white ring-marca" : v === "bajo" && n > 0 ? "bg-red-50 text-red-800 ring-red-200 hover:bg-red-100" : "bg-superficie text-tinta-suave ring-borde hover:bg-lienzo"
            }`}
          >
            {t} · {n}
          </button>
        ))}
        <span className="ml-auto self-center text-xs text-tenue">{visibles.length} artículos</span>
      </div>

      {visibles.length === 0 ? (
        <p className="py-8 text-center text-sm text-tenue">Ningún artículo coincide con el filtro</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-borde text-left text-xs text-tenue">
              <tr>
                <Cab por="codigo">Código</Cab>
                <Cab por="nombre">Artículo</Cab>
                <Cab por="enBodega" derecha>
                  En bodega
                </Cab>
                <Cab por="total" derecha>
                  Total
                </Cab>
                <th className="py-2 font-semibold">Dónde está</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {visibles.map((f) => (
                <tr key={f.id} className="group hover:bg-lienzo">
                  <td className="whitespace-nowrap py-2 pr-3 font-mono text-xs">
                    <Link href={`/articulos/${f.id}`} className="text-marca hover:underline">
                      {f.codigo}
                    </Link>
                  </td>
                  <td className="py-2 pr-3">
                    <Link href={`/articulos/${f.id}`} className="font-medium text-tinta hover:underline">
                      {f.nombre}
                    </Link>
                    <span className="block text-xs text-tenue">{f.categoria}</span>
                  </td>
                  <td className={`py-2 pr-3 text-right tabular-nums ${f.bajoMinimo ? "font-semibold text-red-700" : ""}`}>
                    {fmt(f.enBodega)} <span className="text-xs font-normal text-tenue">{f.unidad}</span>
                    {f.bajoMinimo && <span className="block text-[11px] font-normal">mín. {fmt(f.minimo!)}</span>}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{fmt(f.total)}</td>
                  <td className="py-2 text-xs text-tenue">
                    {f.ubicaciones.length === 0
                      ? "—"
                      : f.ubicaciones.map((u, i) => (
                          <span key={u.nombre} className="whitespace-nowrap">
                            {i > 0 && " · "}
                            {u.nombre}: <span className="text-tinta-suave">{fmt(u.cantidad)}</span>
                          </span>
                        ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
