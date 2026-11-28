import { listarItems } from "@/lib/inventario/consultas";
import { ESTADO_ITEM, Etiqueta, Tarjeta, Titulo, Vacio } from "@/components/ui";

export default async function Equipos() {
  const [activos, corte] = await Promise.all([listarItems({ soloActivos: true }), listarItems({ soloCorte: true })]);
  return (
    <>
      <Titulo sub="Hoja de vida de cada unidad. Los datos desconocidos de los equipos viejos se marcan y bajan el % de la ficha.">
        Equipos y herramientas
      </Titulo>
      <Tarjeta titulo={`Activos (${activos.length})`} className="mb-4">
        <Tabla items={activos} mostrarCompletitud />
      </Tarjeta>
      <Tarjeta titulo={`Brocas, zapatas y escariadores (${corte.length})`}>
        <Tabla items={corte} />
      </Tarjeta>
    </>
  );
}

function Tabla({ items, mostrarCompletitud }: { items: Awaited<ReturnType<typeof listarItems>>; mostrarCompletitud?: boolean }) {
  if (items.length === 0) return <Vacio>Sin registros</Vacio>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-stone-500">
          <tr>
            <th className="py-1 pr-3">Código</th>
            <th className="py-1 pr-3">Tipo</th>
            <th className="py-1 pr-3">Serial fábrica</th>
            <th className="py-1 pr-3">Ubicación</th>
            <th className="py-1 pr-3">Estado</th>
            {mostrarCompletitud && <th className="py-1 pr-3">Ficha</th>}
            <th className="py-1">Docs</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {items.map((i) => {
            const e = ESTADO_ITEM[i.estado];
            return (
              <tr key={i.id}>
                <td className="py-2 pr-3 font-mono text-xs">{i.codigoInterno}</td>
                <td className="py-2 pr-3">{i.articulo.nombre}</td>
                <td className="py-2 pr-3 text-stone-600">{i.serialFabricante ?? "—"}</td>
                <td className="py-2 pr-3 text-stone-600">{i.ubicacion.nombre}</td>
                <td className="py-2 pr-3">
                  <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
                </td>
                {mostrarCompletitud && (
                  <td className="py-2 pr-3">
                    <div className="h-2 w-24 rounded bg-stone-200">
                      <div className="h-2 rounded bg-amber-600" style={{ width: `${i.completitudPct}%` }} />
                    </div>
                    <span className="text-xs text-stone-500">{i.completitudPct}%</span>
                  </td>
                )}
                <td className="py-2 text-stone-600">{i._count.documentos}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
