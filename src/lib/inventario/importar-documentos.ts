/**
 * Clasifica los PDF de la carpeta documental de equipos por su nombre de archivo
 * (convención "GTI-<TIPO> <EQUIPO>.pdf") para cargarlos a la hoja de vida correcta.
 */
import type { TipoDocumento } from "@prisma/client";

export type Clasificacion = {
  /** Códigos internos de los equipos a los que pertenece (vacío = documento general). */
  equipos: string[];
  tipo: TipoDocumento;
  titulo: string;
  numero?: string;
  fechaEmision?: string;
  fechaVencimiento?: string;
  /** Para soportes de mantenimiento: fecha del mantenimiento al que se adjunta. */
  fechaMantenimiento?: string;
};

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase();

/** Equipo según palabras del nombre del archivo (el orden importa: RAMROD antes que JOY). */
const EQUIPOS: [RegExp, string[]][] = [
  [/RAMROD/, ["TAL-01"]],
  [/\bJOY\b/, ["TAL-02"]],
  [/XY-1B/, ["TAL-03"]],
  [/PETTY/, ["TAL-04"]],
  [/MOTOR LOMBARDINI/, ["TAL-03", "TAL-04"]], // motor de XY-1B y PETTY
  [/FICHA TECNICA MOTOR\b/, ["TRI-01"]], // ficha del motor HIEARNS HR186FS
  [/TRIPODE|HIEARNS|HEARNS/, ["TRI-01"]],
];

const TIPOS: [RegExp, TipoDocumento][] = [
  [/HOJA DE VIDA|\bHV\b/, "HOJA_DE_VIDA"],
  [/PLAN DE MANTENIMIENTO/, "PLAN_MANTENIMIENTO"],
  [/SOPORTE MANTENIMIENTO/, "SOPORTE_MANTENIMIENTO"],
  [/FICHA TECNICA/, "FICHA_TECNICA"],
  [/MANUAL/, "MANUAL"],
  [/MANIFIESTO|CERTIFICADO DE IMPORTACION|DECLARACION DE IMPORTACION/, "MANIFIESTO_IMPORTACION"],
  [/FACTURA/, "FACTURA"],
  [/POLIZA/, "POLIZA"],
  [/DOCUMENTOS? LEGAL/, "DOCUMENTO_LEGAL"],
  [/PREOPERACIONAL/, "PREOPERACIONAL"],
  [/CERTIFICADO/, "CERTIFICADO"],
];

/** Datos leídos del contenido de documentos ya revisados (número y fechas). */
const DATOS_CONOCIDOS: Record<string, Partial<Clasificacion>> = {
  "GTI-FACTURA DE COMPRA RAMROD": { numero: "RL622", fechaEmision: "2023-04-18" },
  "GTI-SOPORTE MANTENIMIENTO RAMROD": { numero: "FVE 760", fechaEmision: "2026-10-02", fechaMantenimiento: "2026-10-02" },
  "POLIZA TODO RIESGO": { numero: "030000756552", fechaEmision: "2025-06-19", fechaVencimiento: "2026-06-19" },
  "GTI-FACTURA TRIPODE": { numero: "FE 822", fechaEmision: "2025-02-27" },
  "GTI-CERTIFICADO DE IMPORTACION JOY": { numero: "032013000256494-4" },
};

const SIGLAS = /^(ramrod|joy|xy-1b|xy-1|petty|hearns|hiearns|lombardini|ld|gti|aw|nq|hq|\d.*)$/i;

export function clasificarArchivo(nombreArchivo: string): Clasificacion | null {
  const base = nombreArchivo.replace(/\.[^.]+$/, "");
  const n = normalizar(base).replace(/_/g, " ").replace(/\s+/g, " ").trim();
  const tipo = TIPOS.find(([r]) => r.test(n))?.[1];
  if (!tipo) return null;
  const equipos = EQUIPOS.find(([r]) => r.test(n))?.[1] ?? [];
  const limpio = base
    .replace(/^GTI\s*-\s*/i, "")
    .replace(/^HV[- ]/i, "Hoja de vida ")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  // Frase en minúscula conservando en mayúscula nombres de equipos, marcas y siglas.
  const titulo = limpio
    .split(" ")
    .map((w, i) => (SIGLAS.test(w) ? w.toUpperCase() : i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
  const conocido = DATOS_CONOCIDOS[n.replace(/^GTI - /, "GTI-")] ?? {};
  return { equipos, tipo, titulo, ...conocido };
}
