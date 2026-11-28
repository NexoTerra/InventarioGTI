import Link from "next/link";
import { estadoTaladros } from "@/lib/inventario/consultas";
import { MAX_POR_TIPO_Y_LINEA } from "@/lib/inventario/movimientos";
import { Etiqueta, TIPO_CORTE, Tarjeta, Titulo, fmt } from "@/components/ui";

const TIPOS = ["BROCA", "ZAPATA", "ESCARIADOR"] as const;

export default async function Taladros() {
  const equipos = await estadoTaladros();
  return (
    <>
      <Titulo sub={`Regla de oro: máximo ${MAX_POR_TIPO_Y_LINEA} brocas, ${MAX_POR_TIPO_Y_LINEA} zapatas y ${MAX_POR_TIPO_Y_LINEA} escariadores por línea en cada equipo.`}>
        Taladros y trípodes
      </Titulo>
      <div className="grid gap-4 lg:grid-cols-2">
        {equipos.map(({ taladro, porLinea, saldos }) => (
          <Tarjeta key={taladro.id}>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  <Link href={`/equipos/${taladro.id}`} className="hover:text-marca">
                    {taladro.codigoInterno} {taladro.nombre && `· ${taladro.nombre}`}
                  </Link>
                </h2>
                <p className="text-sm text-tenue">{taladro.ubicacion.nombre}</p>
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
            <p className="mt-3 text-sm text-tenue">
              {saldos.length === 0
                ? "Sin tubería ni insumos asignados."
                : saldos.map((s) => `${s.articulo.nombre}: ${fmt(Number(s.cantidad))} ${s.articulo.unidad}`).join(" · ")}
            </p>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
