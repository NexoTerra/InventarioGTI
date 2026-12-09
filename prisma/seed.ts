/**
 * Datos de ejemplo para desarrollo: catálogo base y la flota real
 * (4 taladros, 3 trípodes, 6 motobombas): RAMROD, JOY, XY-1B, PETTY y HIEARNS con su hoja de vida.
 */
import { type Linea, type Rol, type TipoCorte } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { registrarEntrada } from "../src/lib/inventario/movimientos";
import { crearArticulo } from "../src/lib/inventario/catalogo";
import { asignarClaveTemporal } from "../src/lib/claves";
import { EQUIPOS, ultimaEjecucion } from "./datos/equipos";

// Usa el cliente de la app para que el catálogo inicial también quede en MAYÚSCULAS.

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
  if (!iniciales.some((u) => u.rol === "SUPERVISOR")) {
    throw new Error(
      "USUARIOS_INICIALES debe incluir al menos un usuario con rol SUPERVISOR (formato: correo:ROL:Nombre;correo:ROL:Nombre).",
    );
  }
  console.log("Usuarios iniciales (contraseña temporal, deben cambiarla al ingresar):");
  for (const u of iniciales) {
    const creado = await prisma.usuario.create({ data: u });
    console.log(`  ${u.email.padEnd(36)} ${u.rol.padEnd(10)} ${await asignarClaveTemporal(creado.id)}`);
  }
  const supervisor = await prisma.usuario.findFirstOrThrow({ where: { rol: "SUPERVISOR" } });
  const bodega = await prisma.ubicacion.create({ data: { tipo: "BODEGA", nombre: "Bodega principal" } });

  const cat = async (nombre: string) => prisma.categoria.create({ data: { nombre } });
  const [cEq, cCorte, cSarta, cIns, cHerr] = await Promise.all(
    ["Equipos", "Herramienta de corte", "Tubería y sarta", "Insumos de perforación", "Herramienta manual"].map(cat),
  );

  const taladro = await prisma.articulo.create({ data: { codigo: "EQ-TAL", nombre: "Taladro de perforación", categoriaId: cEq.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "TALADRO" } });
  const tripode = await prisma.articulo.create({ data: { codigo: "EQ-TRI", nombre: "Trípode de percusión", categoriaId: cEq.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "TRIPODE" } });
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

  await registrarEntrada({
    usuarioId: supervisor.id,
    bodegaId: bodega.id,
    tipo: "AJUSTE",
    observaciones: "Inventario inicial de insumos",
    lineas: [
      { articuloId: bentonita.id, cantidad: 80 },
      { articuloId: polimero.id, cantidad: 12 },
    ],
  });

  // Flota: equipos con hoja de vida + los que aún no tienen información.
  const articuloDe = { "EQ-TAL": taladro.id, "EQ-TRI": tripode.id };
  for (const eq of EQUIPOS) {
    await registrarEntrada({
      usuarioId: supervisor.id,
      bodegaId: bodega.id,
      tipo: "AJUSTE",
      observaciones: `Registro inicial de ${eq.codigoInterno} ${eq.nombre ?? ""}`.trim(),
      lineas: [
        {
          articuloId: articuloDe[eq.articulo],
          items: [
            {
              codigoInterno: eq.codigoInterno,
              nombre: eq.nombre,
              codigoHojaVida: eq.codigoHojaVida,
              marca: eq.datosTecnicos.marca?.valor as string | undefined,
              modelo: eq.datosTecnicos.modelo?.valor as string | undefined,
              lineasHabilitadas: eq.lineasHabilitadas,
              datosTecnicos: eq.datosTecnicos,
              notas: eq.notas,
            },
          ],
        },
      ],
    });
    const item = await prisma.item.findUniqueOrThrow({ where: { codigoInterno: eq.codigoInterno } });
    for (const { patron: _p, ...plan } of eq.planes) {
      await prisma.planMantenimiento.create({ data: { ...plan, itemId: item.id, ultimaEjecucion: ultimaEjecucion({ ...plan, patron: _p }, eq.mantenimientos) } });
    }
    await prisma.ordenMantenimiento.createMany({
      data: eq.mantenimientos.map(([fecha, tipo, descripcion, lugar, insumos]) => ({ itemId: item.id, tipo, fecha: new Date(fecha), descripcion, lugar, insumos })),
    });
  }
  await registrarEntrada({
    usuarioId: supervisor.id,
    bodegaId: bodega.id,
    tipo: "AJUSTE",
    observaciones: "Equipos sin hoja de vida todavía",
    lineas: [
      { articuloId: tripode.id, items: [2, 3].map((n) => ({ codigoInterno: `TRI-0${n}`, lineasHabilitadas: ["AW"] as Linea[] })) },
      { articuloId: motobomba.id, items: [1, 2, 3, 4, 5, 6].map((n) => ({ codigoInterno: `MOT-0${n}` })) },
    ],
  });
  console.log("Datos de ejemplo cargados.");
}

main().finally(() => prisma.$disconnect());
