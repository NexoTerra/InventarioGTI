import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { crearPlanMantenimiento, mantenimientosPorVencer, registrarMantenimiento } from "@/lib/inventario/mantenimiento";
import { escenario, limpiarDB } from "./helpers";

let e: Awaited<ReturnType<typeof escenario>>;
beforeEach(async () => {
  await limpiarDB();
  e = await escenario();
});

describe("Mantenimiento (sin horómetro: por meses)", () => {
  it("un preventivo actualiza la última ejecución del plan y quita la alerta", async () => {
    const plan = await crearPlanMantenimiento({
      usuarioId: e.supervisor.id,
      itemId: e.tal01.id,
      actividad: "Cambio de aceite de motor y filtros",
      frecuenciaTexto: "Cada 500 horas y/o cada 3 meses",
      frecuenciaMeses: 3,
      frecuenciaHoras: 500,
    });
    const hoy = new Date("2026-11-28");
    expect((await mantenimientosPorVencer(15, hoy)).map((x) => x.plan.id)).toEqual([plan.id]); // nunca registrado

    await registrarMantenimiento({
      usuarioId: e.supervisor.id,
      itemId: e.tal01.id,
      tipo: "PREVENTIVO",
      fecha: new Date("2026-11-20"),
      descripcion: "Cambio de aceites y filtros",
      lugar: "Bodega GTI",
      insumos: "Aceites y filtros",
      planesCumplidos: [plan.id],
    });
    expect(await mantenimientosPorVencer(15, hoy)).toHaveLength(0);
    // Tres meses después vuelve a aparecer, vencido.
    const r = await mantenimientosPorVencer(15, new Date("2027-03-01"));
    expect(r[0]).toMatchObject({ vencido: true });
  });

  it("un registro con fecha anterior no retrocede la última ejecución; solo el supervisor registra", async () => {
    const plan = await crearPlanMantenimiento({ usuarioId: e.supervisor.id, itemId: e.tal01.id, actividad: "Aceite hidráulico", frecuenciaTexto: "Cada 6 meses", frecuenciaMeses: 6 });
    const base = { usuarioId: e.supervisor.id, itemId: e.tal01.id, tipo: "PREVENTIVO" as const, descripcion: "Aceite hidráulico", planesCumplidos: [plan.id] };
    await registrarMantenimiento({ ...base, fecha: new Date("2026-08-10") });
    await registrarMantenimiento({ ...base, fecha: new Date("2026-03-18") });
    expect((await prisma.planMantenimiento.findUniqueOrThrow({ where: { id: plan.id } })).ultimaEjecucion).toEqual(new Date("2026-08-10"));
    await expect(registrarMantenimiento({ ...base, usuarioId: e.director.id, fecha: new Date("2026-08-11") })).rejects.toMatchObject({ codigo: "SIN_PERMISO" });
  });
});
