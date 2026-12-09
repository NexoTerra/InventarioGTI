import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { codigoMovimiento } from "@/lib/codigos";
import { ESTADO_ITEM, Etiqueta, TIPO_MOVIMIENTO, Tarjeta, Vacio, soloFecha } from "@/components/ui";
import { Barras, Qr } from "@/components/codigo";
import { Icono } from "@/components/iconos";

const CORTE: Record<string, string> = { BROCA: "Broca", ZAPATA: "Zapata", ESCARIADOR: "Escariador" };

/** Ficha de una unidad con número interno (broca, zapata, escariador u otra herramienta serializada). */
export default async function Unidad({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await prisma.item.findUnique({
    where: { id },
    include: { articulo: { include: { categoria: true } }, ubicacion: true },
  });
  if (!u) notFound();
  if (u.articulo.tipoControl === "ACTIVO_MAYOR") redirect(`/equipos/${u.id}`);
  const lineas = await prisma.movimientoLinea.findMany({
    where: { OR: [{ itemId: id }, { itemRetiradoId: id }] },
    include: { movimiento: { include: { origen: true, destino: true } } },
    orderBy: { movimiento: { consecutivo: "desc" } },
  });
  const e = ESTADO_ITEM[u.estado];
  const datos: [string, React.ReactNode][] = [
    ["Artículo", <Link key="a" href={`/articulos/${u.articuloId}`} className="text-marca hover:underline">{u.articulo.nombre}</Link>],
    ["Categoría", u.articulo.categoria.nombre],
    ["Serial de fábrica", u.serialFabricante ?? <span className="text-amber-700">Por verificar</span>],
    ...(u.tipoCorte ? ([["Tipo / línea", `${CORTE[u.tipoCorte]} ${u.linea ?? ""}`]] as [string, string][]) : []),
    ["Ubicación", u.ubicacion.taladroId ? <Link key="u" href={`/taladros/${u.ubicacion.taladroId}`} className="text-marca hover:underline">{u.ubicacion.nombre}</Link> : u.ubicacion.nombre],
    ...(u.marca ? ([["Marca", u.marca]] as [string, string][]) : []),
    ...(u.modelo ? ([["Modelo", u.modelo]] as [string, string][]) : []),
    ["Ingresó", soloFecha(u.fechaIngreso)],
  ];
  return (
    <>
      <Link href={`/articulos/${u.articuloId}`} className="mb-3 inline-flex items-center gap-1 text-sm text-tenue hover:text-tinta">
        <Icono nombre="izquierda" className="h-4 w-4" />
        {u.articulo.nombre}
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-mono text-2xl font-semibold text-tinta md:text-[1.75rem]">{u.codigoInterno}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
            {!u.serialFabricante && <Etiqueta tono="ambar">Serial por verificar</Etiqueta>}
          </div>
          <dl className="mt-4 grid gap-y-1.5 text-sm">
            {datos.map(([k, v]) => (
              <div key={k} className="flex gap-3">
                <dt className="w-36 shrink-0 text-tenue">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {u.notas && <p className="mt-3 max-w-xl rounded-lg bg-lienzo p-3 text-sm">{u.notas}</p>}
          <Link
            href={`/etiquetas?codigo=${encodeURIComponent(u.codigoInterno)}`}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm font-medium hover:bg-lienzo"
          >
            <Icono nombre="qr" className="h-4 w-4" />
            Imprimir etiqueta
          </Link>
        </div>
        <div className="flex w-40 shrink-0 flex-col items-center gap-1.5 rounded-xl border border-borde bg-white p-3">
          <Qr codigo={u.codigoInterno} className="h-28 w-28" />
          <Barras codigo={u.codigoInterno} className="h-8 w-full" />
        </div>
      </div>
      <Tarjeta titulo="Historial de la unidad">
        {lineas.length === 0 ? (
          <Vacio>Sin movimientos</Vacio>
        ) : (
          <ol className="relative ml-2 border-l border-borde">
            {lineas.map((l) => (
              <li key={l.id} className="mb-4 ml-4 last:mb-0">
                <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-superficie bg-marca-claro" aria-hidden="true" />
                <Link href={`/movimientos/${l.movimientoId}`} className="text-sm font-medium hover:underline">
                  {codigoMovimiento(l.movimiento.consecutivo)} · {TIPO_MOVIMIENTO[l.movimiento.tipo]}
                  {l.movimiento.numeroSalida && ` · salida ${l.movimiento.numeroSalida}`}
                  {l.itemRetiradoId === id && " (retirada para baja)"}
                </Link>
                <div className="text-xs text-tenue">
                  {soloFecha(l.movimiento.fecha)} · {l.movimiento.origen?.nombre ?? "—"} → {l.movimiento.destino?.nombre ?? "—"}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Tarjeta>
    </>
  );
}
