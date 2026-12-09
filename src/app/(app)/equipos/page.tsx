import Link from "next/link";
import { listarItems } from "@/lib/inventario/consultas";
import { rutaUnidad } from "@/lib/inventario/busqueda";
import { usuarioActual } from "@/lib/sesion";
import { ESTADO_ITEM, Etiqueta, Tarjeta, Titulo, Vacio } from "@/components/ui";

export default async function Equipos() {
  const [activos, corte, u] = await Promise.all([listarItems({ soloActivos: true }), listarItems({ soloCorte: true }), usuarioActual()]);
  return (
    <>
      <Titulo
        sub="Hoja de vida de cada unidad. Los datos desconocidos de los equipos viejos se marcan y bajan el % de la ficha."
        acciones={
          u?.rol === "SUPERVISOR" && (
            <Link href="/equipos/nuevo" className="rounded-lg bg-marca px-4 py-2 text-sm font-medium text-white hover:bg-marca-hover">
              Nuevo equipo
            </Link>
          )
        }
      >
        Hojas de vida
      </Titulo>
      <Tarjeta titulo={`Activos (${activos.length})`} className="mb-4">
        <Tabla items={activos} mostrarCompletitud enlazar />
      </Tarjeta>
      <Tarjeta titulo={`Brocas, zapatas y escariadores (${corte.length})`}>
        <Tabla items={corte} enlazar />
      </Tarjeta>
    </>
  );
}

function Tabla({ items, mostrarCompletitud, enlazar }: { items: Awaited<ReturnType<typeof listarItems>>; mostrarCompletitud?: boolean; enlazar?: boolean }) {
  if (items.length === 0) return <Vacio>Sin registros</Vacio>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-tenue">
          <tr>
            <th className="py-1 pr-3">Código</th>
            <th className="py-1 pr-3">Tipo</th>
            <th className="py-1 pr-3">Serial</th>
            <th className="py-1 pr-3">Ubicación</th>
            <th className="py-1 pr-3">Estado</th>
            {mostrarCompletitud && <th className="py-1 pr-3">Ficha</th>}
            <th className="py-1">Docs</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-borde">
          {items.map((i) => {
            const e = ESTADO_ITEM[i.estado];
            return (
              <tr key={i.id}>
                <td className="py-2 pr-3 font-mono text-sm">
                  {enlazar ? (
                    <Link href={rutaUnidad(i)} className="text-marca underline">
                      {i.codigoInterno}
                    </Link>
                  ) : (
                    i.codigoInterno
                  )}
                </td>
                <td className="py-2 pr-3">
                  {i.articulo.nombre}
                  {i.nombre && <span className="text-tenue"> · {i.nombre}</span>}
                </td>
                <td className="py-2 pr-3 text-tenue">{i.serialFabricante ?? "—"}</td>
                <td className="py-2 pr-3 text-tenue">{i.ubicacion.nombre}</td>
                <td className="py-2 pr-3">
                  <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
                </td>
                {mostrarCompletitud && (
                  <td className="py-2 pr-3">
                    <div className="h-2 w-24 rounded bg-slate-200">
                      <div className="h-2 rounded bg-amber-600" style={{ width: `${i.completitudPct}%` }} />
                    </div>
                    <span className="text-xs text-tenue">{i.completitudPct}%</span>
                  </td>
                )}
                <td className="py-2 text-tenue">{i._count.documentos}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
