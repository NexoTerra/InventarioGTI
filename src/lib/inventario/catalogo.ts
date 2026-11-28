/** Catálogo de artículos. */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { STOCK_MINIMO_POR_DEFECTO } from "./consultas";

/**
 * Crea un artículo. Insumos (aditivos, grasas, aceites, cemento, bentonita, polímeros...) y
 * repuestos quedan vigilados con stock mínimo de 2 unidades salvo que se indique otro valor.
 */
export async function crearArticulo(data: Prisma.ArticuloUncheckedCreateInput) {
  const vigilado = data.tipoControl === "INSUMO" || data.tipoControl === "REPUESTO";
  return prisma.articulo.create({
    data: { ...data, stockMinimo: data.stockMinimo ?? (vigilado ? STOCK_MINIMO_POR_DEFECTO : undefined) },
  });
}
