import { ultimosMovimientos } from "@/lib/inventario/consultas";
import { Etiqueta, TIPO_MOVIMIENTO, Tarjeta, Titulo, Vacio, fecha, fmt, dia } from "@/components/ui";
import { Icono } from "@/components/iconos";
import Link from "next/link";
import { codigoMovimiento } from "@/lib/codigos";

/** Movimientos con más renglones que esto muestran el detalle plegado. */
const RENGLONES_VISIBLES = 8;

export default async function Movimientos() {
  const movs = await ultimosMovimientos(100);
  return (
    <>
      <Titulo sub="Kárdex: toda entrada, salida, traslado, baja y ajuste queda registrada aquí.">Movimientos</Titulo>
      {movs.length === 0 && <Vacio>Aún no hay movimientos</Vacio>}
      <div className="grid gap-3">
        {movs.map((m) => {
          const renglones = m.lineas.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 border-b border-borde py-1 last:border-0">
              <span>
                {l.articulo.nombre}
                {l.itemRetirado && <span className="text-red-700"> — entrega {l.itemRetirado.codigoInterno} para baja</span>}
                {l.observacion && <span className="text-tenue"> ({l.observacion})</span>}
              </span>
              <span className="whitespace-nowrap tabular-nums text-tinta-suave">
                {l.item ? l.item.codigoInterno : `${fmt(Number(l.cantidad))} ${l.articulo.unidad}`}
              </span>
            </li>
          ));
          const unidades = m.lineas.reduce((n, l) => n + Number(l.cantidad), 0);
          return (
            <Tarjeta key={m.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  <Link href={`/movimientos/${m.id}`} className="hover:underline">
                    <span className="font-mono text-sm text-marca">{codigoMovimiento(m.consecutivo)}</span> · {TIPO_MOVIMIENTO[m.tipo]}
                  </Link>
                  {m.numeroSalida && <Etiqueta tono="verde">Salida {m.numeroSalida}</Etiqueta>}
                  {m.estado === "PENDIENTE_CONFIRMACION" && <Etiqueta tono="ambar">Esperando confirmación en campo</Etiqueta>}
                </div>
                <div className="flex items-center gap-3 text-xs text-tenue">
                  <span>
                    {fecha(m.fecha)} · {m.registradoPor.nombre}
                    {m.confirmadoPorNombre && ` · confirmó ${m.confirmadoPorNombre}`}
                  </span>
                  <Link
                    href={`/movimientos/${m.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-borde px-2 py-1 font-medium text-tinta-suave hover:bg-lienzo"
                    title="Remisión con QR para imprimir"
                  >
                    <Icono nombre="qr" className="h-3.5 w-3.5" />
                    Remisión
                  </Link>
                </div>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-1 text-sm text-tinta-suave">
                <span>{m.origen?.nombre ?? m.proveedor?.nombre ?? "—"}</span>
                <Icono nombre="derecha" className="h-3.5 w-3.5 text-tenue" />
                <span>{m.destino?.nombre ?? "(consumo)"}</span>
              </p>
              {(m.responsableRecibe || m.retornoEstimado) && (
                <p className="mt-0.5 text-xs text-tenue">
                  {m.responsableRecibe && `Recibe: ${m.responsableRecibe}`}
                  {m.responsableRecibe && m.retornoEstimado && " · "}
                  {m.retornoEstimado && `Retorno estimado: ${dia(m.retornoEstimado)}`}
                </p>
              )}
              {m.observaciones && <p className="mt-0.5 text-xs text-tenue">{m.observaciones}</p>}
              {m.lineas.length <= RENGLONES_VISIBLES ? (
                <ul className="mt-2 text-sm">{renglones}</ul>
              ) : (
                <details className="group mt-2">
                  <summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium text-marca hover:underline">
                    <Icono nombre="derecha" className="h-4 w-4 transition-transform group-open:rotate-90" />
                    {m.lineas.length} renglones · {fmt(unidades)} unidades
                  </summary>
                  <ul className="mt-2 text-sm">{renglones}</ul>
                </details>
              )}
            </Tarjeta>
          );
        })}
      </div>
    </>
  );
}
