/** Consultas de lectura: alertas, existencias y estado de taladros. */
import { prisma } from "@/lib/db";
import { TIPOS_PERFORACION } from "./fichas";

/** Alerta de stock mínimo: valor por defecto cuando el artículo no tiene uno propio. */
export const STOCK_MINIMO_POR_DEFECTO = 2;

/**
 * Artículos por cantidad cuyo total en bodegas está en o por debajo de su stock mínimo.
 * Solo se vigilan los que tienen stock mínimo definido (insumos, aditivos, grasas, aceites, cemento...).
 */
export async function alertasStockMinimo() {
  const filas = await prisma.$queryRaw<
    { id: string; codigo: string; nombre: string; unidad: string; stockMinimo: string; enBodega: string }[]
  >`
    SELECT a."id", a."codigo", a."nombre", a."unidad",
           a."stockMinimo"::text AS "stockMinimo",
           COALESCE(SUM(s."cantidad") FILTER (WHERE u."tipo" = 'BODEGA'), 0)::text AS "enBodega"
      FROM "Articulo" a
      LEFT JOIN "Saldo" s ON s."articuloId" = a."id"
      LEFT JOIN "Ubicacion" u ON u."id" = s."ubicacionId"
     WHERE a."activo" AND NOT a."serializado" AND a."stockMinimo" IS NOT NULL
     GROUP BY a."id"
    HAVING COALESCE(SUM(s."cantidad") FILTER (WHERE u."tipo" = 'BODEGA'), 0) <= a."stockMinimo"
     ORDER BY a."nombre"`;
  return filas.map((f) => ({ ...f, stockMinimo: Number(f.stockMinimo), enBodega: Number(f.enBodega) }));
}

const TIPOS_CORTE = ["BROCA", "ZAPATA", "ESCARIADOR"] as const;

/** Estado de cada taladro: dónde está y cuántas herramientas de corte tiene por línea (x/2). */
export async function estadoTaladros() {
  const taladros = await prisma.item.findMany({
    where: { articulo: { tipoActivo: { in: TIPOS_PERFORACION } } },
    include: { ubicacion: { include: { proyecto: true } }, ubicacionPropia: true },
    orderBy: { codigoInterno: "asc" },
  });
  return Promise.all(
    taladros.map(async (t) => {
      const ub = t.ubicacionPropia!;
      const [herramientas, saldos] = await Promise.all([
        prisma.item.findMany({ where: { ubicacionId: ub.id, tipoCorte: { not: null } }, orderBy: { codigoInterno: "asc" } }),
        prisma.saldo.findMany({ where: { ubicacionId: ub.id, cantidad: { gt: 0 } }, include: { articulo: true } }),
      ]);
      const ultimaSalida = await prisma.movimiento.findFirst({
        where: { destinoId: ub.id, numeroSalida: { not: null }, estado: "CONFIRMADO" },
        orderBy: [{ fecha: "desc" }, { consecutivo: "desc" }],
        include: { proyecto: true },
      });
      const porLinea = t.lineasHabilitadas.map((linea) => ({
        linea,
        tipos: TIPOS_CORTE.map((tipo) => ({
          tipo,
          items: herramientas.filter((h) => h.linea === linea && h.tipoCorte === tipo),
        })),
      }));
      return { taladro: t, ubicacionTaladroId: ub.id, porLinea, saldos, ultimaSalida };
    }),
  );
}

/** Todo lo que lleva un taladro o trípode: dotación por cantidad, unidades serializadas y sus salidas. */
export async function detalleTaladro(itemId: string) {
  const t = await prisma.item.findUnique({
    where: { id: itemId },
    include: { articulo: true, ubicacion: { include: { proyecto: true } }, ubicacionPropia: true },
  });
  if (!t?.ubicacionPropia || !TIPOS_PERFORACION.includes(t.articulo.tipoActivo!)) return null;
  const ub = t.ubicacionPropia;
  const [saldos, unidades, salidas] = await Promise.all([
    prisma.saldo.findMany({
      where: { ubicacionId: ub.id, cantidad: { gt: 0 } },
      include: { articulo: { include: { categoria: true } } },
    }),
    prisma.item.findMany({ where: { ubicacionId: ub.id }, include: { articulo: true }, orderBy: { codigoInterno: "asc" } }),
    prisma.movimiento.findMany({
      where: { OR: [{ destinoId: ub.id }, { lineas: { some: { itemId: t.id } } }], estado: "CONFIRMADO" },
      include: { origen: true, destino: true, proyecto: true, registradoPor: true, _count: { select: { lineas: true } } },
      orderBy: [{ fecha: "desc" }, { consecutivo: "desc" }],
      take: 30,
    }),
  ]);
  const dotacion = saldos
    .map((s) => ({
      articuloId: s.articuloId,
      codigo: s.articulo.codigo,
      nombre: s.articulo.nombre,
      categoria: s.articulo.categoria.nombre,
      unidad: s.articulo.unidad,
      cantidad: Number(s.cantidad),
    }))
    .sort((a, b) => a.categoria.localeCompare(b.categoria, "es") || a.nombre.localeCompare(b.nombre, "es", { numeric: true }));
  return { taladro: t, ubicacionTaladroId: ub.id, dotacion, unidades, salidas };
}

/** Existencias por cantidad agrupadas por artículo, con desglose por ubicación. */
export async function existenciasPorCantidad() {
  const saldos = await prisma.saldo.findMany({
    where: { cantidad: { gt: 0 }, ubicacion: { tipo: { notIn: ["BAJA", "EXTERNA"] } } },
    include: { articulo: { include: { categoria: true } }, ubicacion: true },
    orderBy: [{ articulo: { nombre: "asc" } }],
  });
  const articulos = await prisma.articulo.findMany({
    where: { activo: true, serializado: false },
    include: { categoria: true },
    orderBy: [{ categoria: { nombre: "asc" } }, { nombre: "asc" }],
  });
  return articulos.map((a) => {
    const propios = saldos.filter((s) => s.articuloId === a.id);
    const enBodega = propios.filter((s) => s.ubicacion.tipo === "BODEGA").reduce((n, s) => n + Number(s.cantidad), 0);
    const total = propios.reduce((n, s) => n + Number(s.cantidad), 0);
    const minimo = a.stockMinimo === null ? null : Number(a.stockMinimo);
    return {
      articulo: a,
      enBodega,
      total,
      bajoMinimo: minimo !== null && enBodega <= minimo,
      ubicaciones: propios.map((s) => ({ nombre: s.ubicacion.nombre, tipo: s.ubicacion.tipo, cantidad: Number(s.cantidad) })),
    };
  });
}

/** Ítems serializados (activos y herramientas) con su ubicación. */
export async function listarItems(filtro: { soloActivos?: boolean; soloCorte?: boolean } = {}) {
  return prisma.item.findMany({
    where: {
      ...(filtro.soloActivos ? { articulo: { tipoControl: "ACTIVO_MAYOR" } } : {}),
      ...(filtro.soloCorte ? { tipoCorte: { not: null } } : {}),
      estado: { not: "VENDIDO_CHATARRA" },
    },
    include: { articulo: true, ubicacion: true, _count: { select: { documentos: true } } },
    orderBy: { codigoInterno: "asc" },
  });
}

/** Pendientes para el tablero de inicio. */
export async function pendientes() {
  const [despachosDirectos, chatarraEnCampo, chatarraEnBodega, alertas, notificacionesPendientes] = await Promise.all([
    prisma.movimiento.findMany({
      where: { tipo: "DESPACHO_DIRECTO", estado: "PENDIENTE_CONFIRMACION" },
      include: { destino: true, proveedor: true },
      orderBy: { fecha: "desc" },
    }),
    prisma.item.findMany({ where: { estado: "BAJA_PENDIENTE_VENTA", recibidoEnBodega: false }, include: { articulo: true } }),
    prisma.item.count({ where: { estado: "BAJA_PENDIENTE_VENTA", recibidoEnBodega: true } }),
    alertasStockMinimo(),
    prisma.notificacion.count({ where: { estado: "PENDIENTE" } }),
  ]);
  return { despachosDirectos, chatarraEnCampo, chatarraEnBodega, alertas, notificacionesPendientes };
}

/** Últimos movimientos (kárdex general). */
export async function ultimosMovimientos(limite = 50) {
  return prisma.movimiento.findMany({
    take: limite,
    orderBy: { consecutivo: "desc" },
    include: {
      origen: true,
      destino: true,
      proveedor: true,
      registradoPor: true,
      lineas: { include: { articulo: true, item: true, itemRetirado: true } },
    },
  });
}

/** Todo lo que necesitan los formularios de movimientos, en una sola consulta. */
export async function datosFormularioMovimientos() {
  const [ubicaciones, saldos, items, articulos, proveedores] = await Promise.all([
    prisma.ubicacion.findMany({
      where: { activa: true, tipo: { notIn: ["BAJA", "EXTERNA"] } },
      include: { taladro: true },
      orderBy: [{ tipo: "asc" }, { nombre: "asc" }],
    }),
    prisma.saldo.findMany({ where: { cantidad: { gt: 0 } }, include: { articulo: true } }),
    prisma.item.findMany({
      where: { estado: { notIn: ["BAJA_PENDIENTE_VENTA", "VENDIDO_CHATARRA"] } },
      include: { articulo: true },
      orderBy: { codigoInterno: "asc" },
    }),
    prisma.articulo.findMany({ where: { activo: true }, include: { categoria: true }, orderBy: [{ categoria: { nombre: "asc" } }, { nombre: "asc" }] }),
    prisma.proveedor.findMany({ orderBy: { nombre: "asc" } }),
  ]);
  return {
    ubicaciones: ubicaciones.map((u) => ({
      id: u.id,
      tipo: u.tipo,
      nombre: u.nombre,
      lineasTaladro: u.taladro?.lineasHabilitadas ?? [],
    })),
    saldos: saldos.map((s) => ({
      ubicacionId: s.ubicacionId,
      articuloId: s.articuloId,
      nombre: s.articulo.nombre,
      unidad: s.articulo.unidad,
      cantidad: Number(s.cantidad),
    })),
    items: items.map((i) => ({
      id: i.id,
      ubicacionId: i.ubicacionId,
      codigoInterno: i.codigoInterno,
      nombre: i.nombre ?? i.articulo.nombre,
      serial: i.serialFabricante,
      tipoCorte: i.tipoCorte,
      linea: i.linea,
    })),
    articulos: articulos.map((a) => ({
      id: a.id,
      codigo: a.codigo,
      nombre: a.nombre,
      categoria: a.categoria.nombre,
      unidad: a.unidad,
      serializado: a.serializado,
      tipoCorte: a.tipoCorte,
      tipoControl: a.tipoControl,
    })),
    proveedores: proveedores.map((p) => ({ id: p.id, nombre: p.nombre })),
  };
}
export type DatosFormulario = Awaited<ReturnType<typeof datosFormularioMovimientos>>;
