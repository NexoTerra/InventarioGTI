import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { codigoMovimiento } from "@/lib/codigos";
import { rutaUnidad } from "@/lib/inventario/busqueda";
import { Cifra, ESTADO_ITEM, Etiqueta, TIPO_MOVIMIENTO, Tarjeta, Vacio, fmt, soloFecha } from "@/components/ui";
import { Barras, Qr } from "@/components/codigo";
import { Icono } from "@/components/iconos";

const TIPO_UBICACION: Record<string, string> = { BODEGA: "Bodega", TALLER: "Taller", PROYECTO: "Obra", TALADRO: "Taladro", BAJA: "Chatarra", EXTERNA: "Externo" };

/** Ficha de un artículo: dónde está, cuánto hay, sus unidades y su kárdex. */
export default async function Articulo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await prisma.articulo.findUnique({ where: { id }, include: { categoria: true } });
  if (!a) notFound();
  const [saldos, unidades, lineas] = await Promise.all([
    prisma.saldo.findMany({ where: { articuloId: id, cantidad: { gt: 0 } }, include: { ubicacion: true }, orderBy: { ubicacion: { nombre: "asc" } } }),
    a.serializado
      ? prisma.item.findMany({ where: { articuloId: id, estado: { not: "VENDIDO_CHATARRA" } }, include: { ubicacion: true, articulo: true }, orderBy: { codigoInterno: "asc" } })
      : Promise.resolve([]),
    prisma.movimientoLinea.findMany({
      where: { articuloId: id },
      include: { movimiento: { include: { origen: true, destino: true } }, item: true },
      orderBy: { movimiento: { consecutivo: "desc" } },
      take: 40,
    }),
  ]);
  const vivos = saldos.filter((s) => !["BAJA", "EXTERNA"].includes(s.ubicacion.tipo));
  const total = a.serializado ? unidades.filter((u) => u.estado !== "BAJA_PENDIENTE_VENTA").length : vivos.reduce((n, s) => n + Number(s.cantidad), 0);
  const enBodega = a.serializado
    ? unidades.filter((u) => u.ubicacion.tipo === "BODEGA" && u.estado !== "BAJA_PENDIENTE_VENTA").length
    : vivos.filter((s) => s.ubicacion.tipo === "BODEGA").reduce((n, s) => n + Number(s.cantidad), 0);
  const minimo = a.stockMinimo === null ? null : Number(a.stockMinimo);
  const ubicaciones = a.serializado
    ? [...Map.groupBy(unidades.filter((u) => u.estado !== "BAJA_PENDIENTE_VENTA"), (u) => u.ubicacionId).values()].map((us) => ({ ubicacion: us[0].ubicacion, cantidad: us.length }))
    : vivos.map((s) => ({ ubicacion: s.ubicacion, cantidad: Number(s.cantidad) }));

  return (
    <>
      <Link href="/inventario" className="mb-3 inline-flex items-center gap-1 text-sm text-tenue hover:text-tinta">
        <Icono nombre="izquierda" className="h-4 w-4" />
        Existencias
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="font-mono text-sm text-tenue">{a.codigo}</div>
          <h1 className="font-display text-2xl font-semibold text-tinta md:text-[1.75rem]">{a.nombre}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-tenue">
            <Etiqueta>{a.categoria.nombre}</Etiqueta>
            <span>Unidad: {a.unidad}</span>
            {a.serializado && <Etiqueta tono="azul">Control por unidad</Etiqueta>}
            {!a.activo && <Etiqueta tono="rojo">Inactivo</Etiqueta>}
          </div>
          {a.descripcion && <p className="mt-2 max-w-2xl text-sm text-tinta-suave">{a.descripcion}</p>}
          <Link
            href={`/etiquetas?articulo=${a.id}`}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm font-medium hover:bg-lienzo"
          >
            <Icono nombre="qr" className="h-4 w-4" />
            {a.serializado ? "Etiquetas de todas sus unidades" : "Imprimir etiqueta"}
          </Link>
        </div>
        <div className="flex w-40 shrink-0 flex-col items-center gap-1.5 rounded-xl border border-borde bg-white p-3">
          <Qr codigo={a.codigo} className="h-28 w-28" />
          <Barras codigo={a.codigo} className="h-8 w-full" />
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Cifra etiqueta="Total en operación" valor={fmt(total)} detalle={a.unidad} />
        <Cifra etiqueta="En bodega" valor={fmt(enBodega)} detalle={minimo !== null && enBodega <= minimo ? <span className="text-red-700">Bajo el mínimo ({fmt(minimo)})</span> : undefined} />
        <Cifra etiqueta="En campo" valor={fmt(total - enBodega)} />
        <Cifra etiqueta="Stock mínimo" valor={minimo === null ? "—" : fmt(minimo)} detalle={minimo === null ? "No se vigila" : undefined} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta titulo="Dónde está">
          {ubicaciones.length === 0 ? (
            <Vacio>Sin existencias</Vacio>
          ) : (
            <ul className="divide-y divide-borde text-sm">
              {ubicaciones.map(({ ubicacion: u, cantidad }) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="flex items-center gap-2">
                    <Etiqueta>{TIPO_UBICACION[u.tipo]}</Etiqueta>
                    {u.taladroId ? (
                      <Link href={`/taladros/${u.taladroId}`} className="text-marca hover:underline">
                        {u.nombre}
                      </Link>
                    ) : (
                      u.nombre
                    )}
                  </span>
                  <span className="tabular-nums font-medium">
                    {fmt(cantidad)} {a.unidad}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        {a.serializado && (
          <Tarjeta titulo={`Unidades (${unidades.length})`}>
            {unidades.length === 0 ? (
              <Vacio>Sin unidades</Vacio>
            ) : (
              <ul className="max-h-96 divide-y divide-borde overflow-y-auto text-sm">
                {unidades.map((u) => (
                  <li key={u.id}>
                    <Link href={rutaUnidad(u)} className="flex items-center justify-between gap-3 py-2 hover:bg-lienzo">
                      <span>
                        <span className="font-mono font-medium text-marca">{u.codigoInterno}</span>
                        <span className="ml-2 text-xs text-tenue">{u.serialFabricante ? `S/N ${u.serialFabricante}` : "serial por verificar"} · {u.ubicacion.nombre}</span>
                      </span>
                      <Etiqueta tono={ESTADO_ITEM[u.estado].tono}>{ESTADO_ITEM[u.estado].texto}</Etiqueta>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        )}

        <Tarjeta titulo="Kárdex del artículo" className={a.serializado ? "lg:col-span-2" : ""}>
          {lineas.length === 0 ? (
            <Vacio>Sin movimientos</Vacio>
          ) : (
            <ul className="divide-y divide-borde text-sm">
              {lineas.map((l) => (
                <li key={l.id}>
                  <Link href={`/movimientos/${l.movimientoId}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 py-2 hover:bg-lienzo">
                    <span>
                      <span className="font-mono text-xs text-marca">{codigoMovimiento(l.movimiento.consecutivo)}</span>{" "}
                      {TIPO_MOVIMIENTO[l.movimiento.tipo]}
                      {l.movimiento.numeroSalida && ` · salida ${l.movimiento.numeroSalida}`}
                      <span className="block text-xs text-tenue">
                        {soloFecha(l.movimiento.fecha)} · {l.movimiento.origen?.nombre ?? "—"} → {l.movimiento.destino?.nombre ?? "(consumo)"}
                      </span>
                    </span>
                    <span className="tabular-nums">{l.item ? l.item.codigoInterno : `${fmt(Number(l.cantidad))} ${a.unidad}`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </>
  );
}
