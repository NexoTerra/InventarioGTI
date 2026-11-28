"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Linea, TipoDocumento, TipoMantenimiento } from "@prisma/client";
import { prisma } from "@/lib/db";
import { exigirGestion, exigirSupervisor } from "@/lib/sesion";
import { ErrorNegocio } from "@/lib/inventario/errores";
import { actualizarFicha, subirDocumento } from "@/lib/inventario/hoja-de-vida";
import { crearPlanMantenimiento, registrarMantenimiento } from "@/lib/inventario/mantenimiento";
import { registrarEntrada } from "@/lib/inventario/movimientos";
import type { DatosTecnicos } from "@/lib/inventario/completitud";
import { esPerforadora } from "@/lib/inventario/fichas";
import type { ArchivoSubido } from "@/lib/archivos";
import type { Respuesta } from "../registrar/acciones";

async function manejar(itemId: string, fn: () => Promise<string>): Promise<Respuesta> {
  try {
    const mensaje = await fn();
    revalidatePath(`/equipos/${itemId}`);
    revalidatePath("/");
    return { ok: true, mensaje };
  } catch (e) {
    if (e instanceof ErrorNegocio) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Error inesperado. No se guardó." };
  }
}

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const fecha = (f: FormData, k: string) => (texto(f, k) ? new Date(`${texto(f, k)}T00:00:00Z`) : undefined);
async function archivo(f: FormData, k: string): Promise<ArchivoSubido | null> {
  const a = f.get(k);
  if (!a || typeof a === "string" || a.size === 0) return null;
  return { nombre: a.name, mime: a.type, contenido: Buffer.from(await a.arrayBuffer()) };
}

export async function guardarFicha(itemId: string, _: Respuesta, f: FormData): Promise<Respuesta> {
  const r = await manejar(itemId, async () => {
    const u = await exigirGestion();
    const datos: DatosTecnicos = {};
    for (const [k, v] of f.entries()) {
      if (!k.startsWith("valor:")) continue;
      const clave = k.slice(6);
      datos[clave] = { valor: String(v), confianza: (texto(f, `confianza:${clave}`) || "CONOCIDO") as DatosTecnicos[string]["confianza"] };
    }
    const lineas = f.getAll("linea").map(String) as Linea[];
    await actualizarFicha({ usuarioId: u.id, itemId, nombre: texto(f, "nombre"), codigoHojaVida: texto(f, "codigoHojaVida").toUpperCase(), datos, lineasHabilitadas: f.has("esTaladro") ? lineas : undefined });
    return "Ficha guardada";
  });
  if (r?.ok) redirect(`/equipos/${itemId}`);
  return r;
}

export async function nuevoMantenimiento(itemId: string, _: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(itemId, async () => {
    const u = await exigirGestion();
    const orden = await registrarMantenimiento({
      usuarioId: u.id,
      itemId,
      tipo: texto(f, "tipo") as TipoMantenimiento,
      fecha: fecha(f, "fecha") ?? new Date(),
      descripcion: texto(f, "descripcion"),
      lugar: texto(f, "lugar"),
      insumos: texto(f, "insumos"),
      planesCumplidos: f.getAll("plan").map(String),
    });
    const soporte = await archivo(f, "soporte");
    if (soporte) {
      await subirDocumento({
        usuarioId: u.id,
        archivo: soporte,
        tipo: "SOPORTE_MANTENIMIENTO",
        titulo: `Soporte: ${orden.descripcion}`.slice(0, 120),
        numero: texto(f, "numeroSoporte"),
        fechaEmision: orden.fecha,
        ordenMantenimientoId: orden.id,
      });
    }
    return "Mantenimiento registrado";
  });
}

export async function nuevoPlan(itemId: string, _: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(itemId, async () => {
    const u = await exigirGestion();
    const meses = Number(texto(f, "meses")) || undefined;
    const horas = Number(texto(f, "horas")) || undefined;
    const frecuenciaTexto =
      texto(f, "frecuenciaTexto") || [horas && `Cada ${horas} horas de trabajo`, meses && `cada ${meses} meses`].filter(Boolean).join(" y/o ") || "";
    if (!frecuenciaTexto) throw new ErrorNegocio("DATOS_INVALIDOS", "Indique la frecuencia");
    await crearPlanMantenimiento({ usuarioId: u.id, itemId, actividad: texto(f, "actividad"), frecuenciaTexto, frecuenciaMeses: meses, frecuenciaHoras: horas });
    return "Mantenimiento programado agregado";
  });
}

export async function nuevoDocumento(itemId: string, _: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(itemId, async () => {
    const u = await exigirGestion();
    const a = await archivo(f, "archivo");
    if (!a) throw new ErrorNegocio("DATOS_INVALIDOS", "Seleccione el archivo");
    const tipo = texto(f, "tipo") as TipoDocumento;
    await subirDocumento({
      usuarioId: u.id,
      archivo: a,
      tipo,
      titulo: texto(f, "titulo") || a.nombre,
      numero: texto(f, "numero"),
      fechaEmision: fecha(f, "emision"),
      fechaVencimiento: fecha(f, "vencimiento"),
      itemId,
    });
    return "Documento cargado";
  });
}

export async function crearEquipo(_: Respuesta, f: FormData): Promise<Respuesta> {
  let id = "";
  try {
    const u = await exigirSupervisor();
    const articulo = await prisma.articulo.findUniqueOrThrow({ where: { id: texto(f, "articuloId") } });
    const m = await registrarEntrada({
      usuarioId: u.id,
      bodegaId: texto(f, "bodegaId"),
      tipo: "AJUSTE",
      observaciones: "Registro de equipo existente",
      lineas: [
        {
          articuloId: articulo.id,
          items: [
            {
              codigoInterno: texto(f, "codigo").toUpperCase() || undefined,
              nombre: texto(f, "nombre"),
              lineasHabilitadas: esPerforadora(articulo.tipoActivo) ? (f.getAll("linea").map(String) as Linea[]) : undefined,
              codigoHojaVida: texto(f, "codigoHojaVida").toUpperCase(),
            },
          ],
        },
      ],
    });
    id = (await prisma.movimientoLinea.findFirstOrThrow({ where: { movimientoId: m.id } })).itemId!;
  } catch (e) {
    if (e instanceof ErrorNegocio) return { ok: false, error: e.message };
    if (e instanceof Error && e.message.includes("Unique constraint")) return { ok: false, error: "Ese código interno ya existe" };
    console.error(e);
    return { ok: false, error: "Error inesperado" };
  }
  redirect(`/equipos/${id}/editar`);
}
