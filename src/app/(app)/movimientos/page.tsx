import { ultimosMovimientos } from "@/lib/inventario/consultas";
import { Etiqueta, TIPO_MOVIMIENTO, Tarjeta, Titulo, Vacio, fecha, fmt } from "@/components/ui";

export default async function Movimientos() {
  const movs = await ultimosMovimientos(100);
  return (
    <>
      <Titulo sub="Kárdex: toda entrada, salida, traslado, baja y ajuste queda registrada aquí.">Movimientos</Titulo>
      {movs.length === 0 && <Vacio>Aún no hay movimientos</Vacio>}
      <div className="grid gap-3">
        {movs.map((m) => (
          <Tarjeta key={m.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-medium">
                #{m.consecutivo} · {TIPO_MOVIMIENTO[m.tipo]}
                {m.estado === "PENDIENTE_CONFIRMACION" && (
                  <span className="ml-2">
                    <Etiqueta tono="ambar">Esperando confirmación en campo</Etiqueta>
                  </span>
                )}
              </div>
              <div className="text-xs text-stone-500">
                {fecha(m.fecha)} · {m.registradoPor.nombre}
                {m.confirmadoPorNombre && ` · confirmó ${m.confirmadoPorNombre}`}
              </div>
            </div>
            <p className="text-sm text-stone-600">
              {m.origen?.nombre ?? m.proveedor?.nombre ?? "—"} → {m.destino?.nombre ?? "(consumo)"}
              {m.observaciones && ` · ${m.observaciones}`}
            </p>
            <ul className="mt-2 text-sm">
              {m.lineas.map((l) => (
                <li key={l.id}>
                  {l.articulo.nombre}: {l.item ? l.item.codigoInterno : `${fmt(Number(l.cantidad))} ${l.articulo.unidad}`}
                  {l.itemRetirado && <span className="text-red-700"> — entrega {l.itemRetirado.codigoInterno} para baja</span>}
                  {l.observacion && <span className="text-stone-500"> ({l.observacion})</span>}
                </li>
              ))}
            </ul>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
