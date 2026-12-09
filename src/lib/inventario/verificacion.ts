/**
 * Lista viva de lo que falta verificar o completar en el inventario. Parte de los datos se cargó
 * de actas en papel y hojas de vida antiguas: esta lista dice qué revisar y se vacía sola a medida
 * que se corrige.
 */
import { prisma } from "@/lib/db";
import { TIPOS_PERFORACION } from "./fichas";
import { documentosPorVencer } from "./hoja-de-vida";

export type Verificacion = {
  clave: string;
  titulo: string;
  porque: string;
  como: string;
  pendientes: number;
  ejemplos: { texto: string; href?: string }[];
};

export async function verificaciones(): Promise<Verificacion[]> {
  const [obras, sinSerial, fichas, motobombas, taladrosEnBodega, insumosSinMinimo, docs, avisos] = await Promise.all([
    prisma.proyecto.findMany({ where: { activo: true, nombre: { startsWith: "OBRA ", mode: "insensitive" } }, orderBy: { codigo: "asc" } }),
    prisma.item.findMany({
      where: { tipoCorte: { not: null }, serialFabricante: null, estado: { notIn: ["VENDIDO_CHATARRA", "BAJA_PENDIENTE_VENTA"] } },
      include: { ubicacion: true },
      orderBy: { codigoInterno: "asc" },
    }),
    prisma.item.findMany({
      where: { articulo: { tipoControl: "ACTIVO_MAYOR" }, completitudPct: { lt: 100 }, estado: { not: "VENDIDO_CHATARRA" } },
      orderBy: { completitudPct: "asc" },
    }),
    prisma.item.findMany({ where: { articulo: { tipoActivo: "MOTOBOMBA" }, ubicacion: { tipo: "TALADRO" } }, include: { ubicacion: true }, orderBy: { codigoInterno: "asc" } }),
    prisma.item.findMany({
      where: { articulo: { tipoActivo: { in: TIPOS_PERFORACION } }, ubicacion: { tipo: { in: ["BODEGA", "TALLER"] } }, ubicacionPropia: { saldos: { some: { cantidad: { gt: 0 } } } } },
      include: { ubicacion: true },
    }),
    prisma.articulo.findMany({ where: { activo: true, tipoControl: "INSUMO", stockMinimo: null }, orderBy: { nombre: "asc" } }),
    documentosPorVencer(30),
    prisma.notificacion.count({ where: { estado: "PENDIENTE" } }),
  ]);

  return [
    {
      clave: "obras",
      titulo: "Nombre y cliente de las obras creadas desde las actas",
      porque: "Las actas solo traían el código de la obra; se crearon con nombre provisional «OBRA 26-0xx».",
      como: "Administración → Proyectos: cree el proyecto con su nombre real o pídale al administrador que lo corrija.",
      pendientes: obras.length,
      ejemplos: obras.map((p) => ({ texto: `${p.codigo} · ${p.nombre}` })),
    },
    {
      clave: "seriales",
      titulo: "Seriales de fábrica de brocas, zapatas y escariadores",
      porque: "Las actas no traen el serial grabado en la herramienta: quedaron «serial por verificar».",
      como: "Cuando la herramienta vuelva a bodega, léale el serial y regístrelo; escanee su etiqueta QR para abrir su ficha.",
      pendientes: sinSerial.length,
      ejemplos: sinSerial.slice(0, 12).map((i) => ({ texto: `${i.codigoInterno} · ${i.ubicacion.nombre}`, href: `/unidades/${i.id}` })),
    },
    {
      clave: "motobombas",
      titulo: "Qué motobomba tiene cada taladro",
      porque: "Las actas dicen «motobomba» sin número; se asignaron MOT-01 a MOT-04 en orden.",
      como: "Confirme en campo la placa de cada motobomba. Si no coincide, registre un traslado entre taladros.",
      pendientes: motobombas.length,
      ejemplos: motobombas.map((m) => ({ texto: `${m.codigoInterno} → ${m.ubicacion.nombre}`, href: `/equipos/${m.id}` })),
    },
    {
      clave: "sin-obra",
      titulo: "Equipos con dotación cargada pero sin obra",
      porque: "El acta no indicaba obra de destino, así que el equipo quedó en bodega con su dotación asignada (caso XY-1B).",
      como: "Si el equipo está en campo, registre el despacho del equipo a la obra correspondiente.",
      pendientes: taladrosEnBodega.length,
      ejemplos: taladrosEnBodega.map((t) => ({ texto: `${t.codigoInterno}${t.nombre ? ` · ${t.nombre}` : ""} (en ${t.ubicacion.nombre})`, href: `/taladros/${t.id}` })),
    },
    {
      clave: "fichas",
      titulo: "Hojas de vida incompletas",
      porque: "Los equipos antiguos tienen datos técnicos desconocidos o estimados.",
      como: "Abra la hoja de vida → Editar ficha y complete lo que falte (marque «estimado» si no es seguro).",
      pendientes: fichas.length,
      ejemplos: fichas.slice(0, 12).map((f) => ({ texto: `${f.codigoInterno}${f.nombre ? ` · ${f.nombre}` : ""} — ${f.completitudPct}%`, href: `/equipos/${f.id}` })),
    },
    {
      clave: "minimos",
      titulo: "Insumos sin stock mínimo",
      porque: "Sin mínimo definido el sistema no avisa cuándo comprar.",
      como: "Pídale al administrador definir el mínimo de cada insumo (aceites, grasas, aditivos, cemento…).",
      pendientes: insumosSinMinimo.length,
      ejemplos: insumosSinMinimo.slice(0, 12).map((a) => ({ texto: `${a.codigo} · ${a.nombre}`, href: `/articulos/${a.id}` })),
    },
    {
      clave: "documentos",
      titulo: "Documentos vencidos o por vencer (30 días)",
      porque: "Pólizas, certificados y documentos legales de los equipos.",
      como: "Cargue la versión nueva desde la hoja de vida del equipo (Documentos → Cargar).",
      pendientes: docs.length,
      ejemplos: docs.slice(0, 12).map((d) => ({ texto: `${d.documento.titulo} — ${d.vencido ? "vencido" : "por vencer"}` })),
    },
    {
      clave: "correo",
      titulo: "Avisos por correo al director sin enviar",
      porque: "El servidor de correo aún no está configurado: los avisos de despacho quedan guardados en cola.",
      como: "Definir la cuenta de correo de salida (pendiente con el administrador de la plataforma).",
      pendientes: avisos,
      ejemplos: [],
    },
  ];
}
