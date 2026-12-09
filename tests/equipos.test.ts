import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { despachar, registrarEntrada } from "@/lib/inventario/movimientos";
import { mesesProgramados } from "@/lib/inventario/mantenimiento";
import { clasificarArchivo } from "@/lib/inventario/importar-documentos";
import { EQUIPOS, PLAN_ANUAL_TALADRO, ultimaEjecucion } from "../prisma/datos/equipos";
import { comprarBrocas, escenario, limpiarDB } from "./helpers";

describe("Trípode de percusión como equipo de perforación", () => {
  beforeEach(limpiarDB);

  it("tiene su propia ubicación, solo línea AW y aplica la regla de oro", async () => {
    const e = await escenario();
    const cat = await prisma.categoria.findFirstOrThrow();
    const artTri = await prisma.articulo.create({
      data: { codigo: "EQ-TRI", nombre: "Trípode de percusión", categoriaId: cat.id, tipoControl: "ACTIVO_MAYOR", serializado: true, tipoActivo: "TRIPODE" },
    });
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, tipo: "AJUSTE", lineas: [{ articuloId: artTri.id, items: [{ codigoInterno: "TRI-01", nombre: "HIEARNS" }] }] });
    const tri = await prisma.item.findUniqueOrThrow({ where: { codigoInterno: "TRI-01" }, include: { ubicacionPropia: true } });
    expect(tri.lineasHabilitadas).toEqual(["AW"]);
    expect(tri.ubicacionPropia?.nombre).toBe("TRÍPODE TRI-01 HIEARNS");

    const artZapAW = await prisma.articulo.create({
      data: { codigo: "ZAP-AW", nombre: "Zapata AW", categoriaId: cat.id, tipoControl: "HERRAMIENTA_CORTE", serializado: true, tipoCorte: "ZAPATA", linea: "AW" },
    });
    const [z1, z2, z3] = await comprarBrocas(e, artZapAW.id, 3);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: tri.ubicacionPropia!.id, lineas: [{ itemId: z1.id }, { itemId: z2.id }] });
    await expect(
      despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: tri.ubicacionPropia!.id, lineas: [{ itemId: z3.id }] }),
    ).rejects.toMatchObject({ codigo: "REGLA_DE_ORO" });
    // Una broca NQ no entra al trípode (solo AW).
    const [nq] = await comprarBrocas(e, e.brocaNQ.id, 1);
    await expect(
      despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: tri.ubicacionPropia!.id, lineas: [{ itemId: nq.id }] }),
    ).rejects.toMatchObject({ codigo: "LINEA_NO_HABILITADA" });
  });
});

describe("Plan de mantenimiento anual", () => {
  it("ubica los meses como el cronograma GTI", () => {
    expect(mesesProgramados(1)).toHaveLength(12);
    expect(mesesProgramados(null)).toHaveLength(12); // diario / cada jornada
    expect(mesesProgramados(3)).toEqual([3, 6, 9, 12]);
    expect(mesesProgramados(6)).toEqual([6, 12]);
    expect(mesesProgramados(12)).toEqual([12]);
  });

  it("estima la última ejecución desde el historial de la hoja de vida", () => {
    const joy = EQUIPOS.find((x) => x.codigoInterno === "TAL-02")!;
    const aceiteMotor = PLAN_ANUAL_TALADRO.find((p) => p.actividad.startsWith("Cambio de aceite de motor"))!;
    const hidraulico = PLAN_ANUAL_TALADRO.find((p) => p.actividad.startsWith("Cambio de aceite hidráulico"))!;
    expect(ultimaEjecucion(aceiteMotor, joy.mantenimientos)).toEqual(new Date("2025-12-03"));
    expect(ultimaEjecucion(hidraulico, joy.mantenimientos)).toEqual(new Date("2026-06-09"));
  });

  it("los totales de las hojas de vida coinciden con los documentos", () => {
    const conteo = (cod: string) => {
      const m = EQUIPOS.find((x) => x.codigoInterno === cod)!.mantenimientos;
      return [m.length, m.filter((x) => x[1] === "PREVENTIVO").length];
    };
    expect(conteo("TAL-01")).toEqual([29, 12]);
    expect(conteo("TAL-02")).toEqual([24, 2]);
    expect(conteo("TAL-03")).toEqual([17, 5]);
    expect(conteo("TRI-01")).toEqual([1, 1]);
  });
});

describe("Importador de documentos", () => {
  it("clasifica por tipo y equipo según el nombre del archivo", () => {
    expect(clasificarArchivo("GTI-HOJA DE VIDA JOY.pdf")).toMatchObject({ equipos: ["TAL-02"], tipo: "HOJA_DE_VIDA", titulo: "Hoja de vida JOY" });
    expect(clasificarArchivo("GTI-HV-RAMROD.pdf")).toMatchObject({ equipos: ["TAL-01"], tipo: "HOJA_DE_VIDA" });
    expect(clasificarArchivo("GTI-FACTURA DE COMPRA RAMROD.pdf")).toMatchObject({ equipos: ["TAL-01"], tipo: "FACTURA", numero: "RL622" });
    expect(clasificarArchivo("GTI-MANUAL MOTOR LOMBARDINI_9_LD_625-2.pdf")).toMatchObject({ equipos: ["TAL-03", "TAL-04"], tipo: "MANUAL" });
    expect(clasificarArchivo("GTI-PLAN DE MANTENIMIENTO TRÍPODE.pdf")).toMatchObject({ equipos: ["TRI-01"], tipo: "PLAN_MANTENIMIENTO" });
    expect(clasificarArchivo("Póliza todo riesgo.pdf")).toMatchObject({ equipos: [], tipo: "POLIZA", fechaVencimiento: "2026-06-19" });
    expect(clasificarArchivo("foto-cualquiera.png")).toBeNull();
  });
});
