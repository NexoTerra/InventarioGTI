import Link from "next/link";
import { estadoTaladros } from "@/lib/inventario/consultas";
import { MAX_POR_TIPO_Y_LINEA } from "@/lib/inventario/movimientos";
import { Etiqueta, TIPO_CORTE, Tarjeta, Titulo, fmt, soloFecha } from "@/components/ui";
import { Icono } from "@/components/iconos";

const TIPOS = ["BROCA", "ZAPATA", "ESCARIADOR"] as const;

export default async function Taladros() {
  const equipos = await estadoTaladros();
  return (
    <>
      <Titulo sub={`Regla de oro: máximo ${MAX_POR_TIPO_Y_LINEA} brocas, ${MAX_POR_TIPO_Y_LINEA} zapatas y ${MAX_POR_TIPO_Y_LINEA} escariadores por línea en cada equipo.`}>
        Taladros y trípodes
      </Titulo>
      <div className="grid gap-4 lg:grid-cols-2">
        {equipos.map(({ taladro, porLinea, saldos, ultimaSalida }) => {
          const unidades = saldos.reduce((n, s) => n + Number(s.cantidad), 0);
          return (
            <Tarjeta key={taladro.id} className="flex flex-col">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-semibold">
                    <Link href={`/taladros/${taladro.id}`} className="hover:text-marca">
                      {taladro.codigoInterno} {taladro.nombre && `· ${taladro.nombre}`}
                    </Link>
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-tenue">
                    <Icono nombre="ubicacion" className="h-3.5 w-3.5" />
                    {taladro.ubicacion.nombre}
                  </p>
                </div>
                <Etiqueta tono={taladro.completitudPct >= 70 ? "verde" : taladro.completitudPct >= 30 ? "ambar" : "rojo"}>Ficha {taladro.completitudPct}%</Etiqueta>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-borde text-left text-xs text-tenue">
                    <th className="py-1.5 pr-2 font-medium">Línea</th>
                    {TIPOS.map((t) => (
                      <th key={t} className="py-1.5 pr-2 font-medium">
                        {TIPO_CORTE[t]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde">
                  {porLinea.map((l) => (
                    <tr key={l.linea}>
                      <td className="py-2 pr-2 font-medium">{l.linea}</td>
                      {l.tipos.map((t) => {
                        const lleno = t.items.length >= MAX_POR_TIPO_Y_LINEA;
                        return (
                          <td key={t.tipo} className="py-2 pr-2 align-top">
                            <Etiqueta tono={lleno ? "ambar" : t.items.length ? "verde" : "gris"}>
                              {t.items.length}/{MAX_POR_TIPO_Y_LINEA}
                            </Etiqueta>
                            {t.items.map((i) => (
                              <div key={i.id} className="mt-1 text-xs text-tenue">
                                {i.codigoInterno}
                                {i.serialFabricante && ` · ${i.serialFabricante}`}
                              </div>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-4 flex flex-1 flex-wrap items-end justify-between gap-3 border-t border-borde pt-3">
                <div className="text-sm">
                  {saldos.length === 0 ? (
                    <span className="text-tenue">Sin dotación asignada</span>
                  ) : (
                    <span>
                      <span className="font-semibold tabular-nums">{fmt(saldos.length)}</span> artículos ·{" "}
                      <span className="font-semibold tabular-nums">{fmt(unidades)}</span> unidades en dotación
                    </span>
                  )}
                  {ultimaSalida && (
                    <div className="mt-0.5 text-xs text-tenue">
                      Última salida {ultimaSalida.numeroSalida} · {soloFecha(ultimaSalida.fecha)}
                      {ultimaSalida.responsableRecibe && ` · recibe ${ultimaSalida.responsableRecibe}`}
                    </div>
                  )}
                </div>
                <Link
                  href={`/taladros/${taladro.id}`}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-marca hover:bg-marca-suave"
                >
                  Ver dotación
                  <Icono nombre="derecha" className="h-4 w-4" />
                </Link>
              </div>
            </Tarjeta>
          );
        })}
      </div>
    </>
  );
}
