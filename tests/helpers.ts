import { prisma } from "@/lib/db";
import type { Linea, TipoCorte } from "@prisma/client";
import { registrarEntrada } from "@/lib/inventario/movimientos";
import { crearArticulo } from "@/lib/inventario/catalogo";
import type { ArchivoSubido } from "@/lib/archivos";

let serial = 0;
/** Foto de prueba (bytes cualquiera con tipo JPEG). */
export const foto = (nombre = "foto.jpg"): ArchivoSubido => ({ nombre, mime: "image/jpeg", contenido: Buffer.from("jpeg-falso") });

export async function limpiarDB() {
  const tablas = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(
    `TRUNCATE ${tablas.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`,
  );
}

/** Escenario base: usuarios, bodega, proyecto, catálogo y un taladro NQ en el proyecto. */
export async function escenario() {
  const [admin, supervisor, almacenista, director] = await Promise.all([
    prisma.usuario.create({ data: { nombre: "Admin", email: "admin@gti.test", rol: "ADMIN" } }),
    prisma.usuario.create({ data: { nombre: "Supervisor", email: "sup@gti.test", rol: "SUPERVISOR" } }),
    prisma.usuario.create({ data: { nombre: "Almacén", email: "alm@gti.test", rol: "ALMACENISTA" } }),
    prisma.usuario.create({ data: { nombre: "Director", email: "dir@gti.test", rol: "DIRECTOR" } }),
  ]);
  const bodega = await prisma.ubicacion.create({ data: { tipo: "BODEGA", nombre: "Bodega principal" } });
  const proyecto = await prisma.proyecto.create({ data: { codigo: "P-001", nombre: "Proyecto Prueba" } });
  const frente = await prisma.ubicacion.create({ data: { tipo: "PROYECTO", nombre: "Frente P-001", proyectoId: proyecto.id } });
  const proveedor = await prisma.proveedor.create({ data: { nombre: "Proveedor de brocas" } });

  const catEq = await prisma.categoria.create({ data: { nombre: "Equipos" } });
  const catCorte = await prisma.categoria.create({ data: { nombre: "Herramienta de corte" } });
  const catSarta = await prisma.categoria.create({ data: { nombre: "Sarta" } });
  const catIns = await prisma.categoria.create({ data: { nombre: "Insumos" } });

  const artTaladro = await prisma.articulo.create({
    data: { codigo: "EQ-TAL", nombre: "Taladro diamantina", categoriaId: catEq.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "TALADRO" },
  });
  const corte = async (tipo: TipoCorte, linea: Linea) =>
    prisma.articulo.create({
      data: {
        codigo: `${tipo}-${linea}`,
        nombre: `${tipo} ${linea}`,
        categoriaId: catCorte.id,
        tipoControl: "HERRAMIENTA_CORTE",
        serializado: true,
        tipoCorte: tipo,
        linea,
      },
    });
  const brocaNQ = await corte("BROCA", "NQ");
  const brocaHQ = await corte("BROCA", "HQ");
  const zapataNQ = await corte("ZAPATA", "NQ");
  const tuboNQ = await prisma.articulo.create({
    data: { codigo: "SAR-NQ-3", nombre: "Tubería NQ 3 m", categoriaId: catSarta.id, tipoControl: "SARTA", serializado: false, linea: "NQ" },
  });
  const bentonita = await crearArticulo({ codigo: "INS-BEN", nombre: "Bentonita", categoriaId: catIns.id, tipoControl: "INSUMO", serializado: false, unidad: "SACO" });
  const escariadorNQ = await corte("ESCARIADOR", "NQ");

  // Inventario inicial: taladro (solo NQ) y otro de doble línea
  await registrarEntrada({
    usuarioId: supervisor.id,
    bodegaId: bodega.id,
    tipo: "AJUSTE",
    lineas: [
      {
        articuloId: artTaladro.id,
        items: [
          { codigoInterno: "TAL-01", lineasHabilitadas: ["NQ"], marca: "Longyear" },
          { codigoInterno: "TAL-02", lineasHabilitadas: ["NQ", "HQ"] },
        ],
      },
    ],
  });
  const tal01 = await prisma.item.findUniqueOrThrow({ where: { codigoInterno: "TAL-01" }, include: { ubicacionPropia: true } });
  const tal02 = await prisma.item.findUniqueOrThrow({ where: { codigoInterno: "TAL-02" }, include: { ubicacionPropia: true } });

  return {
    admin, supervisor, almacenista, director, bodega, proyecto, frente, proveedor,
    artTaladro, brocaNQ, brocaHQ, zapataNQ, tuboNQ, bentonita, escariadorNQ,
    tal01, tal02, ubTal01: tal01.ubicacionPropia!, ubTal02: tal02.ubicacionPropia!,
  };
}

export async function comprarBrocas(e: Awaited<ReturnType<typeof escenario>>, articuloId: string, n: number) {
  const mov = await registrarEntrada({
    usuarioId: e.almacenista.id,
    bodegaId: e.bodega.id,
    proveedorId: e.proveedor.id,
    numeroFactura: "FV-1",
    lineas: [{ articuloId, costoUnitario: 1_500_000, items: Array.from({ length: n }, () => ({ serialFabricante: `S-${++serial}` })) }],
  });
  const lineas = await prisma.movimientoLinea.findMany({ where: { movimientoId: mov.id }, include: { item: true } });
  return lineas.map((l) => l.item!);
}
