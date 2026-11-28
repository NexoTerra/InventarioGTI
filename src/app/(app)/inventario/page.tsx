import { existenciasPorCantidad } from "@/lib/inventario/consultas";
import { Etiqueta, Tarjeta, Titulo, Vacio, fmt } from "@/components/ui";

export default async function Inventario() {
  const filas = await existenciasPorCantidad();
  const porCategoria = Map.groupBy(filas, (f) => f.articulo.categoria.nombre);
  return (
    <>
      <Titulo sub="Tubería, insumos, herramienta manual y repuestos (control por cantidad). Las existencias solo cambian con movimientos.">
        Inventario
      </Titulo>
      {filas.length === 0 && <Vacio>No hay artículos por cantidad</Vacio>}
      <div className="grid gap-4">
        {[...porCategoria].map(([categoria, items]) => (
          <Tarjeta key={categoria} titulo={categoria}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-stone-500">
                  <tr>
                    <th className="py-1 pr-3">Código</th>
                    <th className="py-1 pr-3">Artículo</th>
                    <th className="py-1 pr-3 text-right">En bodega</th>
                    <th className="py-1 pr-3 text-right">Total</th>
                    <th className="py-1">Dónde está</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {items.map((f) => (
                    <tr key={f.articulo.id}>
                      <td className="py-2 pr-3 font-mono text-xs">{f.articulo.codigo}</td>
                      <td className="py-2 pr-3">
                        {f.articulo.nombre}
                        {f.bajoMinimo && (
                          <span className="ml-2">
                            <Etiqueta tono="rojo">Bajo mínimo ({fmt(Number(f.articulo.stockMinimo))})</Etiqueta>
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {fmt(f.enBodega)} {f.articulo.unidad}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmt(f.total)}</td>
                      <td className="py-2 text-xs text-stone-600">
                        {f.ubicaciones.map((u) => `${u.nombre}: ${fmt(u.cantidad)}`).join(" · ") || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
