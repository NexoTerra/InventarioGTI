/** Búsqueda general y resolución de códigos escaneados (QR o pistola lectora). */
import { prisma } from "@/lib/db";
import { codigoDesdeLectura, consecutivoDeCodigo } from "@/lib/codigos";

/** Ruta de la ficha de una unidad: los equipos mayores tienen hoja de vida; el resto, ficha de unidad. */
export const rutaUnidad = (i: { id: string; articulo: { tipoControl: string } }) =>
  i.articulo.tipoControl === "ACTIVO_MAYOR" ? `/equipos/${i.id}` : `/unidades/${i.id}`;

/** Lleva un código leído a la pantalla que le corresponde, o null si no existe. */
export async function resolverCodigo(lectura: string): Promise<string | null> {
  const codigo = codigoDesdeLectura(lectura);
  if (!codigo) return null;

  const consecutivo = consecutivoDeCodigo(codigo);
  if (consecutivo !== null) {
    const m = await prisma.movimiento.findUnique({ where: { consecutivo }, select: { id: true } });
    if (m) return `/movimientos/${m.id}`;
  }
  const [item, articulo, salida] = await Promise.all([
    prisma.item.findFirst({ where: { codigoInterno: { equals: codigo, mode: "insensitive" } }, include: { articulo: true } }),
    prisma.articulo.findFirst({ where: { codigo: { equals: codigo, mode: "insensitive" } }, select: { id: true } }),
    prisma.movimiento.findFirst({ where: { numeroSalida: { equals: codigo, mode: "insensitive" } }, select: { id: true } }),
  ]);
  if (item) return rutaUnidad(item);
  if (articulo) return `/articulos/${articulo.id}`;
  if (salida) return `/movimientos/${salida.id}`;
  // Serial de fábrica: también se puede escanear la placa del fabricante.
  const porSerial = await prisma.item.findFirst({ where: { serialFabricante: { equals: codigo, mode: "insensitive" } }, include: { articulo: true } });
  return porSerial ? rutaUnidad(porSerial) : null;
}

/** Búsqueda por texto en artículos, unidades, movimientos y proyectos. */
export async function buscar(texto: string) {
  const q = texto.trim();
  if (q.length < 2) return null;
  const c = { contains: q, mode: "insensitive" as const };
  const consecutivo = consecutivoDeCodigo(codigoDesdeLectura(q)) ?? (/^\d+$/.test(q) ? Number(q) : null);
  const [articulos, unidades, movimientos, proyectos] = await Promise.all([
    prisma.articulo.findMany({
      where: { activo: true, OR: [{ codigo: c }, { nombre: c }, { descripcion: c }] },
      include: { categoria: true },
      orderBy: { nombre: "asc" },
      take: 40,
    }),
    prisma.item.findMany({
      where: { estado: { not: "VENDIDO_CHATARRA" }, OR: [{ codigoInterno: c }, { nombre: c }, { serialFabricante: c }, { marca: c }, { modelo: c }] },
      include: { articulo: true, ubicacion: true },
      orderBy: { codigoInterno: "asc" },
      take: 40,
    }),
    prisma.movimiento.findMany({
      where: {
        OR: [
          ...(consecutivo !== null ? [{ consecutivo }] : []),
          { numeroSalida: c },
          { numeroFactura: c },
          { responsableRecibe: c },
          { observaciones: c },
        ],
      },
      include: { origen: true, destino: true },
      orderBy: { consecutivo: "desc" },
      take: 20,
    }),
    prisma.proyecto.findMany({ where: { OR: [{ codigo: c }, { nombre: c }, { cliente: c }, { municipio: c }] }, take: 10 }),
  ]);
  return { articulos, unidades, movimientos, proyectos, total: articulos.length + unidades.length + movimientos.length + proyectos.length };
}
