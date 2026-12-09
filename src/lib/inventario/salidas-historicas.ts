/**
 * Carga de las "Salidas Grupales" en papel que existían antes del sistema.
 *
 * Cada acta describe lo que salió de bodega con un taladro (o trípode) hacia una obra.
 * Para que el kárdex cuente la historia completa, cada acta se registra como:
 *   1. AJUSTE en bodega: entra lo que el acta dice que salió (inventario previo al sistema).
 *   2. DESPACHO bodega → ubicación del taladro: las herramientas, accesorios, tubería y EPP.
 *   3. DESPACHO bodega → obra: el equipo principal, si todavía estaba en bodega.
 * Así la bodega queda en cero para esas cantidades y cada taladro con su dotación.
 * Es idempotente: un acta ya cargada (mismo número de salida) no se vuelve a cargar.
 */
import type { Articulo, Linea, Prisma, TipoControl, TipoCorte } from "@prisma/client";
import {
  OPERA,
  asignarHerramientaATaladro,
  auditar,
  crearItem,
  ejecutar,
  exigirRol,
  moverItem,
  restarSaldo,
  sumarSaldo,
  type Tx,
} from "./movimientos";
import { ErrorNegocio } from "./errores";
import { mayuscula } from "@/lib/mayusculas";

export type SalidaActa = {
  numero: string;
  equipo: string;
  destino: string;
  responsable: string;
  solicitadoPor: string;
  autorizadoPor: string;
  fechaSalida: string;
  retornoEstimado: string;
  fechaEmision: string;
  estado: string;
  observaciones: string;
  totalDeclarado: number;
  items: [categoria: string, descripcion: string, cantidad: number][];
};

/** Nombre del equipo en las actas → código interno en el sistema. */
export const EQUIPO_POR_NOMBRE: Record<string, string> = {
  RAMROD: "TAL-01",
  JOY: "TAL-02",
  "XY-1B": "TAL-03",
  PETTY: "TAL-04",
  "TRIPODE 1": "TRI-01",
};

const LINEAS: Linea[] = ["AW", "AQ", "BQ", "NQ", "HQ", "PQ"];

type Clase =
  | { tipo: "equipo" }
  | { tipo: "motobomba" }
  | { tipo: "corte"; tipoCorte: TipoCorte; linea: Linea }
  | { tipo: "articulo"; codigo?: string; prefijo: string; nombre: string; categoria: string; tipoControl: TipoControl; linea?: Linea };

const CATEGORIA: Record<string, { nombre: string; prefijo: string; tipoControl: TipoControl }> = {
  "Brocas y Accesorios": { nombre: "Accesorios de perforación", prefijo: "ACC", tipoControl: "HERRAMIENTA_MANUAL" },
  "Equipos de Perforación": { nombre: "Accesorios de perforación", prefijo: "ACC", tipoControl: "HERRAMIENTA_MANUAL" },
  Herramientas: { nombre: "Herramienta manual", prefijo: "HM", tipoControl: "HERRAMIENTA_MANUAL" },
  Consumibles: { nombre: "Consumibles de campo", prefijo: "CON", tipoControl: "INSUMO" },
  EPP: { nombre: "EPP y seguridad", prefijo: "EPP", tipoControl: "HERRAMIENTA_MANUAL" },
};

const PREFIJO_CORTE: Record<TipoCorte, string> = { BROCA: "BRO", ZAPATA: "ZAP", ESCARIADOR: "ESC" };

/** Quita "N/A" y la línea repetida al final ("ELEVADOR AW AW" → "ELEVADOR AW"). */
export function limpiarDescripcion(d: string) {
  const partes = d.replace(/\s+N\/A\b/g, "").trim().split(/\s+/);
  const ultima = partes[partes.length - 1];
  if (partes.length > 1 && /^(AW|BW|NQ|HQ|HW|PQ|BQ)$/.test(ultima) && partes.slice(0, -1).includes(ultima)) partes.pop();
  return partes.join(" ");
}

export function clasificar(categoria: string, descripcion: string): Clase {
  const d = descripcion.trim().toUpperCase();
  if (/MOTOBOMBA$/.test(d)) return { tipo: "motobomba" };
  if (categoria === "Equipos de Perforación" && !d.startsWith("PESA") && /- (ROTACI[OÓ]N|PERCUSI[OÓ]N)$/.test(d)) return { tipo: "equipo" };

  const corte = /^(BROCA|ZAPATA|RIMA) (AW|NQ|HQ)\b/.exec(d);
  if (corte) {
    const tipoCorte: TipoCorte = corte[1] === "BROCA" ? "BROCA" : corte[1] === "ZAPATA" ? "ZAPATA" : "ESCARIADOR";
    return { tipo: "corte", tipoCorte, linea: corte[2] as Linea };
  }

  const tub = /^TUBERIA (AW|NQ|HQ|HW)\b.*?(\d+(?:\.\d+)?)\s*M\b/.exec(d);
  if (tub) {
    const [, l, largo] = tub;
    const linea = LINEAS.includes(l as Linea) ? (l as Linea) : undefined;
    return { tipo: "articulo", codigo: `TUB-${l}-${largo}`, prefijo: "TUB", nombre: `Tubería ${l} ${largo} m`, categoria: "Tubería y sarta", tipoControl: "SARTA", linea };
  }
  if (d === 'LLAVE DE TUBO 36"') return { tipo: "articulo", codigo: "HM-LLT36", prefijo: "HM", nombre: 'Llave de tubo 36"', categoria: "Herramienta manual", tipoControl: "HERRAMIENTA_MANUAL" };

  const c = CATEGORIA[categoria];
  if (!c) throw new ErrorNegocio("DATOS_INVALIDOS", `Categoría desconocida en el acta: ${categoria}`);
  // El nombre conserva la escritura del acta ("LLAVE MIXTA 14 mm", "CUBITANQUE 1000 lt").
  return { tipo: "articulo", prefijo: c.prefijo, nombre: limpiarDescripcion(descripcion.trim()), categoria: c.nombre, tipoControl: c.tipoControl };
}

async function categoriaId(tx: Tx, nombre: string) {
  const n = mayuscula(nombre);
  return (await tx.categoria.upsert({ where: { nombre: n }, create: { nombre: n }, update: {} })).id;
}

/** Busca el artículo por código o por nombre; si no existe lo crea con el siguiente código libre. */
async function articuloPara(tx: Tx, c: Extract<Clase, { tipo: "articulo" }>): Promise<Articulo> {
  if (c.codigo) {
    const porCodigo = await tx.articulo.findUnique({ where: { codigo: c.codigo } });
    if (porCodigo) return porCodigo;
  }
  const porNombre = await tx.articulo.findFirst({ where: { nombre: { equals: c.nombre, mode: "insensitive" }, serializado: false } });
  if (porNombre) return porNombre;
  let codigo = c.codigo;
  if (!codigo) {
    const n = await tx.articulo.count({ where: { codigo: { startsWith: `${c.prefijo}-` } } });
    for (let i = n + 1; ; i++) {
      codigo = `${c.prefijo}-${String(i).padStart(3, "0")}`;
      if (!(await tx.articulo.findUnique({ where: { codigo } }))) break;
    }
  }
  return tx.articulo.create({
    data: {
      codigo,
      nombre: c.nombre,
      categoriaId: await categoriaId(tx, c.categoria),
      tipoControl: c.tipoControl,
      serializado: false,
      linea: c.linea,
      // Sin stock mínimo: la dotación de los taladros no debe disparar alertas de bodega.
      stockMinimo: null,
    },
  });
}

async function articuloCorte(tx: Tx, tipoCorte: TipoCorte, linea: Linea) {
  const codigo = `${PREFIJO_CORTE[tipoCorte]}-${linea}`;
  const existente = await tx.articulo.findUnique({ where: { codigo } });
  if (existente) return existente;
  return tx.articulo.create({
    data: {
      codigo,
      nombre: `${tipoCorte[0]}${tipoCorte.slice(1).toLowerCase()} ${linea}`,
      categoriaId: await categoriaId(tx, "Herramienta de corte"),
      tipoControl: "HERRAMIENTA_CORTE",
      serializado: true,
      tipoCorte,
      linea,
    },
  });
}

/** Fecha de un acta (YYYY-MM-DD) al mediodía de Colombia, para que no cambie de día por zona horaria. */
const fechaActa = (f: string) => new Date(`${f}T12:00:00-05:00`);

export function validarActa(s: SalidaActa) {
  const suma = s.items.reduce((n, [, , c]) => n + c, 0);
  if (suma !== s.totalDeclarado) {
    throw new ErrorNegocio("DATOS_INVALIDOS", `${s.numero}: la suma de cantidades (${suma}) no coincide con el total del acta (${s.totalDeclarado})`);
  }
  if (!EQUIPO_POR_NOMBRE[s.equipo]) throw new ErrorNegocio("DATOS_INVALIDOS", `${s.numero}: equipo desconocido "${s.equipo}"`);
  for (const [, , c] of s.items) if (!Number.isInteger(c) || c <= 0) throw new ErrorNegocio("DATOS_INVALIDOS", `${s.numero}: cantidad inválida ${c}`);
}

export type ResultadoCarga = { numero: string; equipo: string; cargada: boolean; lineas: number; unidades: number; avisos: string[] };

export async function cargarSalidaHistorica(usuarioId: string, s: SalidaActa): Promise<ResultadoCarga> {
  validarActa(s);
  return ejecutar(async (tx) => {
    await exigirRol(tx, usuarioId, OPERA);
    const base = { numero: s.numero, equipo: s.equipo, lineas: s.items.length, unidades: s.totalDeclarado };
    if (await tx.movimiento.findUnique({ where: { numeroSalida: s.numero } })) return { ...base, cargada: false, avisos: ["Ya estaba cargada"] };

    const avisos: string[] = [];
    const codigoEquipo = EQUIPO_POR_NOMBRE[s.equipo];
    const equipo = await tx.item.findUnique({ where: { codigoInterno: codigoEquipo }, include: { ubicacionPropia: true } });
    if (!equipo?.ubicacionPropia) throw new ErrorNegocio("DATOS_INVALIDOS", `${s.numero}: no existe el equipo ${codigoEquipo} (${s.equipo})`);
    const ubEquipo = equipo.ubicacionPropia;
    const bodega =
      (await tx.ubicacion.findFirst({ where: { tipo: "BODEGA", nombre: { equals: "Bodega principal", mode: "insensitive" } } })) ??
      (await tx.ubicacion.findFirst({ where: { tipo: "BODEGA", activa: true }, orderBy: { nombre: "asc" } }));
    if (!bodega) throw new ErrorNegocio("DATOS_INVALIDOS", "No hay ninguna bodega registrada");

    // Obra de destino: se crea si no existe.
    let proyecto: Prisma.ProyectoGetPayload<{ include: { ubicaciones: true } }> | null = null;
    const destino = s.destino.trim().toUpperCase();
    if (destino) {
      proyecto = await tx.proyecto.findUnique({ where: { codigo: destino }, include: { ubicaciones: true } });
      if (!proyecto) {
        const p = await tx.proyecto.create({ data: { codigo: destino, nombre: `Obra ${destino}`, fechaInicio: fechaActa(s.fechaSalida) } });
        await tx.ubicacion.create({ data: { tipo: "PROYECTO", nombre: `${destino} · Obra ${destino}`, proyectoId: p.id } });
        proyecto = await tx.proyecto.findUniqueOrThrow({ where: { id: p.id }, include: { ubicaciones: true } });
        avisos.push(`Se creó la obra ${destino} (complete su nombre y cliente en Administración)`);
      }
    } else {
      avisos.push("El acta no indica obra de destino: el equipo queda donde estaba");
    }

    // Resolver cada renglón del acta.
    const porCantidad = new Map<string, { articulo: Articulo; cantidad: number }>();
    const corte: { articulo: Articulo; cantidad: number; descripcion: string }[] = [];
    let motobombas = 0;
    let traeEquipo = false;
    for (const [categoria, descripcion, cantidad] of s.items) {
      const c = clasificar(categoria, descripcion);
      if (c.tipo === "equipo") traeEquipo = true;
      else if (c.tipo === "motobomba") motobombas += cantidad;
      else if (c.tipo === "corte") corte.push({ articulo: await articuloCorte(tx, c.tipoCorte, c.linea), cantidad, descripcion });
      else {
        const a = await articuloPara(tx, c);
        const previo = porCantidad.get(a.id);
        porCantidad.set(a.id, { articulo: a, cantidad: (previo?.cantidad ?? 0) + cantidad });
      }
    }
    const fecha = fechaActa(s.fechaSalida);

    // 1. Inventario previo que entra a bodega.
    const ajuste = await tx.movimiento.create({
      data: {
        tipo: "AJUSTE",
        fecha,
        destinoId: bodega.id,
        registradoPorId: usuarioId,
        observaciones: `Inventario previo al sistema registrado en la Salida Grupal ${s.numero}`,
      },
    });
    for (const { articulo, cantidad } of porCantidad.values()) {
      await sumarSaldo(tx, articulo.id, bodega.id, cantidad);
      await tx.movimientoLinea.create({ data: { movimientoId: ajuste.id, articuloId: articulo.id, cantidad } });
    }
    const unidadesCorte: { id: string }[] = [];
    for (const c of corte) {
      for (let i = 0; i < c.cantidad; i++) {
        const item = await crearItem(tx, c.articulo, bodega.id, "DISPONIBLE", {
          serialPendiente: true,
          notas: `Registrada en la Salida Grupal ${s.numero} sin serial de fábrica: verifíquelo cuando vuelva a bodega.`,
        });
        unidadesCorte.push(item);
        await tx.movimientoLinea.create({ data: { movimientoId: ajuste.id, articuloId: c.articulo.id, itemId: item.id, cantidad: 1 } });
      }
    }
    await auditar(tx, usuarioId, "CARGA_SALIDA_HISTORICA", ajuste.id, { numeroSalida: s.numero });

    // Las herramientas de corte del acta demuestran qué líneas trabaja el equipo.
    const lineasFaltantes = [...new Set(corte.map((c) => c.articulo.linea!).filter((l) => !equipo.lineasHabilitadas.includes(l)))];
    if (lineasFaltantes.length) {
      await tx.item.update({ where: { id: equipo.id }, data: { lineasHabilitadas: { set: [...equipo.lineasHabilitadas, ...lineasFaltantes] } } });
      avisos.push(`Se habilitó la línea ${lineasFaltantes.join(", ")} en ${codigoEquipo}: el acta le asigna herramienta de corte de esa línea`);
    }

    // 2. Dotación: bodega → taladro.
    const observaciones = [
      s.observaciones,
      `Solicitó: ${s.solicitadoPor}`,
      `Autorizó: ${s.autorizadoPor}`,
      `Estado en el acta: ${s.estado}`,
    ]
      .filter(Boolean)
      .join(" · ");
    const despacho = await tx.movimiento.create({
      data: {
        tipo: "DESPACHO",
        fecha,
        origenId: bodega.id,
        destinoId: ubEquipo.id,
        proyectoId: proyecto?.id,
        registradoPorId: usuarioId,
        numeroSalida: s.numero,
        responsableRecibe: s.responsable,
        retornoEstimado: s.retornoEstimado ? fechaActa(s.retornoEstimado) : undefined,
        observaciones,
      },
    });
    for (const { articulo, cantidad } of porCantidad.values()) {
      await restarSaldo(tx, articulo, bodega, cantidad);
      await sumarSaldo(tx, articulo.id, ubEquipo.id, cantidad);
      await tx.movimientoLinea.create({ data: { movimientoId: despacho.id, articuloId: articulo.id, cantidad } });
    }
    for (const u of unidadesCorte) {
      const item = await tx.item.findUniqueOrThrow({ where: { id: u.id } });
      await asignarHerramientaATaladro(tx, item, bodega.id, ubEquipo, undefined, true);
      await tx.movimientoLinea.create({ data: { movimientoId: despacho.id, articuloId: item.articuloId, itemId: item.id, cantidad: 1 } });
    }
    for (let i = 0; i < motobombas; i++) {
      const mot = await tx.item.findFirst({
        where: { ubicacionId: bodega.id, estado: "DISPONIBLE", articulo: { tipoActivo: "MOTOBOMBA" } },
        orderBy: { codigoInterno: "asc" },
      });
      if (!mot) {
        avisos.push("No había motobomba disponible en bodega para asignar");
        break;
      }
      await moverItem(tx, mot.id, bodega.id, ubEquipo, "ASIGNADO", {
        notas: `Asignada al cargar la Salida Grupal ${s.numero}, que no indica número interno: confirme que sea esta unidad.`,
      });
      await tx.movimientoLinea.create({ data: { movimientoId: despacho.id, articuloId: mot.articuloId, itemId: mot.id, cantidad: 1 } });
      avisos.push(`Motobomba asignada: ${mot.codigoInterno} (el acta no dice cuál; corríjala con un traslado si no es)`);
    }
    await auditar(tx, usuarioId, "DESPACHO", despacho.id, { numeroSalida: s.numero, cargaHistorica: true });

    // 3. El equipo principal sale a la obra.
    const ubObra = proyecto?.ubicaciones.find((u) => u.tipo === "PROYECTO" && u.activa);
    if (traeEquipo && ubObra && equipo.ubicacionId === bodega.id) {
      const salidaEquipo = await tx.movimiento.create({
        data: {
          tipo: "DESPACHO",
          fecha,
          origenId: bodega.id,
          destinoId: ubObra.id,
          proyectoId: proyecto!.id,
          registradoPorId: usuarioId,
          responsableRecibe: s.responsable,
          retornoEstimado: s.retornoEstimado ? fechaActa(s.retornoEstimado) : undefined,
          observaciones: `Equipo principal de la Salida Grupal ${s.numero}`,
        },
      });
      await moverItem(tx, equipo.id, bodega.id, ubObra, "ASIGNADO");
      await tx.movimientoLinea.create({ data: { movimientoId: salidaEquipo.id, articuloId: equipo.articuloId, itemId: equipo.id, cantidad: 1 } });
      await auditar(tx, usuarioId, "DESPACHO", salidaEquipo.id, { numeroSalida: s.numero, cargaHistorica: true });
    }
    return { ...base, cargada: true, avisos };
  });
}
