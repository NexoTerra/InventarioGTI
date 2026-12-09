import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { codigoMovimiento } from "@/lib/codigos";
import { rutaUnidad } from "@/lib/inventario/busqueda";
import { EncabezadoGTI, Etiqueta, TIPO_MOVIMIENTO, Tarjeta, dia, fecha, fmt } from "@/components/ui";
import { Barras, Qr } from "@/components/codigo";
import { BotonImprimir } from "@/components/boton-imprimir";
import { Icono } from "@/components/iconos";

const ES_SALIDA = ["DESPACHO", "DESPACHO_DIRECTO", "TRASLADO", "DEVOLUCION"];

/** Remisión de un movimiento: con QR y código de barras para verificarla al escanearla en bodega u obra. */
export default async function Remision({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await prisma.movimiento.findUnique({
    where: { id },
    include: {
      origen: true,
      destino: true,
      proyecto: true,
      proveedor: true,
      registradoPor: true,
      documentos: true,
      lineas: { include: { articulo: { include: { categoria: true } }, item: { include: { articulo: true } }, itemRetirado: true } },
    },
  });
  if (!m) notFound();
  const codigo = codigoMovimiento(m.consecutivo);
  const lineas = [...m.lineas].sort(
    (a, b) => a.articulo.categoria.nombre.localeCompare(b.articulo.categoria.nombre, "es") || a.articulo.nombre.localeCompare(b.articulo.nombre, "es", { numeric: true }),
  );
  const unidades = lineas.reduce((n, l) => n + Number(l.cantidad), 0);
  const titulo = ES_SALIDA.includes(m.tipo) ? "REMISIÓN DE SALIDA DE BODEGA" : `COMPROBANTE DE ${TIPO_MOVIMIENTO[m.tipo].toUpperCase()}`;

  const datos: [string, React.ReactNode][] = [
    ["Tipo", TIPO_MOVIMIENTO[m.tipo]],
    ["Fecha", fecha(m.fecha)],
    ["Origen", m.origen?.nombre ?? m.proveedor?.nombre ?? "—"],
    ["Destino", m.destino?.nombre ?? "(consumo)"],
    ...(m.proyecto ? ([["Obra", `${m.proyecto.codigo} · ${m.proyecto.nombre}`]] as [string, string][]) : []),
    ...(m.numeroSalida ? ([["Salida en papel", m.numeroSalida]] as [string, string][]) : []),
    ...(m.responsableRecibe ? ([["Recibe", m.responsableRecibe]] as [string, string][]) : []),
    ...(m.retornoEstimado ? ([["Retorno estimado", dia(m.retornoEstimado)]] as [string, string][]) : []),
    ...(m.numeroFactura ? ([["Factura", m.numeroFactura]] as [string, string][]) : []),
    ["Registró", m.registradoPor.nombre],
    ...(m.confirmadoPorNombre ? ([["Confirmó en campo", m.confirmadoPorNombre]] as [string, string][]) : []),
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/movimientos" className="inline-flex items-center gap-1 text-sm text-tenue hover:text-tinta">
          <Icono nombre="izquierda" className="h-4 w-4" />
          Movimientos
        </Link>
        <BotonImprimir texto="Imprimir remisión" />
      </div>

      <Tarjeta className="md:p-8">
        <EncabezadoGTI subtitulo={titulo} codigo={codigo} />

        <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold">{codigo}</h1>
              {m.numeroSalida && <Etiqueta tono="verde">Salida {m.numeroSalida}</Etiqueta>}
              {m.estado === "PENDIENTE_CONFIRMACION" && <Etiqueta tono="ambar">Esperando confirmación en campo</Etiqueta>}
              {m.estado === "ANULADO" && <Etiqueta tono="rojo">Anulado</Etiqueta>}
            </div>
            <dl className="mt-3 grid gap-x-8 gap-y-1.5 text-sm xl:grid-cols-2 print:grid-cols-2">
              {datos.map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="w-36 shrink-0 text-tenue">{k}</dt>
                  <dd className="min-w-0 font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {m.observaciones && <p className="mt-3 rounded-lg bg-lienzo p-3 text-sm">{m.observaciones}</p>}
          </div>
          <div className="flex w-44 shrink-0 flex-col items-center gap-2 text-center">
            <Qr codigo={codigo} className="h-32 w-32" />
            <Barras codigo={codigo} className="h-10 w-full" />
            <span className="text-[11px] text-tenue">Escanee para abrir esta remisión</span>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-lienzo text-left text-xs uppercase text-tenue print:[print-color-adjust:exact]">
                <th className="border border-borde px-2 py-1.5">#</th>
                <th className="border border-borde px-2 py-1.5">Código</th>
                <th className="border border-borde px-2 py-1.5">Descripción</th>
                <th className="border border-borde px-2 py-1.5">Categoría</th>
                <th className="border border-borde px-2 py-1.5 text-right">Cant.</th>
                <th className="border border-borde px-2 py-1.5 text-center">Revisado</th>
              </tr>
            </thead>
            <tbody>
              {lineas.map((l, i) => (
                <tr key={l.id} className="break-inside-avoid">
                  <td className="border border-borde px-2 py-1 text-tenue tabular-nums">{i + 1}</td>
                  <td className="border border-borde px-2 py-1 font-mono text-xs">
                    {l.item ? (
                      <Link href={rutaUnidad(l.item)} className="text-marca hover:underline print:text-tinta">
                        {l.item.codigoInterno}
                      </Link>
                    ) : (
                      <Link href={`/articulos/${l.articuloId}`} className="hover:underline">
                        {l.articulo.codigo}
                      </Link>
                    )}
                  </td>
                  <td className="border border-borde px-2 py-1">
                    {l.item?.nombre ?? l.articulo.nombre}
                    {l.item?.serialFabricante && <span className="text-tenue"> · S/N {l.item.serialFabricante}</span>}
                    {l.itemRetirado && <span className="text-red-700"> — entrega {l.itemRetirado.codigoInterno} para baja</span>}
                    {l.observacion && <span className="text-tenue"> ({l.observacion})</span>}
                  </td>
                  <td className="border border-borde px-2 py-1 text-xs text-tenue">{l.articulo.categoria.nombre}</td>
                  <td className="border border-borde px-2 py-1 text-right tabular-nums">
                    {fmt(Number(l.cantidad))} {l.articulo.unidad}
                  </td>
                  <td className="border border-borde px-2 py-1 text-center">☐</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-medium">
                <td colSpan={4} className="border border-borde px-2 py-1.5 text-right">
                  {lineas.length} renglones · total unidades
                </td>
                <td className="border border-borde px-2 py-1.5 text-right tabular-nums">{fmt(unidades)}</td>
                <td className="border border-borde" />
              </tr>
            </tfoot>
          </table>
        </div>

        {m.documentos.length > 0 && (
          <div className="mt-4 text-sm print:hidden">
            <span className="text-tenue">Soportes: </span>
            {m.documentos.map((d) => (
              <a key={d.id} href={d.archivoUrl} target="_blank" rel="noreferrer" className="mr-3 text-marca underline">
                {d.titulo}
              </a>
            ))}
          </div>
        )}

        <div className="mt-14 grid grid-cols-3 gap-8 text-center text-xs">
          {["Entregado por (almacén)", "Recibido por (responsable en obra)", "Transportado / verificado por"].map((r) => (
            <div key={r} className="border-t border-tinta pt-1">
              {r}
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-[11px] text-tenue">Geotech Ingeniería S.A.S. — InventarioGTI · {codigo}</p>
      </Tarjeta>
    </>
  );
}
