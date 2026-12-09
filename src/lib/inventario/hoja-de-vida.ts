/** Hoja de vida de equipos: ficha técnica, documentos y vencimientos. */
import type { Linea, TipoDocumento } from "@prisma/client";
import { prisma } from "@/lib/db";
import { eliminarArchivo, guardarArchivo, type ArchivoSubido } from "@/lib/archivos";
import { ErrorNegocio } from "./errores";
import { calcularCompletitud, type DatosTecnicos } from "./completitud";
import { FICHAS, esPerforadora } from "./fichas";
import { exigirGestion } from "./mantenimiento";

const CONFIANZAS = ["CONOCIDO", "ESTIMADO", "DESCONOCIDO"] as const;

/** Actualiza la ficha técnica. Solo se guardan los campos definidos para el tipo de equipo. */
export async function actualizarFicha(p: {
  usuarioId: string;
  itemId: string;
  nombre?: string;
  codigoHojaVida?: string;
  lineasHabilitadas?: Linea[];
  datos: DatosTecnicos;
}) {
  await exigirGestion(p.usuarioId);
  const item = await prisma.item.findUniqueOrThrow({ where: { id: p.itemId }, include: { articulo: true } });
  const tipo = item.articulo.tipoActivo;
  if (!tipo) throw new ErrorNegocio("DATOS_INVALIDOS", "Solo los equipos tienen hoja de vida");
  const permitidos = new Set(FICHAS[tipo].map((c) => c.clave));
  const anteriores = (item.datosTecnicos ?? {}) as DatosTecnicos;
  const datos: DatosTecnicos = { ...anteriores };
  for (const [clave, d] of Object.entries(p.datos)) {
    if (!permitidos.has(clave)) continue;
    const valor = typeof d.valor === "string" ? d.valor.trim() : d.valor;
    const confianza = CONFIANZAS.includes(d.confianza) ? d.confianza : "DESCONOCIDO";
    datos[clave] = valor === "" || valor === null || valor === undefined ? { confianza: "DESCONOCIDO" } : { valor, confianza };
  }
  if (p.lineasHabilitadas && esPerforadora(tipo)) {
    if (!p.lineasHabilitadas.length) throw new ErrorNegocio("DATOS_INVALIDOS", "El taladro debe tener al menos una línea");
    // No se puede quitar una línea mientras el taladro tenga herramienta de esa línea.
    const ub = await prisma.ubicacion.findUnique({ where: { taladroId: item.id } });
    const quitadas = item.lineasHabilitadas.filter((l) => !p.lineasHabilitadas!.includes(l));
    if (ub && quitadas.length) {
      const n = await prisma.item.count({ where: { ubicacionId: ub.id, linea: { in: quitadas }, tipoCorte: { not: null } } });
      if (n) throw new ErrorNegocio("DATOS_INVALIDOS", `El taladro tiene herramienta de la línea ${quitadas.join(", ")}: retírela antes`);
    }
  }
  const texto = (k: string) => (datos[k]?.valor != null ? String(datos[k].valor) : null);
  const actualizado = await prisma.item.update({
    where: { id: item.id },
    data: {
      nombre: p.nombre !== undefined ? p.nombre.trim() || null : undefined,
      marca: texto("marca"),
      modelo: texto("modelo"),
      lineasHabilitadas: esPerforadora(tipo) ? p.lineasHabilitadas : undefined,
      codigoHojaVida: p.codigoHojaVida !== undefined ? p.codigoHojaVida.trim() || null : undefined,
      datosTecnicos: datos,
      completitudPct: calcularCompletitud(tipo, datos),
    },
  });
  await prisma.auditoria.create({ data: { usuarioId: p.usuarioId, accion: "FICHA_ACTUALIZADA", entidad: "Item", entidadId: item.id, datos: { antes: anteriores, despues: datos } } });
  return actualizado;
}

/** Sube un documento (ficha técnica, factura, póliza, foto...) asociado a un equipo y/o a un mantenimiento. */
export async function subirDocumento(p: {
  usuarioId: string;
  archivo: ArchivoSubido;
  tipo: TipoDocumento;
  titulo: string;
  numero?: string;
  fechaEmision?: Date;
  fechaVencimiento?: Date;
  itemId?: string;
  ordenMantenimientoId?: string;
}) {
  await exigirGestion(p.usuarioId);
  if (!p.titulo.trim()) throw new ErrorNegocio("DATOS_INVALIDOS", "Indique el título del documento");
  if (p.fechaEmision && p.fechaVencimiento && p.fechaVencimiento < p.fechaEmision) {
    throw new ErrorNegocio("DATOS_INVALIDOS", "El vencimiento no puede ser anterior a la emisión");
  }
  let itemId = p.itemId;
  if (p.ordenMantenimientoId) {
    const o = await prisma.ordenMantenimiento.findUniqueOrThrow({ where: { id: p.ordenMantenimientoId } });
    itemId ??= o.itemId;
  }
  const g = await guardarArchivo(p.archivo);
  try {
    // Nueva versión si ya existe un documento del mismo tipo y título para el equipo.
    const previo = await prisma.documento.findFirst({
      where: { itemId: itemId ?? null, tipo: p.tipo, titulo: { equals: p.titulo.trim(), mode: "insensitive" } },
      orderBy: { version: "desc" },
    });
    return await prisma.documento.create({
      data: {
        tipo: p.tipo,
        titulo: p.titulo.trim(),
        numero: p.numero?.trim() || null,
        fechaEmision: p.fechaEmision,
        fechaVencimiento: p.fechaVencimiento,
        version: (previo?.version ?? 0) + 1,
        archivoUrl: g.url,
        nombreArchivo: g.nombreArchivo,
        mime: g.mime,
        tamanoBytes: g.tamanoBytes,
        itemId,
        ordenMantenimientoId: p.ordenMantenimientoId,
        subidoPorId: p.usuarioId,
      },
    });
  } catch (e) {
    await eliminarArchivo(g.clave);
    throw e;
  }
}

/**
 * Documentos vigentes (última versión de cada uno) vencidos o que vencen en los próximos `dias`.
 * Una versión más nueva del mismo documento reemplaza a la anterior.
 */
export async function documentosPorVencer(dias = 30, hoy = new Date()) {
  const limite = new Date(hoy.getTime() + dias * 86_400_000);
  const docs = await prisma.documento.findMany({
    where: { fechaVencimiento: { not: null } },
    include: { item: true },
    orderBy: { version: "desc" },
  });
  const ultimas = new Map<string, (typeof docs)[number]>();
  for (const d of docs) {
    const k = `${d.itemId}|${d.tipo}|${d.titulo}`;
    if (!ultimas.has(k)) ultimas.set(k, d);
  }
  return [...ultimas.values()]
    .filter((d) => d.fechaVencimiento! <= limite)
    .map((d) => ({ documento: d, vencido: d.fechaVencimiento! < hoy }))
    .sort((a, b) => +a.documento.fechaVencimiento! - +b.documento.fechaVencimiento!);
}

/** Todo lo que muestra la hoja de vida de un equipo. */
export async function hojaDeVida(itemId: string) {
  const item = await prisma.item.findUnique({
    where: { id: itemId },
    include: {
      articulo: true,
      ubicacion: { include: { proyecto: true } },
      ubicacionPropia: true,
      planes: { where: { activo: true }, orderBy: [{ frecuenciaMeses: { sort: "asc", nulls: "first" } }, { actividad: "asc" }] },
      ordenes: { orderBy: [{ fecha: "desc" }, { creadoEn: "desc" }], include: { documentos: true } },
      documentos: { orderBy: [{ tipo: "asc" }, { titulo: "asc" }, { version: "desc" }] },
    },
  });
  if (!item) return null;
  const herramientas = item.ubicacionPropia
    ? await prisma.item.findMany({ where: { ubicacionId: item.ubicacionPropia.id, tipoCorte: { not: null } }, orderBy: [{ linea: "asc" }, { tipoCorte: "asc" }] })
    : [];
  const movimientos = await prisma.movimientoLinea.findMany({
    where: { OR: [{ itemId }, { itemRetiradoId: itemId }] },
    include: { movimiento: { include: { origen: true, destino: true } } },
    orderBy: { movimiento: { fecha: "desc" } },
    take: 30,
  });
  return { item, herramientas, movimientos };
}
