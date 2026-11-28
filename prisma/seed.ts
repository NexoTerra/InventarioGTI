/**
 * Datos de ejemplo para desarrollo: catálogo base y la flota real
 * (4 taladros, 3 trípodes, 6 motobombas) con fichas incompletas.
 */
import { PrismaClient, type Linea, type TipoCorte } from "@prisma/client";
import { registrarEntrada } from "../src/lib/inventario/movimientos";
import { crearArticulo } from "../src/lib/inventario/catalogo";

const prisma = new PrismaClient();

async function main() {
  if (await prisma.usuario.count()) {
    console.log("La base ya tiene datos; no se siembra.");
    return;
  }
  // El supervisor es también el administrador del sistema.
  const supervisor = await prisma.usuario.create({ data: { nombre: "Supervisor", email: "supervisor@example.com", rol: "SUPERVISOR" } });
  await prisma.usuario.createMany({
    data: [
      { nombre: "Almacenista", email: "almacen@example.com", rol: "ALMACENISTA" },
      { nombre: "Director", email: "director@example.com", rol: "DIRECTOR" },
    ],
  });
  const bodega = await prisma.ubicacion.create({ data: { tipo: "BODEGA", nombre: "Bodega principal" } });

  const cat = async (nombre: string) => prisma.categoria.create({ data: { nombre } });
  const [cEq, cCorte, cSarta, cIns, cHerr] = await Promise.all(
    ["Equipos", "Herramienta de corte", "Tubería y sarta", "Insumos de perforación", "Herramienta manual"].map(cat),
  );

  const taladro = await prisma.articulo.create({ data: { codigo: "EQ-TAL", nombre: "Taladro diamantina", categoriaId: cEq.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "TALADRO" } });
  const tripode = await prisma.articulo.create({ data: { codigo: "EQ-TRI", nombre: "Trípode", categoriaId: cEq.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "TRIPODE" } });
  const motobomba = await prisma.articulo.create({ data: { codigo: "EQ-MOT", nombre: "Motobomba", categoriaId: cEq.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "MOTOBOMBA" } });

  const lineas: Linea[] = ["BQ", "NQ", "HQ"];
  const tipos: TipoCorte[] = ["BROCA", "ZAPATA", "ESCARIADOR"];
  for (const t of tipos)
    for (const l of lineas)
      await prisma.articulo.create({
        data: { codigo: `${t.slice(0, 3)}-${l}`, nombre: `${t[0]}${t.slice(1).toLowerCase()} ${l}`, categoriaId: cCorte.id, tipoControl: "HERRAMIENTA_CORTE", serializado: true, tipoCorte: t, linea: l },
      });
  for (const l of lineas)
    await prisma.articulo.create({ data: { codigo: `TUB-${l}-3`, nombre: `Tubería ${l} 3 m`, categoriaId: cSarta.id, tipoControl: "SARTA", serializado: false, linea: l, stockMinimo: 20 } });

  // Insumos: alerta por defecto cuando en bodega quedan 2 unidades o menos.
  const insumo = (codigo: string, nombre: string, unidad: string) =>
    crearArticulo({ codigo, nombre, categoriaId: cIns.id, tipoControl: "INSUMO", serializado: false, unidad });
  const bentonita = await insumo("INS-BEN", "Bentonita", "SACO");
  const polimero = await insumo("INS-POL", "Polímero", "GALON");
  await insumo("INS-ADI", "Aditivo de perforación", "GALON");
  await insumo("INS-GRA", "Grasa para tubería", "BALDE");
  await insumo("INS-ACE", "Aceite hidráulico", "GALON");
  await insumo("INS-CEM", "Cemento", "SACO");
  await prisma.articulo.create({ data: { codigo: "HM-LLT36", nombre: "Llave de tubo 36\"", categoriaId: cHerr.id, tipoControl: "HERRAMIENTA_MANUAL", serializado: false } });

  const desconocido = { confianza: "DESCONOCIDO" as const };
  await registrarEntrada({
    usuarioId: supervisor.id,
    bodegaId: bodega.id,
    tipo: "AJUSTE",
    observaciones: "Inventario inicial de la flota",
    lineas: [
      {
        articuloId: taladro.id,
        items: [1, 2, 3, 4].map((n) => ({
          codigoInterno: `TAL-0${n}`,
          lineasHabilitadas: n === 1 ? (["NQ", "HQ"] as Linea[]) : (["NQ"] as Linea[]),
          datosTecnicos: { marca: desconocido, modelo: desconocido, anioFabricacion: { valor: 1990, confianza: "ESTIMADO" as const } },
        })),
      },
      { articuloId: tripode.id, items: [1, 2, 3].map((n) => ({ codigoInterno: `TRI-0${n}` })) },
      { articuloId: motobomba.id, items: [1, 2, 3, 4, 5, 6].map((n) => ({ codigoInterno: `MOT-0${n}` })) },
      { articuloId: bentonita.id, cantidad: 80 },
      { articuloId: polimero.id, cantidad: 12 },
    ],
  });
  console.log("Datos de ejemplo cargados.");
}

main().finally(() => prisma.$disconnect());
