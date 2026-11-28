/**
 * Datos de ejemplo para desarrollo: catálogo base y la flota real
 * (4 taladros, 3 trípodes, 6 motobombas) con fichas incompletas.
 */
import { PrismaClient, type Linea, type Rol, type TipoCorte } from "@prisma/client";
import { registrarEntrada } from "../src/lib/inventario/movimientos";
import { crearArticulo } from "../src/lib/inventario/catalogo";
import { MANTENIMIENTOS_RAMROD, PLANES_RAMROD, RAMROD } from "./datos/ramrod";

const prisma = new PrismaClient();

async function main() {
  if (await prisma.usuario.count()) {
    console.log("La base ya tiene datos; no se siembra.");
    return;
  }
  // Usuarios iniciales: los correos reales vienen de USUARIOS_INICIALES (no se guardan en el repositorio).
  // Formato: "correo:ROL:Nombre;correo:ROL:Nombre"
  const iniciales = (process.env.USUARIOS_INICIALES ?? "supervisor@example.com:SUPERVISOR:Supervisor;director@example.com:DIRECTOR:Director")
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const [email, rol, nombre] = x.split(":");
      return { email: email.trim().toLowerCase(), rol: rol.trim() as Rol, nombre: (nombre ?? email).trim() };
    });
  await prisma.usuario.createMany({ data: iniciales });
  const supervisor = await prisma.usuario.findFirstOrThrow({ where: { rol: "SUPERVISOR" } });
  const bodega = await prisma.ubicacion.create({ data: { tipo: "BODEGA", nombre: "Bodega principal" } });

  const cat = async (nombre: string) => prisma.categoria.create({ data: { nombre } });
  const [cEq, cCorte, cSarta, cIns, cHerr] = await Promise.all(
    ["Equipos", "Herramienta de corte", "Tubería y sarta", "Insumos de perforación", "Herramienta manual"].map(cat),
  );

  const taladro = await prisma.articulo.create({ data: { codigo: "EQ-TAL", nombre: "Taladro diamantina", categoriaId: cEq.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "TALADRO" } });
  const tripode = await prisma.articulo.create({ data: { codigo: "EQ-TRI", nombre: "Trípode", categoriaId: cEq.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "TRIPODE" } });
  const motobomba = await prisma.articulo.create({ data: { codigo: "EQ-MOT", nombre: "Motobomba", categoriaId: cEq.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "MOTOBOMBA" } });

  // AW: perforación a percusión, la tienen todos los taladros. NQ/HQ: rotación.
  const lineas: Linea[] = ["AW", "NQ", "HQ"];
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
        items: [
          { ...RAMROD, lineasHabilitadas: ["AW", "NQ", "HQ"] as Linea[] },
          ...[2, 3, 4].map((n) => ({
            codigoInterno: `TAL-0${n}`,
            lineasHabilitadas: ["AW", "NQ"] as Linea[],
            datosTecnicos: { marca: desconocido, modelo: desconocido },
          })),
        ],
      },
      { articuloId: tripode.id, items: [1, 2, 3].map((n) => ({ codigoInterno: `TRI-0${n}` })) },
      { articuloId: motobomba.id, items: [1, 2, 3, 4, 5, 6].map((n) => ({ codigoInterno: `MOT-0${n}` })) },
      { articuloId: bentonita.id, cantidad: 80 },
      { articuloId: polimero.id, cantidad: 12 },
    ],
  });
  // Hoja de vida del RAMROD: planes y mantenimientos realizados.
  const ramrod = await prisma.item.findUniqueOrThrow({ where: { codigoInterno: RAMROD.codigoInterno } });
  const ultimo = (texto: RegExp) =>
    MANTENIMIENTOS_RAMROD.filter(([, , d]) => texto.test(d.toLowerCase())).map(([f]) => new Date(f)).sort((a, b) => +b - +a)[0];
  const ultimas: Record<string, Date | undefined> = {
    "Cambio de aceite de motor y filtros": ultimo(/aceites y filtros|aceite de transmisión, motor/),
    "Cambio de aceite hidráulico": ultimo(/aceite hidráulico/),
    "Cambio de aceite de transmisión": ultimo(/aceite de transmisión/),
  };
  for (const plan of PLANES_RAMROD) {
    await prisma.planMantenimiento.create({ data: { ...plan, itemId: ramrod.id, ultimaEjecucion: ultimas[plan.actividad] } });
  }
  await prisma.ordenMantenimiento.createMany({
    data: MANTENIMIENTOS_RAMROD.map(([fecha, tipo, descripcion, lugar, insumos]) => ({
      itemId: ramrod.id,
      tipo,
      fecha: new Date(fecha),
      descripcion,
      lugar,
      insumos,
    })),
  });
  await prisma.proveedor.create({ data: { nit: "811043176-4", nombre: "INT. ING. SUPERVISION S.A.S" } });
  console.log("Datos de ejemplo cargados.");
}

main().finally(() => prisma.$disconnect());
