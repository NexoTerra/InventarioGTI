import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  confirmarDespachoDirecto,
  consultarDespachoPorToken,
  crearDespachoDirecto,
  darDeBaja,
  despachar,
  recibirChatarra,
  registrarConsumo,
  registrarEntrada,
  venderChatarra,
} from "@/lib/inventario/movimientos";
import { calcularCompletitud } from "@/lib/inventario/completitud";
import { comprarBrocas, escenario, foto, limpiarDB } from "./helpers";

let e: Awaited<ReturnType<typeof escenario>>;
beforeEach(async () => {
  await limpiarDB();
  e = await escenario();
});

const saldo = async (articuloId: string, ubicacionId: string) =>
  Number((await prisma.saldo.findUnique({ where: { articuloId_ubicacionId: { articuloId, ubicacionId } } }))?.cantidad ?? 0);

describe("Cargas y descargas automáticas", () => {
  it("entrada, despacho y consumo actualizan los saldos", async () => {
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 100 }, { articuloId: e.tuboNQ.id, cantidad: 60 }] });
    await despachar({
      usuarioId: e.supervisor.id,
      origenId: e.bodega.id,
      destinoId: e.ubTal01.id,
      lineas: [{ articuloId: e.bentonita.id, cantidad: 30 }, { articuloId: e.tuboNQ.id, cantidad: 40 }],
    });
    expect(await saldo(e.bentonita.id, e.bodega.id)).toBe(70);
    expect(await saldo(e.bentonita.id, e.ubTal01.id)).toBe(30);
    expect(await saldo(e.tuboNQ.id, e.ubTal01.id)).toBe(40);

    await registrarConsumo({ usuarioId: e.supervisor.id, ubicacionId: e.ubTal01.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 10 }] });
    expect(await saldo(e.bentonita.id, e.ubTal01.id)).toBe(20);
  });

  it("no permite despachar más de lo que hay, y no deja nada a medias", async () => {
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 10 }, { articuloId: e.tuboNQ.id, cantidad: 5 }] });
    await expect(
      despachar({
        usuarioId: e.supervisor.id,
        origenId: e.bodega.id,
        destinoId: e.frente.id,
        lineas: [{ articuloId: e.bentonita.id, cantidad: 5 }, { articuloId: e.tuboNQ.id, cantidad: 50 }],
      }),
    ).rejects.toMatchObject({ codigo: "STOCK_INSUFICIENTE" });
    expect(await saldo(e.bentonita.id, e.bodega.id)).toBe(10);
  });

  it("solo el supervisor despacha y cada despacho genera correo al director", async () => {
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 10 }] });
    await expect(
      despachar({ usuarioId: e.director.id, origenId: e.bodega.id, destinoId: e.frente.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 1 }] }),
    ).rejects.toMatchObject({ codigo: "SIN_PERMISO" });

    const mov = await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.frente.id, lineas: [{ articuloId: e.bentonita.id, cantidad: 4 }] });
    const n = await prisma.notificacion.findMany({ where: { movimientoId: mov.id } });
    expect(n).toHaveLength(1);
    expect(n[0].destinatario).toBe("dir@gti.test");
    expect(n[0].cuerpo).toContain("Bentonita: 4 SACO");
  });

  it("los taladros nuevos quedan registrados también como ubicación", async () => {
    expect(e.ubTal01.tipo).toBe("TALADRO");
    expect(e.tal02.lineasHabilitadas).toEqual(["AW", "NQ", "HQ"]);
  });
});

describe("Despacho directo del proveedor a campo (link para el perforador)", () => {
  it("el perforador confirma por link, entrega la vieja y el link no se puede reutilizar", async () => {
    const [b1, b2] = await comprarBrocas(e, e.brocaNQ.id, 2);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b1.id }, { itemId: b2.id }] });

    const { token, url } = await crearDespachoDirecto({
      usuarioId: e.supervisor.id,
      proveedorId: e.proveedor.id,
      destinoId: e.ubTal01.id,
      numeroFactura: "FV-99",
      lineas: [{ articuloId: e.brocaNQ.id, cantidad: 1 }],
    });
    expect(url).toContain(`/confirmar/${token}`);
    expect(await prisma.notificacion.count()).toBe(2); // despacho previo + este

    const info = await consultarDespachoPorToken(token);
    expect(info.lineas[0].retirosMinimos).toBe(1);
    expect(info.lineas[0].actualesEnTaladro).toHaveLength(2);

    const lineaId = info.lineas[0].lineaId;
    await expect(
      confirmarDespachoDirecto({ token, nombrePerforador: "Pedro", fotos: { recibido: [foto()] }, lineas: [{ lineaId, unidades: [{ serialFabricante: "NUEVA-1" }] }] }),
    ).rejects.toMatchObject({ codigo: "REGLA_DE_ORO" });

    await confirmarDespachoDirecto({
      token,
      nombrePerforador: "Pedro",
      fotos: { recibido: [foto("recibido.jpg")], entregadas: { [b1.id]: foto("vieja.jpg") } },
      lineas: [{ lineaId, unidades: [{ serialFabricante: "NUEVA-1" }], retiros: [b1.id] }],
    });
    const fotos = await prisma.documento.findMany({ where: { tipo: "FOTO" }, orderBy: { titulo: "asc" } });
    expect(fotos.map((f) => f.nombreArchivo)).toEqual(["vieja.jpg", "recibido.jpg"]);
    expect(fotos[0].itemId).toBe(b1.id);
    const nueva = await prisma.item.findFirstOrThrow({ where: { serialFabricante: "NUEVA-1" } });
    expect(nueva.ubicacionId).toBe(e.ubTal01.id);
    expect((await prisma.item.findUniqueOrThrow({ where: { id: b1.id } })).estado).toBe("BAJA_PENDIENTE_VENTA");
    expect(await prisma.item.count({ where: { ubicacionId: e.ubTal01.id, tipoCorte: "BROCA" } })).toBe(2);

    await expect(consultarDespachoPorToken(token)).rejects.toMatchObject({ codigo: "LINK_INVALIDO" });
    await expect(
      confirmarDespachoDirecto({ token, nombrePerforador: "Pedro", fotos: { recibido: [foto()] }, lineas: [{ lineaId, unidades: [{}] }] }),
    ).rejects.toMatchObject({ codigo: "LINK_INVALIDO" });
  });

  it("los insumos de un despacho directo se cargan al destino al confirmar", async () => {
    const { token } = await crearDespachoDirecto({
      usuarioId: e.supervisor.id,
      proveedorId: e.proveedor.id,
      destinoId: e.frente.id,
      lineas: [{ articuloId: e.bentonita.id, cantidad: 25 }],
    });
    expect(await saldo(e.bentonita.id, e.frente.id)).toBe(0);
    const info = await consultarDespachoPorToken(token);
    await confirmarDespachoDirecto({ token, nombrePerforador: "Ana", fotos: { recibido: [foto()] }, lineas: info.lineas.map((l) => ({ lineaId: l.lineaId })) });
    expect(await saldo(e.bentonita.id, e.frente.id)).toBe(25);
  });
});

describe("Bajas y venta como chatarra", () => {
  it("la chatarra retirada en campo solo se vende cuando llega a bodega", async () => {
    const [b1, b2, b3] = await comprarBrocas(e, e.brocaNQ.id, 3);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b1.id }, { itemId: b2.id }] });
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal01.id, lineas: [{ itemId: b3.id, itemRetiradoId: b1.id }] });

    await expect(venderChatarra({ usuarioId: e.supervisor.id, comprador: "Chatarrería", valorVenta: 50_000, itemIds: [b1.id] })).rejects.toMatchObject({
      codigo: "ITEM_NO_DISPONIBLE",
    });
    await recibirChatarra({ usuarioId: e.supervisor.id, itemIds: [b1.id] });
    await venderChatarra({ usuarioId: e.supervisor.id, comprador: "Chatarrería", valorVenta: 50_000, itemIds: [b1.id] });
    expect((await prisma.item.findUniqueOrThrow({ where: { id: b1.id } })).estado).toBe("VENDIDO_CHATARRA");
  });

  it("tubería torcida se da de baja por cantidad", async () => {
    await registrarEntrada({ usuarioId: e.supervisor.id, bodegaId: e.bodega.id, lineas: [{ articuloId: e.tuboNQ.id, cantidad: 20 }] });
    await darDeBaja({ usuarioId: e.supervisor.id, origenId: e.bodega.id, motivo: "Tubos torcidos", lineas: [{ articuloId: e.tuboNQ.id, cantidad: 3 }] });
    expect(await saldo(e.tuboNQ.id, e.bodega.id)).toBe(17);
    const baja = await prisma.ubicacion.findFirstOrThrow({ where: { tipo: "BAJA" } });
    expect(await saldo(e.tuboNQ.id, baja.id)).toBe(3);
  });
});

describe("Hoja de vida con información incompleta", () => {
  it("calcula la completitud: conocido vale 1, estimado 0,5, desconocido 0", () => {
    const pct = calcularCompletitud("MOTOBOMBA", {
      marca: { valor: "Boart", confianza: "CONOCIDO" },
      pesoKg: { valor: 60, confianza: "ESTIMADO" },
      modelo: { valor: null, confianza: "DESCONOCIDO" },
    });
    expect(pct).toBe(Math.round((1.5 / 11) * 100)); // la motobomba tiene 11 campos en su ficha
  });
});
