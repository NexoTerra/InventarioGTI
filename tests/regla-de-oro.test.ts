import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { despachar, devolver } from "@/lib/inventario/movimientos";
import { comprarBrocas, escenario, limpiarDB } from "./helpers";

let e: Awaited<ReturnType<typeof escenario>>;
beforeEach(async () => {
  await limpiarDB();
  e = await escenario();
});

const enTaladro = (ubicacionId: string, tipoCorte: "BROCA" | "ZAPATA", linea: "NQ" | "HQ") =>
  prisma.item.count({ where: { ubicacionId, tipoCorte, linea } });

describe("Regla de oro: máximo 2 por tipo y línea en cada taladro", () => {
  it("permite asignar hasta 2 brocas y bloquea la tercera si no se entrega una vieja", async () => {
    const [b1, b2, b3] = await comprarBrocas(e, e.brocaNQ.id, 3);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b1.id }, { itemId: b2.id }] });
    expect(await enTaladro(e.ubTal01.id, "BROCA", "NQ")).toBe(2);

    await expect(
      despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b3.id }] }),
    ).rejects.toMatchObject({ codigo: "REGLA_DE_ORO" });
    expect((await prisma.item.findUniqueOrThrow({ where: { id: b3.id } })).ubicacionId).toBe(e.bodega.id);
  });

  it("reemplazo: la vieja sale a baja (chatarra) y entra la nueva en la misma operación", async () => {
    const [b1, b2, b3] = await comprarBrocas(e, e.brocaNQ.id, 3);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b1.id }, { itemId: b2.id }] });
    const mov = await despachar({
      usuarioId: e.supervisor.id,
      origenId: e.bodega.id,
      destinoId: e.ubTal01.id,
      lineas: [{ itemId: b3.id, itemRetiradoId: b1.id }],
    });

    const vieja = await prisma.item.findUniqueOrThrow({ where: { id: b1.id }, include: { ubicacion: true } });
    expect(vieja.estado).toBe("BAJA_PENDIENTE_VENTA");
    expect(vieja.ubicacion.tipo).toBe("BAJA");
    expect(vieja.recibidoEnBodega).toBe(false); // sigue en campo hasta que llegue a bodega
    expect(await enTaladro(e.ubTal01.id, "BROCA", "NQ")).toBe(2);
    const linea = await prisma.movimientoLinea.findFirstOrThrow({ where: { movimientoId: mov.id } });
    expect(linea.itemRetiradoId).toBe(b1.id);
  });

  it("no acepta como retiro una herramienta de otro taladro o de otra línea", async () => {
    const [b1, b2, b3, b4] = await comprarBrocas(e, e.brocaNQ.id, 4);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b1.id }, { itemId: b2.id }] });
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal02.id, lineas: [{ itemId: b3.id }] });
    await expect(
      despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b4.id, itemRetiradoId: b3.id }] }),
    ).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
  });

  it("cuenta por línea: el taladro de doble línea puede tener 2 NQ y 2 HQ", async () => {
    const nq = await comprarBrocas(e, e.brocaNQ.id, 2);
    const hq = await comprarBrocas(e, e.brocaHQ.id, 2);
    await despachar({
      usuarioId: e.supervisor.id,
      origenId: e.bodega.id,
      destinoId: e.ubTal02.id,
      lineas: [...nq, ...hq].map((b) => ({ itemId: b.id })),
    });
    expect(await enTaladro(e.ubTal02.id, "BROCA", "NQ")).toBe(2);
    expect(await enTaladro(e.ubTal02.id, "BROCA", "HQ")).toBe(2);
  });

  it("no deja asignar herramienta de una línea que el taladro no trabaja", async () => {
    const [hq] = await comprarBrocas(e, e.brocaHQ.id, 1);
    await expect(
      despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: hq.id }] }),
    ).rejects.toMatchObject({ codigo: "LINEA_NO_HABILITADA" });
  });

  it("brocas y zapatas tienen límites independientes", async () => {
    const brocas = await comprarBrocas(e, e.brocaNQ.id, 2);
    const zapatas = await comprarBrocas(e, e.zapataNQ.id, 3);
    await despachar({
      usuarioId: e.supervisor.id,
      origenId: e.bodega.id,
      destinoId: e.ubTal01.id,
      lineas: [...brocas, zapatas[0], zapatas[1]].map((b) => ({ itemId: b.id })),
    });
    await expect(
      despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: zapatas[2].id }] }),
    ).rejects.toMatchObject({ codigo: "REGLA_DE_ORO" });
  });

  it("si una línea del despacho viola la regla, no se aplica ninguna (todo o nada)", async () => {
    const [b1, b2, b3] = await comprarBrocas(e, e.brocaNQ.id, 3);
    await expect(
      despachar({
        usuarioId: e.supervisor.id,
        origenId: e.bodega.id,
        destinoId: e.ubTal01.id,
        lineas: [{ itemId: b1.id }, { itemId: b2.id }, { itemId: b3.id }],
      }),
    ).rejects.toMatchObject({ codigo: "REGLA_DE_ORO" });
    expect(await enTaladro(e.ubTal01.id, "BROCA", "NQ")).toBe(0);
    expect(await prisma.movimiento.count({ where: { tipo: "DESPACHO" } })).toBe(0);
  });

  it("la base de datos bloquea la tercera broca aunque se salte el servicio", async () => {
    const [b1, b2, b3] = await comprarBrocas(e, e.brocaNQ.id, 3);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b1.id }, { itemId: b2.id }] });
    await expect(prisma.item.update({ where: { id: b3.id }, data: { ubicacionId: e.ubTal01.id } })).rejects.toThrow(/REGLA_DE_ORO/);
  });

  it("dos despachos simultáneos al mismo taladro no logran pasar de 2", async () => {
    const [b1, b2, b3] = await comprarBrocas(e, e.brocaNQ.id, 3);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b1.id }] });
    const r = await Promise.allSettled([
      despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b2.id }] }),
      despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b3.id }] }),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await enTaladro(e.ubTal01.id, "BROCA", "NQ")).toBe(2);
  });

  it("una broca devuelta a bodega libera el cupo", async () => {
    const [b1, b2, b3] = await comprarBrocas(e, e.brocaNQ.id, 3);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b1.id }, { itemId: b2.id }] });
    await devolver({ usuarioId: e.almacenista.id, origenId: e.ubTal01.id, destinoId: e.bodega.id, lineas: [{ itemId: b2.id }] });
    expect((await prisma.item.findUniqueOrThrow({ where: { id: b2.id } })).estado).toBe("DISPONIBLE");
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b3.id }] });
    expect(await enTaladro(e.ubTal01.id, "BROCA", "NQ")).toBe(2);
  });
});
