/** Catálogo de artículos. */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { STOCK_MINIMO_POR_DEFECTO } from "./consultas";
import { ErrorNegocio } from "./errores";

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

/** Crea un proyecto con su frente de obra (ubicación a la que se despacha). */
export async function crearProyecto(p: { codigo: string; nombre: string; cliente?: string; municipio?: string }) {
  const codigo = p.codigo.trim().toUpperCase();
  if (!codigo || !p.nombre.trim()) throw new ErrorNegocio("DATOS_INVALIDOS", "Código y nombre son obligatorios");
  if (await prisma.proyecto.findUnique({ where: { codigo } })) throw new ErrorNegocio("DATOS_INVALIDOS", `Ya existe el proyecto ${codigo}`);
  return prisma.$transaction(async (tx) => {
    const proyecto = await tx.proyecto.create({
      data: { codigo, nombre: p.nombre.trim(), cliente: p.cliente?.trim() || null, municipio: p.municipio?.trim() || null, fechaInicio: new Date() },
    });
    await tx.ubicacion.create({ data: { tipo: "PROYECTO", nombre: `${codigo} · ${proyecto.nombre}`, proyectoId: proyecto.id } });
    return proyecto;
  });
}

/** Cierra un proyecto: deja de aparecer como destino. Debe estar vacío. */
export async function cerrarProyecto(proyectoId: string) {
  const ubs = await prisma.ubicacion.findMany({ where: { proyectoId } });
  const ids = ubs.map((u) => u.id);
  const [items, saldos] = await Promise.all([
    prisma.item.count({ where: { ubicacionId: { in: ids } } }),
    prisma.saldo.count({ where: { ubicacionId: { in: ids }, cantidad: { gt: 0 } } }),
  ]);
  if (items + saldos > 0) throw new ErrorNegocio("DATOS_INVALIDOS", "El proyecto aún tiene equipos o materiales: devuélvalos antes de cerrarlo");
  await prisma.$transaction([
    prisma.proyecto.update({ where: { id: proyectoId }, data: { activo: false, fechaFin: new Date() } }),
    prisma.ubicacion.updateMany({ where: { proyectoId }, data: { activa: false } }),
  ]);
}

export async function crearProveedor(p: { nombre: string; nit?: string }) {
  const nombre = p.nombre.trim();
  if (!nombre) throw new ErrorNegocio("DATOS_INVALIDOS", "Nombre del proveedor obligatorio");
  const existente = await prisma.proveedor.findFirst({ where: { nombre: { equals: nombre, mode: "insensitive" } } });
  return existente ?? prisma.proveedor.create({ data: { nombre, nit: p.nit?.trim() || null } });
}
