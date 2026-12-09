import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { cargarSalidaHistorica, clasificar, limpiarDescripcion, type SalidaActa } from "@/lib/inventario/salidas-historicas";
import { escenario, limpiarDB } from "./helpers";

let e: Awaited<ReturnType<typeof escenario>>;
beforeEach(async () => {
  await limpiarDB();
  e = await escenario();
});

const acta = (p: Partial<SalidaActa> = {}): SalidaActa => ({
  numero: "G-90",
  equipo: "RAMROD", // → TAL-01 en el escenario de pruebas
  destino: "26-999",
  responsable: "PERFORADOR DE PRUEBA",
  solicitadoPor: "SUPERVISOR",
  autorizadoPor: "DIRECTOR",
  fechaSalida: "2026-10-22",
  retornoEstimado: "2026-12-17",
  fechaEmision: "2026-10-21",
  estado: "En Campo",
  observaciones: "TORRE COMPLETA",
  totalDeclarado: 18,
  items: [
    ["Equipos de Perforación", "RAMROD - ROTACIÓN", 1],
    ["Brocas y Accesorios", "TUBERIA NQ 3 m NQ", 10],
    ["Brocas y Accesorios", "ELEVADOR NQ NQ", 1],
    ["Herramientas", "LLAVE MIXTA 14 mm", 2],
    ["Herramientas", "LLAVE MIXTA 14 mm", 1],
    ["Brocas y Accesorios", "BROCA NQ N/A", 1],
    ["Brocas y Accesorios", "ZAPATA HQ HQ", 1],
    ["EPP", "EXTINTOR", 1],
  ],
  ...p,
});

describe("Carga de salidas grupales históricas", () => {
  it("clasifica los renglones del acta", () => {
    expect(clasificar("Equipos de Perforación", "JOY - ROTACIÓN")).toEqual({ tipo: "equipo" });
    expect(clasificar("Equipos de Perforación", "PESA 63.5 kg - PERCUSIÓN").tipo).toBe("articulo");
    expect(clasificar("Equipos de Perforación", "MOTOBOMBA DE PRESION 120 - MOTOBOMBA")).toEqual({ tipo: "motobomba" });
    expect(clasificar("Brocas y Accesorios", "RIMA NQ NQ")).toEqual({ tipo: "corte", tipoCorte: "ESCARIADOR", linea: "NQ" });
    expect(clasificar("EPP", "SILLA DE PLÁSTICO RIMAS").tipo).toBe("articulo");
    expect(clasificar("Brocas y Accesorios", "TUBERIA AW 1.5 m AW")).toMatchObject({ codigo: "TUB-AW-1.5", tipoControl: "SARTA", linea: "AW" });
    expect(limpiarDescripcion("ELEVADOR AW AW")).toBe("ELEVADOR AW");
    expect(limpiarDescripcion("REDUCCION NQ(H) HQ(M) N/A")).toBe("REDUCCION NQ(H) HQ(M)");
  });

  it("deja la dotación en el taladro, el equipo en la obra y la bodega sin cambios", async () => {
    const r = await cargarSalidaHistorica(e.supervisor.id, acta());
    expect(r.cargada).toBe(true);

    const saldos = await prisma.saldo.findMany({ where: { ubicacionId: e.ubTal01.id }, include: { articulo: true } });
    const de = (codigoONombre: string) => saldos.find((s) => s.articulo.codigo === codigoONombre || s.articulo.nombre === codigoONombre);
    expect(Number(de("TUBERÍA NQ 3 M")?.cantidad)).toBe(10); // se une al artículo existente del catálogo
    expect(Number(de("LLAVE MIXTA 14 MM")?.cantidad)).toBe(3); // renglones repetidos se suman
    expect(de("ELEVADOR NQ")).toBeTruthy();
    expect(await prisma.saldo.count({ where: { ubicacionId: e.bodega.id, cantidad: { not: 0 } } })).toBe(0);

    // Herramienta de corte: unidades sin serial, dentro del taladro; la línea HQ se habilita.
    const corte = await prisma.item.findMany({ where: { ubicacionId: e.ubTal01.id, tipoCorte: { not: null } } });
    expect(corte.map((c) => `${c.tipoCorte} ${c.linea}`).sort()).toEqual(["BROCA NQ", "ZAPATA HQ"]);
    expect(corte.every((c) => c.serialFabricante === null && c.estado === "ASIGNADO")).toBe(true);
    expect((await prisma.item.findUniqueOrThrow({ where: { id: e.tal01.id } })).lineasHabilitadas).toContain("HQ");

    const taladro = await prisma.item.findUniqueOrThrow({ where: { id: e.tal01.id }, include: { ubicacion: { include: { proyecto: true } } } });
    expect(taladro.ubicacion.proyecto?.codigo).toBe("26-999");
    expect(taladro.estado).toBe("ASIGNADO");

    const despacho = await prisma.movimiento.findUniqueOrThrow({ where: { numeroSalida: "G-90" } });
    expect(despacho).toMatchObject({ tipo: "DESPACHO", responsableRecibe: "PERFORADOR DE PRUEBA", destinoId: e.ubTal01.id });
    // Carga histórica: no genera correos al director.
    expect(await prisma.notificacion.count()).toBe(0);
  });

  it("es idempotente y rechaza actas que no cuadran", async () => {
    await cargarSalidaHistorica(e.supervisor.id, acta());
    const movs = await prisma.movimiento.count();
    expect((await cargarSalidaHistorica(e.supervisor.id, acta())).cargada).toBe(false);
    expect(await prisma.movimiento.count()).toBe(movs);

    await expect(cargarSalidaHistorica(e.supervisor.id, acta({ numero: "G-91", totalDeclarado: 99 }))).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
    await expect(cargarSalidaHistorica(e.director.id, acta({ numero: "G-92" }))).rejects.toMatchObject({ codigo: "SIN_PERMISO" });
  });
});
