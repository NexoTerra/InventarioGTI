import Link from "next/link";
import { prisma } from "@/lib/db";
import { codigoDesdeLectura, codigoMovimiento, consecutivoDeCodigo } from "@/lib/codigos";
import { Titulo, Tarjeta, Vacio, TIPO_MOVIMIENTO, fmt } from "@/components/ui";
import { EtiquetaCodigo } from "@/components/codigo";
import { BotonImprimir } from "@/components/boton-imprimir";
import { Icono } from "@/components/iconos";

type Etq = { codigo: string; titulo: string; detalle?: string | null };
const MAXIMO = 400;

/** Arma la lista de etiquetas según el filtro elegido. */
async function etiquetas(f: { codigo?: string; articulo?: string; ubicacion?: string; categoria?: string; que?: string }): Promise<Etq[]> {
  if (f.codigo) {
    const c = codigoDesdeLectura(f.codigo);
    const consecutivo = consecutivoDeCodigo(c);
    if (consecutivo !== null) {
      const m = await prisma.movimiento.findUnique({ where: { consecutivo }, include: { destino: true } });
      if (m) return [{ codigo: codigoMovimiento(m.consecutivo), titulo: TIPO_MOVIMIENTO[m.tipo], detalle: m.destino?.nombre }];
    }
    const i = await prisma.item.findFirst({ where: { codigoInterno: { equals: c, mode: "insensitive" } }, include: { articulo: true } });
    if (i) return [{ codigo: i.codigoInterno, titulo: i.nombre ?? i.articulo.nombre, detalle: i.serialFabricante ? `S/N ${i.serialFabricante}` : null }];
    const a = await prisma.articulo.findFirst({ where: { codigo: { equals: c, mode: "insensitive" } }, include: { categoria: true } });
    return a ? [{ codigo: a.codigo, titulo: a.nombre, detalle: a.categoria.nombre }] : [];
  }

  const incluirArticulos = f.que !== "unidades";
  const incluirUnidades = f.que !== "articulos";
  const filtroArticulo = {
    activo: true,
    ...(f.articulo ? { id: f.articulo } : {}),
    ...(f.categoria ? { categoriaId: f.categoria } : {}),
  };
  if (!f.articulo && !f.ubicacion && !f.categoria) return [];

  const [articulos, unidades] = await Promise.all([
    incluirArticulos
      ? prisma.articulo.findMany({
          where: {
            ...filtroArticulo,
            serializado: false,
            ...(f.ubicacion ? { saldos: { some: { ubicacionId: f.ubicacion, cantidad: { gt: 0 } } } } : {}),
          },
          include: { categoria: true },
          orderBy: [{ categoria: { nombre: "asc" } }, { nombre: "asc" }],
          take: MAXIMO,
        })
      : [],
    incluirUnidades
      ? prisma.item.findMany({
          where: {
            articulo: filtroArticulo,
            estado: { notIn: ["VENDIDO_CHATARRA"] },
            ...(f.ubicacion ? { ubicacionId: f.ubicacion } : {}),
          },
          include: { articulo: true },
          orderBy: { codigoInterno: "asc" },
          take: MAXIMO,
        })
      : [],
  ]);
  return [
    ...articulos.map((a) => ({ codigo: a.codigo, titulo: a.nombre, detalle: a.categoria.nombre })),
    ...unidades.map((i) => ({ codigo: i.codigoInterno, titulo: i.nombre ?? i.articulo.nombre, detalle: i.serialFabricante ? `S/N ${i.serialFabricante}` : null })),
  ].slice(0, MAXIMO);
}

export default async function Etiquetas({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string; articulo?: string; ubicacion?: string; categoria?: string; que?: string }>;
}) {
  const f = await searchParams;
  const [lista, ubicaciones, categorias, articulo] = await Promise.all([
    etiquetas(f),
    prisma.ubicacion.findMany({ where: { activa: true, tipo: { notIn: ["BAJA", "EXTERNA"] } }, orderBy: [{ tipo: "asc" }, { nombre: "asc" }] }),
    prisma.categoria.findMany({ orderBy: { nombre: "asc" } }),
    f.articulo ? prisma.articulo.findUnique({ where: { id: f.articulo } }) : null,
  ]);
  const campo = "block w-full rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20";

  return (
    <>
      <div className="print:hidden">
        <Titulo
          sub="Cada etiqueta lleva un QR (se abre con la cámara del celular) y un código de barras (para pistola lectora). Tamaño 62 × 40 mm: sirve para hoja adhesiva carta o impresora de etiquetas."
          acciones={lista.length > 0 && <BotonImprimir texto={`Imprimir ${fmt(lista.length)} etiquetas`} />}
        >
          Etiquetas QR
        </Titulo>

        <Tarjeta className="mb-6">
          <form action="/etiquetas" className="grid gap-3 md:grid-cols-[1fr_1fr_12rem_auto] md:items-end">
            <label className="text-sm font-medium text-tinta-suave">
              <span className="mb-1 block">Ubicación</span>
              <select name="ubicacion" defaultValue={f.ubicacion ?? ""} className={campo}>
                <option value="">Todas</option>
                {ubicaciones.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-tinta-suave">
              <span className="mb-1 block">Categoría</span>
              <select name="categoria" defaultValue={f.categoria ?? ""} className={campo}>
                <option value="">Todas</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-tinta-suave">
              <span className="mb-1 block">Qué etiquetar</span>
              <select name="que" defaultValue={f.que ?? ""} className={campo}>
                <option value="">Artículos y unidades</option>
                <option value="articulos">Solo artículos (estantes, cajas)</option>
                <option value="unidades">Solo unidades con número</option>
              </select>
            </label>
            {f.articulo && <input type="hidden" name="articulo" value={f.articulo} />}
            <button className="rounded-lg bg-marca px-5 py-2 text-sm font-medium text-white hover:bg-marca-hover">Ver etiquetas</button>
          </form>
          <form action="/etiquetas" className="mt-3 flex flex-wrap items-center gap-2 border-t border-borde pt-3 text-sm">
            <span className="text-tenue">O una sola, por código:</span>
            <input name="codigo" defaultValue={f.codigo ?? ""} placeholder="BRO-NQ-0001 o MOV-000012" className={`${campo} w-56 uppercase`} />
            <button className="rounded-lg border border-borde-fuerte px-3 py-2 font-medium hover:bg-lienzo">Ver</button>
            {articulo && (
              <span className="ml-auto">
                Filtrando por artículo <strong>{articulo.nombre}</strong> ·{" "}
                <Link href="/etiquetas" className="text-marca underline">
                  quitar
                </Link>
              </span>
            )}
          </form>
        </Tarjeta>

        {lista.length === 0 && (
          <Vacio>
            {f.codigo || f.articulo || f.ubicacion || f.categoria
              ? "No hay elementos con ese filtro."
              : "Elija una ubicación o categoría (por ejemplo, Bodega principal) para generar sus etiquetas."}
          </Vacio>
        )}
        {lista.length === MAXIMO && <p className="mb-3 text-sm text-amber-800">Se muestran las primeras {MAXIMO}. Filtre por categoría para imprimir el resto.</p>}
      </div>

      {lista.length > 0 && (
        <div className="hoja-etiquetas flex flex-wrap gap-[3mm] print:gap-[2mm]">
          {lista.map((e) => (
            <EtiquetaCodigo key={e.codigo} {...e} />
          ))}
        </div>
      )}
      <p className="mt-4 flex items-center gap-1.5 text-xs text-tenue print:hidden">
        <Icono nombre="imprimir" className="h-3.5 w-3.5" />
        Al imprimir: tamaño real (100 %), sin encabezados ni pies de página del navegador.
      </p>
    </>
  );
}
