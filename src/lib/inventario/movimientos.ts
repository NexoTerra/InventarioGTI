/**
 * Servicio de movimientos: única puerta para cambiar existencias.
 * Cada operación corre en UNA transacción: o se aplica completa o no se aplica nada.
 */
import { randomBytes } from "node:crypto";
import {
  Prisma,
  type Articulo,
  type EstadoItem,
  type Item,
  type Rol,
  type TipoCorte,
  type TipoMovimiento,
  type TipoUbicacion,
  type Ubicacion,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { ErrorNegocio, traducirErrorDB } from "./errores";
import { calcularCompletitud, type DatosTecnicos } from "./completitud";
import { esPerforadora } from "./fichas";
import { eliminarArchivo, guardarArchivo, type ArchivoGuardado, type ArchivoSubido } from "@/lib/archivos";

export type Tx = Prisma.TransactionClient;

export const MAX_POR_TIPO_Y_LINEA = 2;
/** Brocas y zapatas traen serial de fábrica legible; los escariadores no. */
export const REQUIERE_SERIAL: TipoCorte[] = ["BROCA", "ZAPATA"];
const DIAS_VIGENCIA_LINK = 7;
/** El supervisor es también almacenista y administrador: es el único que registra movimientos. */
export const OPERA: Rol[] = ["SUPERVISOR"];
/** Hojas de vida, mantenimientos, documentos y administración: supervisor y administrador de plataforma. */
export const GESTIONA: Rol[] = ["SUPERVISOR", "ADMIN"];

// ───────────────────────────── Tipos de entrada ─────────────────────────────

export type DatosItemNuevo = {
  codigoInterno?: string;
  nombre?: string;
  codigoHojaVida?: string;
  serialFabricante?: string;
  marca?: string;
  modelo?: string;
  anioFabricacion?: number;
  lineasHabilitadas?: Prisma.ItemCreatelineasHabilitadasInput["set"];
  datosTecnicos?: DatosTecnicos;
  notas?: string;
  /** Solo cargas históricas: unidad registrada en un acta sin serial; se verifica al volver a bodega. */
  serialPendiente?: boolean;
};

export type LineaEntrada = {
  articuloId: string;
  /** Para artículos por cantidad. En serializados se toma de `items.length`. */
  cantidad?: number;
  costoUnitario?: number;
  items?: DatosItemNuevo[];
};

export type LineaSalida =
  | { articuloId: string; cantidad: number }
  | {
      itemId: string;
      /** Reemplazo: herramienta vieja que sale del taladro destino y se da de baja. */
      itemRetiradoId?: string;
      observacion?: string;
    };

// ───────────────────────────── Utilidades internas ─────────────────────────────

export async function ejecutar<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  try {
    return await prisma.$transaction(fn, { isolationLevel: "ReadCommitted", timeout: 20_000 });
  } catch (e) {
    throw traducirErrorDB(e);
  }
}

export async function exigirRol(tx: Tx, usuarioId: string, roles: Rol[]) {
  const u = await tx.usuario.findUnique({ where: { id: usuarioId } });
  if (!u || !u.activo) throw new ErrorNegocio("SIN_PERMISO", "Usuario no válido");
  if (!roles.includes(u.rol)) {
    throw new ErrorNegocio("SIN_PERMISO", `Esta operación requiere rol ${roles.join(" o ")}`);
  }
  return u;
}

/** Ubicaciones del sistema (BAJA, EXTERNA, TRANSITO): se crean si no existen. */
export async function ubicacionSistema(tx: Tx, tipo: TipoUbicacion, nombre: string) {
  const u = await tx.ubicacion.findFirst({ where: { tipo, nombre: { equals: nombre, mode: "insensitive" } } });
  return u ?? tx.ubicacion.create({ data: { tipo, nombre } });
}

export const nombreBaja = "Chatarra (pendiente de venta)";
export const nombreExterna = "Externo (proveedores / compradores)";

const PREFIJO: Record<string, string> = {
  BROCA: "BRO",
  ZAPATA: "ZAP",
  ESCARIADOR: "ESC",
  TALADRO: "TAL",
  TRIPODE: "TRI",
  MOTOBOMBA: "MOT",
  EQUIPO_MANUAL: "EQM",
  OTRO: "ACT",
};

async function generarCodigo(tx: Tx, a: Articulo): Promise<string> {
  const base = PREFIJO[a.tipoCorte ?? a.tipoActivo ?? "OTRO"] ?? "ITM";
  const prefijo = a.linea ? `${base}-${a.linea}-` : `${base}-`;
  const n = await tx.item.count({ where: { codigoInterno: { startsWith: prefijo } } });
  return `${prefijo}${String(n + 1).padStart(4, "0")}`;
}

export async function crearItem(tx: Tx, a: Articulo, ubicacionId: string, estado: EstadoItem, d: DatosItemNuevo, costo?: number) {
  if (!a.serializado) throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre} no es serializado`);
  const serial = d.serialFabricante?.trim().toLocaleUpperCase("es-CO") || undefined;
  if (a.tipoCorte && REQUIERE_SERIAL.includes(a.tipoCorte) && !serial && !d.serialPendiente) {
    throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre}: el serial de fábrica es obligatorio`);
  }
  if (serial && (await tx.item.findFirst({ where: { articuloId: a.id, serialFabricante: serial } }))) {
    throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre}: ya existe una unidad con serial ${serial}`);
  }
  const datosTecnicos = d.datosTecnicos ?? {};
  const item = await tx.item.create({
    data: {
      articuloId: a.id,
      codigoInterno: d.codigoInterno ?? (await generarCodigo(tx, a)),
      nombre: d.nombre?.trim() || undefined,
      codigoHojaVida: d.codigoHojaVida?.trim() || undefined,
      serialFabricante: serial,
      marca: d.marca,
      modelo: d.modelo,
      anioFabricacion: d.anioFabricacion,
      tipoCorte: a.tipoCorte,
      linea: a.linea,
      lineasHabilitadas: d.lineasHabilitadas ?? (esPerforadora(a.tipoActivo) ? ["AW", ...(a.linea && a.linea !== "AW" ? [a.linea] : [])] : []),
      estado,
      ubicacionId,
      datosTecnicos: datosTecnicos as Prisma.InputJsonValue,
      completitudPct: calcularCompletitud(a.tipoActivo, datosTecnicos),
      costoAdquisicion: costo,
      notas: d.notas,
    },
  });
  // Todo equipo de perforación (taladro o trípode) es también una ubicación.
  if (esPerforadora(a.tipoActivo)) {
    const nombre = item.nombre ? `${item.codigoInterno} ${item.nombre}` : item.codigoInterno;
    const clase = a.tipoActivo === "TRIPODE" ? "Trípode" : "Taladro";
    await tx.ubicacion.create({ data: { tipo: "TALADRO", nombre: `${clase} ${nombre}`, taladroId: item.id } });
  }
  return item;
}

export async function sumarSaldo(tx: Tx, articuloId: string, ubicacionId: string, cantidad: number) {
  await tx.saldo.upsert({
    where: { articuloId_ubicacionId: { articuloId, ubicacionId } },
    create: { articuloId, ubicacionId, cantidad },
    update: { cantidad: { increment: cantidad } },
  });
}

export async function restarSaldo(tx: Tx, a: Articulo, ubicacion: Ubicacion, cantidad: number) {
  const r = await tx.saldo.updateMany({
    where: { articuloId: a.id, ubicacionId: ubicacion.id, cantidad: { gte: cantidad } },
    data: { cantidad: { decrement: cantidad } },
  });
  if (r.count === 0) {
    const s = await tx.saldo.findUnique({ where: { articuloId_ubicacionId: { articuloId: a.id, ubicacionId: ubicacion.id } } });
    throw new ErrorNegocio(
      "STOCK_INSUFICIENTE",
      `No hay suficiente ${a.nombre} en ${ubicacion.nombre}: disponible ${s?.cantidad ?? 0}, solicitado ${cantidad}`,
    );
  }
}

/** Mueve un ítem verificando que siga en el origen esperado (evita dobles despachos). */
export async function moverItem(tx: Tx, itemId: string, desdeId: string, hacia: Ubicacion, estado: EstadoItem, extra: Prisma.ItemUpdateManyMutationInput = {}) {
  const r = await tx.item.updateMany({
    where: { id: itemId, ubicacionId: desdeId },
    data: { ubicacionId: hacia.id, estado, ...extra },
  });
  if (r.count === 0) throw new ErrorNegocio("ITEM_NO_DISPONIBLE", "El ítem ya no está en la ubicación de origen");
}

function estadoSegunDestino(u: Ubicacion): EstadoItem {
  switch (u.tipo) {
    case "BODEGA":
      return "DISPONIBLE";
    case "TALLER":
      return "EN_MANTENIMIENTO";
    case "TRANSITO":
      return "EN_TRANSITO";
    case "BAJA":
      return "BAJA_PENDIENTE_VENTA";
    default:
      return "ASIGNADO";
  }
}

/** Herramientas de corte del mismo tipo y línea que hay hoy en un taladro. */
export async function herramientasEnTaladro(tx: Tx | typeof prisma, ubicacionTaladroId: string, tipoCorte: Item["tipoCorte"], linea: Item["linea"]) {
  return tx.item.findMany({
    where: { ubicacionId: ubicacionTaladroId, tipoCorte, linea },
    orderBy: { fechaIngreso: "asc" },
  });
}

/**
 * Lleva una herramienta de corte a un taladro aplicando la REGLA DE ORO.
 * Si el taladro ya tiene el máximo del mismo tipo y línea, exige `itemRetiradoId`,
 * que sale primero del taladro a BAJA (chatarra) y luego entra la nueva.
 */
export async function asignarHerramientaATaladro(
  tx: Tx,
  item: Item,
  desdeId: string,
  taladro: Ubicacion,
  itemRetiradoId: string | undefined,
  retiroEnCampo: boolean,
): Promise<string | undefined> {
  const taladroItem = await tx.item.findUniqueOrThrow({ where: { id: taladro.taladroId! } });
  if (!item.linea || !taladroItem.lineasHabilitadas.includes(item.linea)) {
    throw new ErrorNegocio(
      "LINEA_NO_HABILITADA",
      `El taladro ${taladroItem.codigoInterno} no trabaja la línea ${item.linea ?? "(sin línea)"}`,
    );
  }
  const actuales = await herramientasEnTaladro(tx, taladro.id, item.tipoCorte, item.linea);

  if (itemRetiradoId) {
    const viejo = actuales.find((v) => v.id === itemRetiradoId);
    if (!viejo) {
      throw new ErrorNegocio(
        "DATOS_INVALIDOS",
        `La herramienta a retirar debe ser una ${item.tipoCorte} ${item.linea} que esté hoy en el taladro ${taladroItem.codigoInterno}`,
      );
    }
    const baja = await ubicacionSistema(tx, "BAJA", nombreBaja);
    await moverItem(tx, viejo.id, taladro.id, baja, "BAJA_PENDIENTE_VENTA", { recibidoEnBodega: !retiroEnCampo });
  } else if (actuales.length >= MAX_POR_TIPO_Y_LINEA) {
    throw new ErrorNegocio(
      "REGLA_DE_ORO",
      `El taladro ${taladroItem.codigoInterno} ya tiene ${actuales.length} ${item.tipoCorte} ${item.linea} ` +
        `(${actuales.map((a) => a.codigoInterno).join(", ")}). Indique cuál se entrega para darla de baja.`,
    );
  }

  await moverItem(tx, item.id, desdeId, taladro, "ASIGNADO");
  return itemRetiradoId;
}

async function notificarDirectores(tx: Tx, movimientoId: string, asunto: string, cuerpo: string) {
  const directores = await tx.usuario.findMany({ where: { rol: "DIRECTOR", activo: true } });
  if (directores.length === 0) return;
  await tx.notificacion.createMany({
    data: directores.map((d) => ({ destinatario: d.email, asunto, cuerpo, movimientoId })),
  });
}

export async function auditar(tx: Tx, usuarioId: string | null, accion: string, entidadId: string, datos?: unknown) {
  await tx.auditoria.create({
    data: { usuarioId, accion, entidad: "Movimiento", entidadId, datos: (datos ?? undefined) as Prisma.InputJsonValue },
  });
}

// ───────────────────────────── Entradas ─────────────────────────────

/** Entrada por compra a bodega (o carga de inventario inicial con tipo AJUSTE). */
export async function registrarEntrada(p: {
  usuarioId: string;
  bodegaId: string;
  tipo?: Extract<TipoMovimiento, "ENTRADA_COMPRA" | "AJUSTE">;
  proveedorId?: string;
  numeroFactura?: string;
  observaciones?: string;
  lineas: LineaEntrada[];
}) {
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    const bodega = await tx.ubicacion.findUniqueOrThrow({ where: { id: p.bodegaId } });
    if (bodega.tipo !== "BODEGA") throw new ErrorNegocio("DATOS_INVALIDOS", "Las entradas se reciben en una bodega");

    const mov = await tx.movimiento.create({
      data: {
        tipo: p.tipo ?? "ENTRADA_COMPRA",
        destinoId: bodega.id,
        proveedorId: p.proveedorId,
        numeroFactura: p.numeroFactura,
        observaciones: p.observaciones,
        registradoPorId: p.usuarioId,
      },
    });

    for (const l of p.lineas) {
      const a = await tx.articulo.findUniqueOrThrow({ where: { id: l.articuloId } });
      if (a.serializado) {
        if (!l.items?.length) throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre}: indique los datos de cada unidad`);
        for (const d of l.items) {
          const item = await crearItem(tx, a, bodega.id, "DISPONIBLE", d, l.costoUnitario);
          await tx.movimientoLinea.create({
            data: { movimientoId: mov.id, articuloId: a.id, itemId: item.id, cantidad: 1, costoUnitario: l.costoUnitario },
          });
        }
      } else {
        if (!l.cantidad || l.cantidad <= 0) throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre}: cantidad inválida`);
        await sumarSaldo(tx, a.id, bodega.id, l.cantidad);
        await tx.movimientoLinea.create({
          data: { movimientoId: mov.id, articuloId: a.id, cantidad: l.cantidad, costoUnitario: l.costoUnitario },
        });
      }
    }
    await auditar(tx, p.usuarioId, mov.tipo, mov.id);
    return mov;
  });
}

// ───────────────────────────── Salidas y traslados ─────────────────────────────

type ParamsMovimiento = {
  usuarioId: string;
  origenId: string;
  destinoId: string;
  proyectoId?: string;
  observaciones?: string;
  lineas: LineaSalida[];
};

async function moverEntreUbicaciones(tx: Tx, tipo: TipoMovimiento, p: ParamsMovimiento) {
  const origen = await tx.ubicacion.findUniqueOrThrow({ where: { id: p.origenId } });
  const destino = await tx.ubicacion.findUniqueOrThrow({ where: { id: p.destinoId } });
  if (origen.id === destino.id) throw new ErrorNegocio("DATOS_INVALIDOS", "Origen y destino son iguales");
  if (!p.lineas.length) throw new ErrorNegocio("DATOS_INVALIDOS", "El movimiento no tiene líneas");

  const mov = await tx.movimiento.create({
    data: {
      tipo,
      origenId: origen.id,
      destinoId: destino.id,
      proyectoId: p.proyectoId ?? destino.proyectoId ?? origen.proyectoId,
      observaciones: p.observaciones,
      registradoPorId: p.usuarioId,
    },
  });

  // Primero los retiros (reemplazos) y luego las entradas al taladro, línea por línea.
  for (const l of p.lineas) {
    if ("itemId" in l) {
      const item = await tx.item.findUniqueOrThrow({ where: { id: l.itemId } });
      if (item.ubicacionId !== origen.id) {
        throw new ErrorNegocio("ITEM_NO_DISPONIBLE", `${item.codigoInterno} no está en ${origen.nombre}`);
      }
      if (item.estado === "BAJA_PENDIENTE_VENTA" || item.estado === "VENDIDO_CHATARRA") {
        throw new ErrorNegocio("ITEM_NO_DISPONIBLE", `${item.codigoInterno} está dado de baja`);
      }
      let retirado: string | undefined;
      if (destino.tipo === "TALADRO" && item.tipoCorte) {
        retirado = await asignarHerramientaATaladro(tx, item, origen.id, destino, l.itemRetiradoId, true);
      } else {
        if (l.itemRetiradoId) throw new ErrorNegocio("DATOS_INVALIDOS", "Solo se retira herramienta al asignar a un taladro");
        await moverItem(tx, item.id, origen.id, destino, estadoSegunDestino(destino));
      }
      await tx.movimientoLinea.create({
        data: { movimientoId: mov.id, articuloId: item.articuloId, itemId: item.id, cantidad: 1, itemRetiradoId: retirado, observacion: l.observacion },
      });
    } else {
      const a = await tx.articulo.findUniqueOrThrow({ where: { id: l.articuloId } });
      if (a.serializado) throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre} es serializado: seleccione las unidades`);
      if (!(l.cantidad > 0)) throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre}: cantidad inválida`);
      await restarSaldo(tx, a, origen, l.cantidad);
      await sumarSaldo(tx, a.id, destino.id, l.cantidad);
      await tx.movimientoLinea.create({ data: { movimientoId: mov.id, articuloId: a.id, cantidad: l.cantidad } });
    }
  }
  await auditar(tx, p.usuarioId, tipo, mov.id);
  return mov;
}

async function resumenMovimiento(tx: Tx, movimientoId: string) {
  const m = await tx.movimiento.findUniqueOrThrow({
    where: { id: movimientoId },
    include: {
      origen: true,
      destino: true,
      proveedor: true,
      registradoPor: true,
      lineas: { include: { articulo: true, item: true, itemRetirado: true } },
    },
  });
  const lineas = m.lineas.map((l) => {
    const qu = l.item ? l.item.codigoInterno : `${l.cantidad} ${l.articulo.unidad}`;
    const ret = l.itemRetirado ? ` — reemplaza a ${l.itemRetirado.codigoInterno} (a baja)` : "";
    return `• ${l.articulo.nombre}: ${qu}${ret}`;
  });
  return [
    `Movimiento #${m.consecutivo} (${m.tipo})`,
    `Registró: ${m.registradoPor.nombre}`,
    `Origen: ${m.origen?.nombre ?? m.proveedor?.nombre ?? "-"}`,
    `Destino: ${m.destino?.nombre ?? "-"}`,
    m.observaciones ? `Observaciones: ${m.observaciones}` : "",
    "",
    ...lineas,
  ]
    .filter((x) => x !== undefined)
    .join("\n");
}

/** Despacho de bodega a proyecto o taladro. Solo lo hace el supervisor; se notifica al director. */
export async function despachar(p: ParamsMovimiento) {
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    const mov = await moverEntreUbicaciones(tx, "DESPACHO", p);
    await notificarDirectores(tx, mov.id, `Despacho #${mov.consecutivo}`, await resumenMovimiento(tx, mov.id));
    return mov;
  });
}

/** Traslado entre ubicaciones (proyecto a proyecto, taladro a taladro, a taller). Solo el supervisor. */
export async function trasladar(p: ParamsMovimiento) {
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    return moverEntreUbicaciones(tx, "TRASLADO", p);
  });
}

/** Devolución de campo a bodega. */
export async function devolver(p: ParamsMovimiento) {
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    const destino = await tx.ubicacion.findUniqueOrThrow({ where: { id: p.destinoId } });
    if (destino.tipo !== "BODEGA") throw new ErrorNegocio("DATOS_INVALIDOS", "Las devoluciones llegan a una bodega");
    return moverEntreUbicaciones(tx, "DEVOLUCION", p);
  });
}

/** Consumo de insumos en un proyecto (bentonita, polímeros...). Descarga sin destino. */
export async function registrarConsumo(p: {
  usuarioId: string;
  ubicacionId: string;
  proyectoId?: string;
  observaciones?: string;
  lineas: { articuloId: string; cantidad: number }[];
}) {
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    const ub = await tx.ubicacion.findUniqueOrThrow({ where: { id: p.ubicacionId } });
    const mov = await tx.movimiento.create({
      data: { tipo: "CONSUMO", origenId: ub.id, proyectoId: p.proyectoId ?? ub.proyectoId, observaciones: p.observaciones, registradoPorId: p.usuarioId },
    });
    for (const l of p.lineas) {
      const a = await tx.articulo.findUniqueOrThrow({ where: { id: l.articuloId } });
      if (a.serializado) throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre} es serializado: use baja`);
      await restarSaldo(tx, a, ub, l.cantidad);
      await tx.movimientoLinea.create({ data: { movimientoId: mov.id, articuloId: a.id, cantidad: l.cantidad } });
    }
    await auditar(tx, p.usuarioId, "CONSUMO", mov.id);
    return mov;
  });
}

// ───────────────────────────── Bajas y chatarra ─────────────────────────────

/** Baja de ítems o cantidades (ej. tubería torcida). Quedan como chatarra pendiente de venta. */
export async function darDeBaja(p: {
  usuarioId: string;
  origenId: string;
  motivo: string;
  lineas: ({ itemId: string } | { articuloId: string; cantidad: number })[];
}) {
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    const baja = await ubicacionSistema(tx, "BAJA", nombreBaja);
    const origen = await tx.ubicacion.findUniqueOrThrow({ where: { id: p.origenId } });
    const enBodega = origen.tipo === "BODEGA";
    const mov = await tx.movimiento.create({
      data: { tipo: "BAJA", origenId: origen.id, destinoId: baja.id, observaciones: p.motivo, registradoPorId: p.usuarioId },
    });
    for (const l of p.lineas) {
      if ("itemId" in l) {
        const item = await tx.item.findUniqueOrThrow({ where: { id: l.itemId } });
        await moverItem(tx, item.id, origen.id, baja, "BAJA_PENDIENTE_VENTA", { recibidoEnBodega: enBodega });
        await tx.movimientoLinea.create({ data: { movimientoId: mov.id, articuloId: item.articuloId, itemId: item.id, cantidad: 1 } });
      } else {
        const a = await tx.articulo.findUniqueOrThrow({ where: { id: l.articuloId } });
        await restarSaldo(tx, a, origen, l.cantidad);
        await sumarSaldo(tx, a.id, baja.id, l.cantidad);
        await tx.movimientoLinea.create({ data: { movimientoId: mov.id, articuloId: a.id, cantidad: l.cantidad } });
      }
    }
    await auditar(tx, p.usuarioId, "BAJA", mov.id, { motivo: p.motivo });
    return mov;
  });
}

/** Marca que la chatarra retirada en campo ya llegó físicamente a bodega. */
export async function recibirChatarra(p: { usuarioId: string; itemIds: string[] }) {
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    const r = await tx.item.updateMany({
      where: { id: { in: p.itemIds }, estado: "BAJA_PENDIENTE_VENTA" },
      data: { recibidoEnBodega: true },
    });
    if (r.count !== p.itemIds.length) throw new ErrorNegocio("DATOS_INVALIDOS", "Algún ítem no está pendiente de venta");
    return r.count;
  });
}

/** Venta como chatarra de lo dado de baja. Exige que esté físicamente en bodega. */
export async function venderChatarra(p: {
  usuarioId: string;
  comprador: string;
  valorVenta?: number;
  itemIds?: string[];
  cantidades?: { articuloId: string; cantidad: number }[];
}) {
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    const baja = await ubicacionSistema(tx, "BAJA", nombreBaja);
    const externa = await ubicacionSistema(tx, "EXTERNA", nombreExterna);
    const mov = await tx.movimiento.create({
      data: {
        tipo: "VENTA_CHATARRA",
        origenId: baja.id,
        destinoId: externa.id,
        valorVenta: p.valorVenta,
        observaciones: `Comprador: ${p.comprador}`,
        registradoPorId: p.usuarioId,
      },
    });
    for (const id of p.itemIds ?? []) {
      const item = await tx.item.findUniqueOrThrow({ where: { id } });
      if (!item.recibidoEnBodega) {
        throw new ErrorNegocio("ITEM_NO_DISPONIBLE", `${item.codigoInterno} aún no ha llegado de campo a bodega`);
      }
      await moverItem(tx, id, baja.id, externa, "VENDIDO_CHATARRA");
      await tx.movimientoLinea.create({ data: { movimientoId: mov.id, articuloId: item.articuloId, itemId: id, cantidad: 1 } });
    }
    for (const c of p.cantidades ?? []) {
      const a = await tx.articulo.findUniqueOrThrow({ where: { id: c.articuloId } });
      await restarSaldo(tx, a, baja, c.cantidad);
      await tx.movimientoLinea.create({ data: { movimientoId: mov.id, articuloId: a.id, cantidad: c.cantidad } });
    }
    await auditar(tx, p.usuarioId, "VENTA_CHATARRA", mov.id);
    return mov;
  });
}

// ───────────────────────────── Despacho directo proveedor → campo ─────────────────────────────

/**
 * El supervisor registra lo que el proveedor despacha directo a campo y obtiene un link
 * para que el perforador confirme lo recibido (seriales y, si aplica, qué herramienta entrega).
 * No mueve existencias hasta que el perforador confirma.
 */
export async function crearDespachoDirecto(p: {
  usuarioId: string;
  proveedorId: string;
  destinoId: string;
  numeroFactura?: string;
  observaciones?: string;
  lineas: { articuloId: string; cantidad: number; costoUnitario?: number }[];
}) {
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    const destino = await tx.ubicacion.findUniqueOrThrow({ where: { id: p.destinoId } });
    if (!["TALADRO", "PROYECTO"].includes(destino.tipo)) {
      throw new ErrorNegocio("DATOS_INVALIDOS", "El despacho directo va a un taladro o a un proyecto");
    }
    const token = randomBytes(24).toString("base64url");
    const mov = await tx.movimiento.create({
      data: {
        tipo: "DESPACHO_DIRECTO",
        estado: "PENDIENTE_CONFIRMACION",
        destinoId: destino.id,
        proyectoId: destino.proyectoId,
        proveedorId: p.proveedorId,
        numeroFactura: p.numeroFactura,
        observaciones: p.observaciones,
        registradoPorId: p.usuarioId,
        tokenConfirmacion: token,
        tokenExpiraEn: new Date(Date.now() + DIAS_VIGENCIA_LINK * 86_400_000),
      },
    });
    for (const l of p.lineas) {
      await tx.articulo.findUniqueOrThrow({ where: { id: l.articuloId } });
      if (!(l.cantidad > 0)) throw new ErrorNegocio("DATOS_INVALIDOS", "Cantidad inválida");
      await tx.movimientoLinea.create({
        data: { movimientoId: mov.id, articuloId: l.articuloId, cantidad: l.cantidad, costoUnitario: l.costoUnitario },
      });
    }
    await notificarDirectores(tx, mov.id, `Despacho directo #${mov.consecutivo} (pendiente de confirmar en campo)`, await resumenMovimiento(tx, mov.id));
    await auditar(tx, p.usuarioId, "DESPACHO_DIRECTO_CREADO", mov.id);
    const base = process.env.APP_URL ?? "http://localhost:3000";
    return { movimiento: mov, token, url: `${base}/confirmar/${token}` };
  });
}

/** Lo que ve el perforador al abrir el link (sin iniciar sesión). */
export async function consultarDespachoPorToken(token: string) {
  const mov = await prisma.movimiento.findUnique({
    where: { tokenConfirmacion: token },
    include: { destino: true, proveedor: true, lineas: { include: { articulo: true } } },
  });
  if (!mov || mov.estado !== "PENDIENTE_CONFIRMACION" || !mov.tokenExpiraEn || mov.tokenExpiraEn < new Date()) {
    throw new ErrorNegocio("LINK_INVALIDO", "El link no existe, ya fue usado o venció");
  }
  const lineas = await Promise.all(
    mov.lineas.map(async (l) => {
      const esCorteATaladro = mov.destino?.tipo === "TALADRO" && !!l.articulo.tipoCorte;
      const actuales = esCorteATaladro
        ? await herramientasEnTaladro(prisma, mov.destino!.id, l.articulo.tipoCorte, l.articulo.linea)
        : [];
      const llegan = Number(l.cantidad);
      return {
        lineaId: l.id,
        articulo: l.articulo,
        cantidad: llegan,
        /** Herramientas que hoy tiene el taladro (para elegir cuál se entrega). */
        actualesEnTaladro: actuales.map((a) => ({ id: a.id, codigoInterno: a.codigoInterno, serial: a.serialFabricante })),
        /** Cuántas viejas debe entregar como mínimo para cumplir la regla de oro. */
        retirosMinimos: esCorteATaladro ? Math.max(0, actuales.length + llegan - MAX_POR_TIPO_Y_LINEA) : 0,
      };
    }),
  );
  return { movimiento: mov, lineas };
}

/** El perforador confirma: se crean las unidades en campo y se aplican los reemplazos. */
export async function confirmarDespachoDirecto(p: {
  token: string;
  nombrePerforador: string;
  /** Fotos obligatorias: al menos una de lo recibido y una por cada herramienta entregada. */
  fotos: { recibido: ArchivoSubido[]; entregadas?: Record<string, ArchivoSubido> };
  lineas: {
    lineaId: string;
    /** Una entrada por unidad recibida (serializados). */
    unidades?: { serialFabricante?: string }[];
    /** Herramientas viejas que entrega a cambio (regla de oro). */
    retiros?: string[];
  }[];
}) {
  if (!p.nombrePerforador?.trim()) throw new ErrorNegocio("DATOS_INVALIDOS", "Indique su nombre");
  if (!p.fotos?.recibido?.length) throw new ErrorNegocio("DATOS_INVALIDOS", "Adjunte al menos una foto de lo recibido");
  const retirosPedidos = p.lineas.flatMap((l) => l.retiros ?? []);
  const sinFoto = retirosPedidos.filter((id) => !p.fotos.entregadas?.[id]);
  if (sinFoto.length) throw new ErrorNegocio("DATOS_INVALIDOS", "Adjunte una foto de cada herramienta que entrega");

  // Los archivos se guardan antes de la transacción; si la transacción falla se eliminan.
  const guardados: ArchivoGuardado[] = [];
  const guardar = async (f: ArchivoSubido) => {
    const g = await guardarArchivo(f);
    guardados.push(g);
    return g;
  };
  try {
    const recibidos = await Promise.all(p.fotos.recibido.map(guardar));
    const entregadas = Object.fromEntries(
      await Promise.all(retirosPedidos.map(async (id) => [id, await guardar(p.fotos.entregadas![id])] as const)),
    );
    return await confirmarDespachoDirectoTx(p, recibidos, entregadas);
  } catch (e) {
    await Promise.all(guardados.map((g) => eliminarArchivo(g.clave)));
    throw e;
  }
}

async function confirmarDespachoDirectoTx(
  p: Parameters<typeof confirmarDespachoDirecto>[0],
  recibidos: ArchivoGuardado[],
  entregadas: Record<string, ArchivoGuardado>,
) {
  return ejecutar(async (tx) => {
    // Bloquea el movimiento para que el link solo se use una vez.
    const filas = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Movimiento"
       WHERE "tokenConfirmacion" = ${p.token}
         AND "estado" = 'PENDIENTE_CONFIRMACION'
         AND "tokenExpiraEn" > now()
       FOR UPDATE`;
    if (filas.length === 0) throw new ErrorNegocio("LINK_INVALIDO", "El link no existe, ya fue usado o venció");
    const mov = await tx.movimiento.findUniqueOrThrow({
      where: { id: filas[0].id },
      include: { destino: true, lineas: { include: { articulo: true } } },
    });
    const destino = mov.destino!;
    const externa = await ubicacionSistema(tx, "EXTERNA", nombreExterna);

    for (const l of mov.lineas) {
      const resp = p.lineas.find((r) => r.lineaId === l.id);
      const a = l.articulo;
      const cantidad = Number(l.cantidad);
      if (!a.serializado) {
        await sumarSaldo(tx, a.id, destino.id, cantidad);
        continue;
      }
      const unidades = resp?.unidades ?? [];
      if (unidades.length !== cantidad) {
        throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre}: registre ${cantidad} unidad(es), recibió ${unidades.length}`);
      }
      const retiros = [...(resp?.retiros ?? [])];
      const creados: string[] = [];
      for (const u of unidades) {
        // Se crea en "Externo" y se mueve al destino para pasar por la misma validación.
        const item = await crearItem(tx, a, externa.id, "EN_TRANSITO", { serialFabricante: u.serialFabricante }, l.costoUnitario ? Number(l.costoUnitario) : undefined);
        if (destino.tipo === "TALADRO" && a.tipoCorte) {
          // Usa las que entrega el perforador; si el taladro está lleno y no entregó, falla la regla.
          const retiro = retiros.shift();
          const r = await asignarHerramientaATaladro(tx, item, externa.id, destino, retiro, true);
          if (r) await tx.movimientoLinea.create({ data: { movimientoId: mov.id, articuloId: a.id, itemId: item.id, cantidad: 1, itemRetiradoId: r } });
          else creados.push(item.id);
        } else {
          await moverItem(tx, item.id, externa.id, destino, "ASIGNADO");
          creados.push(item.id);
        }
      }
      if (retiros.length) {
        throw new ErrorNegocio("DATOS_INVALIDOS", "Se indicaron más herramientas a retirar que unidades recibidas");
      }
      // La línea genérica pasa a representar unidades concretas.
      await tx.movimientoLinea.delete({ where: { id: l.id } });
      for (const id of creados) {
        await tx.movimientoLinea.create({ data: { movimientoId: mov.id, articuloId: a.id, itemId: id, cantidad: 1, costoUnitario: l.costoUnitario } });
      }
    }

    const actualizado = await tx.movimiento.update({
      where: { id: mov.id },
      data: { estado: "CONFIRMADO", origenId: externa.id, confirmadoPorNombre: p.nombrePerforador.trim(), confirmadoEn: new Date() },
    });
    const doc = (g: ArchivoGuardado, titulo: string, itemId?: string) =>
      tx.documento.create({
        data: { tipo: "FOTO", titulo, archivoUrl: g.url, nombreArchivo: g.nombreArchivo, mime: g.mime, tamanoBytes: g.tamanoBytes, movimientoId: mov.id, itemId },
      });
    for (const g of recibidos) await doc(g, `Recibido en campo — despacho #${mov.consecutivo}`);
    for (const [itemId, g] of Object.entries(entregadas)) await doc(g, `Entregada para baja — despacho #${mov.consecutivo}`, itemId);
    await auditar(tx, null, "DESPACHO_DIRECTO_CONFIRMADO", mov.id, { perforador: p.nombrePerforador });
    return actualizado;
  });
}

// ───────────────────────────── Ajuste por conteo físico ─────────────────────────────

/**
 * Ajusta las existencias por cantidad de una ubicación al valor contado físicamente.
 * Lo hace el administrador (que es el supervisor). La línea guarda la diferencia (+/-).
 */
export async function ajustarPorConteo(p: {
  usuarioId: string;
  ubicacionId: string;
  motivo: string;
  conteos: { articuloId: string; cantidadContada: number }[];
}) {
  if (!p.motivo?.trim()) throw new ErrorNegocio("DATOS_INVALIDOS", "Indique el motivo del ajuste");
  return ejecutar(async (tx) => {
    await exigirRol(tx, p.usuarioId, OPERA);
    const ub = await tx.ubicacion.findUniqueOrThrow({ where: { id: p.ubicacionId } });
    const mov = await tx.movimiento.create({
      data: { tipo: "AJUSTE", origenId: ub.id, destinoId: ub.id, observaciones: p.motivo, registradoPorId: p.usuarioId },
    });
    for (const c of p.conteos) {
      const a = await tx.articulo.findUniqueOrThrow({ where: { id: c.articuloId } });
      if (a.serializado) throw new ErrorNegocio("DATOS_INVALIDOS", `${a.nombre} es serializado: no se ajusta por cantidad`);
      if (c.cantidadContada < 0) throw new ErrorNegocio("DATOS_INVALIDOS", "La cantidad contada no puede ser negativa");
      const actual = Number(
        (await tx.saldo.findUnique({ where: { articuloId_ubicacionId: { articuloId: a.id, ubicacionId: ub.id } } }))?.cantidad ?? 0,
      );
      const diferencia = c.cantidadContada - actual;
      if (diferencia === 0) continue;
      await tx.saldo.upsert({
        where: { articuloId_ubicacionId: { articuloId: a.id, ubicacionId: ub.id } },
        create: { articuloId: a.id, ubicacionId: ub.id, cantidad: c.cantidadContada },
        update: { cantidad: c.cantidadContada },
      });
      await tx.movimientoLinea.create({
        data: { movimientoId: mov.id, articuloId: a.id, cantidad: diferencia, observacion: `Sistema: ${actual} → contado: ${c.cantidadContada}` },
      });
    }
    await auditar(tx, p.usuarioId, "AJUSTE", mov.id, { motivo: p.motivo });
    return mov;
  });
}
