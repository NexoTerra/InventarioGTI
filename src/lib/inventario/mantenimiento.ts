/** Mantenimiento de equipos (formato GTI-EXP-EQU-001). Sin horómetro: alertas por meses. */
import type { TipoMantenimiento } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ErrorNegocio } from "./errores";
import { GESTIONA } from "./movimientos";

export async function exigirGestion(usuarioId: string) {
  const u = await prisma.usuario.findUnique({ where: { id: usuarioId } });
  if (!u?.activo || !GESTIONA.includes(u.rol)) throw new ErrorNegocio("SIN_PERMISO", "Solo el supervisor o el administrador registran mantenimientos");
}

export async function crearPlanMantenimiento(p: {
  usuarioId: string;
  itemId: string;
  actividad: string;
  frecuenciaTexto: string;
  frecuenciaMeses?: number;
  frecuenciaHoras?: number;
  alTerminarProyecto?: boolean;
}) {
  await exigirGestion(p.usuarioId);
  const { usuarioId: _u, ...data } = p;
  return prisma.planMantenimiento.create({ data });
}

/** Registra un mantenimiento realizado; si cumple planes preventivos, actualiza su última ejecución. */
export async function registrarMantenimiento(p: {
  usuarioId: string;
  itemId: string;
  tipo: TipoMantenimiento;
  fecha: Date;
  descripcion: string;
  lugar?: string;
  insumos?: string;
  responsable?: string;
  planesCumplidos?: string[];
}) {
  await exigirGestion(p.usuarioId);
  if (!p.descripcion.trim()) throw new ErrorNegocio("DATOS_INVALIDOS", "Describa el mantenimiento");
  if (p.fecha > new Date()) throw new ErrorNegocio("DATOS_INVALIDOS", "La fecha no puede ser futura");
  return prisma.$transaction(async (tx) => {
    const orden = await tx.ordenMantenimiento.create({
      data: {
        itemId: p.itemId,
        tipo: p.tipo,
        fecha: p.fecha,
        descripcion: p.descripcion.trim(),
        lugar: p.lugar?.trim() || null,
        insumos: p.insumos?.trim() || null,
        responsable: p.responsable?.trim() || null,
      },
    });
    if (p.planesCumplidos?.length) {
      const planes = await tx.planMantenimiento.findMany({ where: { id: { in: p.planesCumplidos }, itemId: p.itemId } });
      for (const plan of planes) {
        if (!plan.ultimaEjecucion || plan.ultimaEjecucion < p.fecha) {
          await tx.planMantenimiento.update({ where: { id: plan.id }, data: { ultimaEjecucion: p.fecha } });
        }
      }
    }
    await tx.auditoria.create({ data: { usuarioId: p.usuarioId, accion: "MANTENIMIENTO", entidad: "OrdenMantenimiento", entidadId: orden.id } });
    return orden;
  });
}

function sumarMeses(d: Date, meses: number) {
  const r = new Date(d);
  r.setMonth(r.getMonth() + meses);
  return r;
}

/** Planes con frecuencia en meses cuya próxima fecha ya pasó o vence en los próximos `diasAviso` días. */
export async function mantenimientosPorVencer(diasAviso = 15, hoy = new Date()) {
  const planes = await prisma.planMantenimiento.findMany({
    where: { activo: true, frecuenciaMeses: { not: null } },
    include: { item: true },
  });
  const limite = new Date(hoy.getTime() + diasAviso * 86_400_000);
  return planes
    .map((p) => ({ plan: p, proxima: p.ultimaEjecucion ? sumarMeses(p.ultimaEjecucion, p.frecuenciaMeses!) : null }))
    .filter((x) => x.proxima === null || x.proxima <= limite)
    .map((x) => ({ ...x, vencido: x.proxima === null || x.proxima < hoy }))
    .sort((a, b) => (a.proxima?.getTime() ?? 0) - (b.proxima?.getTime() ?? 0));
}

/**
 * Meses (1-12) en que se programa la actividad en el cronograma anual, como en el
 * "Plan de mantenimiento preventivo anual" GTI: mensual = todos, trimestral = mar/jun/sep/dic,
 * semestral = jun/dic, anual = dic. Sin frecuencia en meses (diario, cada jornada) = todos.
 */
export function mesesProgramados(frecuenciaMeses: number | null | undefined): number[] {
  const f = frecuenciaMeses && frecuenciaMeses > 0 ? frecuenciaMeses : 1;
  return Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => m % f === 0);
}

/** Alertas agrupadas por equipo para el tablero de inicio. */
export async function alertasMantenimientoPorEquipo(diasAviso = 15, hoy = new Date()) {
  const lista = await mantenimientosPorVencer(diasAviso, hoy);
  const grupos = new Map<string, { item: (typeof lista)[number]["plan"]["item"]; vencidos: typeof lista; proximos: typeof lista; sinRegistro: typeof lista }>();
  for (const x of lista) {
    const g = grupos.get(x.plan.itemId) ?? { item: x.plan.item, vencidos: [], proximos: [], sinRegistro: [] };
    (x.proxima === null ? g.sinRegistro : x.vencido ? g.vencidos : g.proximos).push(x);
    grupos.set(x.plan.itemId, g);
  }
  return [...grupos.values()].sort((a, b) => a.item.codigoInterno.localeCompare(b.item.codigoInterno));
}
