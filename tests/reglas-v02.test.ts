import { readdir } from "node:fs/promises";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  ajustarPorConteo,
  confirmarDespachoDirecto,
  consultarDespachoPorToken,
  crearDespachoDirecto,
  despachar,
  devolver,
  registrarEntrada,
  trasladar,
} from "@/lib/inventario/movimientos";
import { alertasStockMinimo } from "@/lib/inventario/consultas";
import { comprarBrocas, escenario, foto, limpiarDB } from "./helpers";

let e: Awaited<ReturnType<typeof escenario>>;
beforeEach(async () => {
  await limpiarDB();
  e = await escenario();
});

const contarArchivos = async (dir = "storage-test"): Promise<number> => {
  try {
    const entradas = await readdir(dir, { withFileTypes: true, recursive: true });
    return entradas.filter((x) => x.isFile()).length;
  } catch {
    return 0;
  }
};

describe("Seriales de fábrica", () => {
  it("brocas y zapatas exigen serial de fábrica; los escariadores no", async () => {
    await expect(
      registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.brocaNQ.id, items: [{}] }] }),
    ).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
    await expect(
      registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.zapataNQ.id, items: [{ serialFabricante: "  " }] }] }),
    ).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.escariadorNQ.id, items: [{}, {}] }] });
    const esc = await prisma.item.findMany({ where: { articuloId: e.escariadorNQ.id } });
    expect(esc.map((x) => x.codigoInterno)).toEqual(["ESC-NQ-0001", "ESC-NQ-0002"]);
  });

  it("no permite dos unidades del mismo artículo con el mismo serial", async () => {
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.brocaNQ.id, items: [{ serialFabricante: "X1" }] }] });
    await expect(
      registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.brocaNQ.id, items: [{ serialFabricante: "X1" }] }] }),
    ).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
  });

  it("el perforador debe escribir el serial de las brocas que recibe en campo", async () => {
    const { token } = await crearDespachoDirecto({ usuarioId: e.supervisor.id, proveedorId: e.proveedor.id, destinoId: e.ubTal01.id, lineas: [{ articuloId: e.brocaNQ.id, cantidad: 1 }] });
    const info = await consultarDespachoPorToken(token);
    await expect(
      confirmarDespachoDirecto({ token, nombrePerforador: "Luis", fotos: { recibido: [foto()] }, lineas: [{ lineaId: info.lineas[0].lineaId, unidades: [{}] }] }),
    ).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
  });
});

describe("Fotos en despacho directo a campo", () => {
  it("exige foto de lo recibido y de cada herramienta entregada, y no deja archivos huérfanos", async () => {
    const [b1, b2] = await comprarBrocas(e, e.brocaNQ.id, 2);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b1.id }, { itemId: b2.id }] });
    const { token } = await crearDespachoDirecto({ usuarioId: e.supervisor.id, proveedorId: e.proveedor.id, destinoId: e.ubTal01.id, lineas: [{ articuloId: e.brocaNQ.id, cantidad: 1 }] });
    const lineaId = (await consultarDespachoPorToken(token)).lineas[0].lineaId;
    const base = { token, nombrePerforador: "Luis", lineas: [{ lineaId, unidades: [{ serialFabricante: "N-1" }], retiros: [b1.id] }] };

    await expect(confirmarDespachoDirecto({ ...base, fotos: { recibido: [] } })).rejects.toThrow(/foto de lo recibido/);
    await expect(confirmarDespachoDirecto({ ...base, fotos: { recibido: [foto()] } })).rejects.toThrow(/cada herramienta que entrega/);

    // Falla dentro de la transacción (retiro de otro taladro): las fotos ya guardadas se borran.
    const antes = await contarArchivos();
    await expect(
      confirmarDespachoDirecto({
        ...base,
        lineas: [{ lineaId, unidades: [{ serialFabricante: "N-1" }], retiros: ["no-existe"] }],
        fotos: { recibido: [foto()], entregadas: { "no-existe": foto() } },
      }),
    ).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
    expect(await contarArchivos()).toBe(antes);
    expect(await prisma.documento.count()).toBe(0);
  });

  it("rechaza archivos que no son imagen o documento", async () => {
    const { token } = await crearDespachoDirecto({ usuarioId: e.supervisor.id, proveedorId: e.proveedor.id, destinoId: e.frente.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 2 }] });
    const info = await consultarDespachoPorToken(token);
    await expect(
      confirmarDespachoDirecto({
        token,
        nombrePerforador: "Luis",
        fotos: { recibido: [{ nombre: "x.exe", mime: "application/x-msdownload", contenido: Buffer.from("MZ") }] },
        lineas: info.lineas.map((l) => ({ lineaId: l.lineaId })),
      }),
    ).rejects.toThrow(/no permitido/);
  });
});

describe("Permisos", () => {
  it("solo el supervisor hace traslados (el director no)", async () => {
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 10 }] });
    const otraBodega = await prisma.ubicacion.create({ data: { tipo: "BODEGA", nombre: "Bodega 2" } });
    const p = { origenId: e.bodega.id, destinoId: otraBodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 2 }] };
    await expect(trasladar({ usuarioId: e.director.id, ...p })).rejects.toMatchObject({ codigo: "SIN_PERMISO" });
    await trasladar({ usuarioId: e.supervisor.id, ...p });
  });
});

describe("Ajuste por conteo físico", () => {
  it("lo hace el supervisor (también administrador) y deja la diferencia en el kárdex", async () => {
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 10 }] });
    const p = { ubicacionId: e.bodega.id, motivo: "Conteo mensual", conteos: [{ articuloId: e.bentonita.id, cantidadContada: 7 }] };
    await expect(ajustarPorConteo({ usuarioId: e.director.id, ...p })).rejects.toMatchObject({ codigo: "SIN_PERMISO" });
    const mov = await ajustarPorConteo({ usuarioId: e.supervisor.id, ...p });
    const s = await prisma.saldo.findUniqueOrThrow({ where: { articuloId_ubicacionId: { articuloId: e.bentonita.id, ubicacionId: e.bodega.id } } });
    expect(Number(s.cantidad)).toBe(7);
    const l = await prisma.movimientoLinea.findFirstOrThrow({ where: { movimientoId: mov.id } });
    expect(Number(l.cantidad)).toBe(-3);
  });

  it("nadie distinto del supervisor registra movimientos (director, consulta)", async () => {
    await expect(
      registrarEntrada({ usuarioId: e.director.id, bodegaId: e.bodega.id, tipo: "AJUSTE", lineas: [{ articuloId: e.bentonita.id, cantidad: 1 }] }),
    ).rejects.toMatchObject({ codigo: "SIN_PERMISO" });
    await expect(
      registrarEntrada({ usuarioId: e.consulta.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 1 }] }),
    ).rejects.toMatchObject({ codigo: "SIN_PERMISO" });
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 1 }] });
    await expect(
      devolver({ usuarioId: e.director.id, origenId: e.bodega.id, destinoId: e.bodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 1 }] }),
    ).rejects.toMatchObject({ codigo: "SIN_PERMISO" });
  });
});

describe("Alertas de stock mínimo", () => {
  it("los insumos alertan por defecto cuando en bodega quedan 2 unidades o menos", async () => {
    expect(Number(e.bentonita.stockMinimo)).toBe(2);
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 5 }] });
    expect(await alertasStockMinimo()).toHaveLength(0);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.frente.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 3 }] });
    const alertas = await alertasStockMinimo();
    expect(alertas).toEqual([expect.objectContaining({ codigo: "INS-BEN", enBodega: 2, stockMinimo: 2 })]);
  });
});
