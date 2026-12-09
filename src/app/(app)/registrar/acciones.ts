"use server";
import { revalidatePath } from "next/cache";
import { exigirSupervisor } from "@/lib/sesion";
import { ErrorNegocio } from "@/lib/inventario/errores";
import {
  crearDespachoDirecto,
  darDeBaja,
  despachar,
  devolver,
  recibirChatarra,
  registrarConsumo,
  registrarEntrada,
  trasladar,
  venderChatarra,
  type LineaSalida,
} from "@/lib/inventario/movimientos";
import { crearProveedor } from "@/lib/inventario/catalogo";
import { guardarArchivo } from "@/lib/archivos";
import { prisma } from "@/lib/db";

/** remision: ruta de la remisión con QR del movimiento recién registrado. */
export type Respuesta = { ok: true; mensaje: string; url?: string; remision?: string } | { ok: false; error: string } | null;

async function manejar(fn: () => Promise<{ mensaje: string; url?: string; remision?: string }>): Promise<Respuesta> {
  try {
    const r = await fn();
    revalidatePath("/", "layout");
    return { ok: true, ...r };
  } catch (e) {
    if (e instanceof ErrorNegocio) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Error inesperado. No se guardó nada." };
  }
}

const json = <T,>(f: FormData, k = "datos"): T => JSON.parse(String(f.get(k) ?? "{}")) as T;

type DatosSalida = {
  tipo: "DESPACHO" | "TRASLADO" | "DEVOLUCION" | "BAJA" | "CONSUMO";
  origenId: string;
  destinoId: string;
  observaciones?: string;
  lineas: LineaSalida[];
};

/** Despacho, traslado, devolución, baja y consumo comparten formulario. */
export async function registrarSalida(_: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(async () => {
    const u = await exigirSupervisor();
    const d = json<DatosSalida>(f);
    const base = { usuarioId: u.id, origenId: d.origenId, destinoId: d.destinoId, observaciones: d.observaciones, lineas: d.lineas };
    let m;
    switch (d.tipo) {
      case "DESPACHO":
        m = await despachar(base);
        return { mensaje: `Despacho #${m.consecutivo} registrado. Se envió aviso al director.` , remision: `/movimientos/${m.id}` };
      case "TRASLADO":
        m = await trasladar(base);
        return { mensaje: `Traslado #${m.consecutivo} registrado.` , remision: `/movimientos/${m.id}` };
      case "DEVOLUCION":
        m = await devolver(base);
        return { mensaje: `Devolución #${m.consecutivo} registrada.` , remision: `/movimientos/${m.id}` };
      case "BAJA":
        if (!d.observaciones?.trim()) throw new ErrorNegocio("DATOS_INVALIDOS", "Indique el motivo de la baja");
        m = await darDeBaja({
          usuarioId: u.id,
          origenId: d.origenId,
          motivo: d.observaciones,
          lineas: d.lineas.map((l) => ("itemId" in l ? { itemId: l.itemId } : l)),
        });
        return { mensaje: `Baja #${m.consecutivo} registrada. Queda como chatarra pendiente de venta.` , remision: `/movimientos/${m.id}` };
      case "CONSUMO":
        m = await registrarConsumo({
          usuarioId: u.id,
          ubicacionId: d.origenId,
          observaciones: d.observaciones,
          lineas: d.lineas.filter((l): l is { articuloId: string; cantidad: number } => "articuloId" in l),
        });
        return { mensaje: `Consumo #${m.consecutivo} registrado.` , remision: `/movimientos/${m.id}` };
    }
  });
}

type DatosEntrada = {
  bodegaId: string;
  proveedorId?: string;
  proveedorNuevo?: string;
  numeroFactura?: string;
  observaciones?: string;
  inventarioInicial?: boolean;
  lineas: { articuloId: string; cantidad?: number; seriales?: string[] }[];
};

export async function registrarEntradaAccion(_: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(async () => {
    const u = await exigirSupervisor();
    const d = json<DatosEntrada>(f);
    const proveedorId = d.proveedorNuevo?.trim() ? (await crearProveedor({ nombre: d.proveedorNuevo })).id : d.proveedorId || undefined;
    const articulos = await prisma.articulo.findMany({ where: { id: { in: d.lineas.map((l) => l.articuloId) } } });
    const m = await registrarEntrada({
      usuarioId: u.id,
      bodegaId: d.bodegaId,
      tipo: d.inventarioInicial ? "AJUSTE" : "ENTRADA_COMPRA",
      proveedorId,
      numeroFactura: d.numeroFactura,
      observaciones: d.observaciones,
      lineas: d.lineas.map((l) => {
        const a = articulos.find((x) => x.id === l.articuloId);
        if (!a?.serializado) return { articuloId: l.articuloId, cantidad: l.cantidad };
        const n = a.tipoCorte === "ESCARIADOR" ? (l.cantidad ?? 0) : (l.seriales?.length ?? 0);
        return {
          articuloId: l.articuloId,
          items: Array.from({ length: n }, (_, i) => ({ serialFabricante: l.seriales?.[i]?.trim().toUpperCase() })),
        };
      }),
    });
    const factura = f.get("factura");
    if (factura && typeof factura !== "string" && factura.size > 0) {
      const g = await guardarArchivo({ nombre: factura.name, mime: factura.type, contenido: Buffer.from(await factura.arrayBuffer()) });
      await prisma.documento.create({
        data: {
          tipo: "FACTURA",
          titulo: `Factura ${d.numeroFactura ?? ""} — entrada #${m.consecutivo}`.trim(),
          numero: d.numeroFactura,
          archivoUrl: g.url,
          nombreArchivo: g.nombreArchivo,
          mime: g.mime,
          tamanoBytes: g.tamanoBytes,
          movimientoId: m.id,
          proveedorId,
          subidoPorId: u.id,
        },
      });
    }
    return { mensaje: `Entrada #${m.consecutivo} registrada.` , remision: `/movimientos/${m.id}` };
  });
}

type DatosDirecto = {
  proveedorId?: string;
  proveedorNuevo?: string;
  destinoId: string;
  numeroFactura?: string;
  observaciones?: string;
  lineas: { articuloId: string; cantidad: number }[];
};

export async function registrarDespachoDirecto(_: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(async () => {
    const u = await exigirSupervisor();
    const d = json<DatosDirecto>(f);
    const proveedorId = d.proveedorNuevo?.trim() ? (await crearProveedor({ nombre: d.proveedorNuevo })).id : d.proveedorId;
    if (!proveedorId) throw new ErrorNegocio("DATOS_INVALIDOS", "Seleccione el proveedor");
    const r = await crearDespachoDirecto({ usuarioId: u.id, proveedorId, destinoId: d.destinoId, numeroFactura: d.numeroFactura, observaciones: d.observaciones, lineas: d.lineas });
    return { mensaje: `Despacho directo #${r.movimiento.consecutivo} creado. Envíe este link al perforador (vence en 7 días):`, url: r.url, remision: `/movimientos/${r.movimiento.id}` };
  });
}

export async function recibirChatarraAccion(itemId: string) {
  const u = await exigirSupervisor();
  await recibirChatarra({ usuarioId: u.id, itemIds: [itemId] });
  revalidatePath("/", "layout");
}

export async function venderChatarraAccion(_: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(async () => {
    const u = await exigirSupervisor();
    const itemIds = f.getAll("itemId").map(String);
    const cantidades = f
      .getAll("articuloId")
      .map(String)
      .map((articuloId) => ({ articuloId, cantidad: Number(f.get(`cantidad:${articuloId}`) ?? 0) }))
      .filter((c) => c.cantidad > 0);
    if (!itemIds.length && !cantidades.length) throw new ErrorNegocio("DATOS_INVALIDOS", "Seleccione qué se vende");
    const comprador = String(f.get("comprador") ?? "").trim();
    if (!comprador) throw new ErrorNegocio("DATOS_INVALIDOS", "Indique el comprador");
    const m = await venderChatarra({ usuarioId: u.id, comprador, itemIds, cantidades });
    return { mensaje: `Venta de chatarra #${m.consecutivo} registrada.` , remision: `/movimientos/${m.id}` };
  });
}
