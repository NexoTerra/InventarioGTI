/** Consultas de lectura: alertas, existencias y estado de taladros. */
import { prisma } from "@/lib/db";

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
