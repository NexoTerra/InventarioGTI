/**
 * Equipos de perforación transcritos de sus hojas de vida (formato GTI-EXP-EQU, generadas en sept. 2026)
 * y fichas técnicas. Los PDF se cargan con `npm run importar:documentos`, no se guardan en el repositorio.
 */
import type { Linea, TipoActivo, TipoMantenimiento } from "@prisma/client";
import type { DatosTecnicos } from "../../src/lib/inventario/completitud";
import { MANTENIMIENTOS_RAMROD, PLANES_RAMROD, RAMROD } from "./ramrod";

const c = (valor: string | number) => ({ valor, confianza: "CONOCIDO" as const });
const P: TipoMantenimiento = "PREVENTIVO";
const C: TipoMantenimiento = "CORRECTIVO";
export type Mantenimiento = [fecha: string, tipo: TipoMantenimiento, descripcion: string, lugar: string, insumos?: string];
export type Plan = { actividad: string; frecuenciaTexto: string; frecuenciaMeses?: number; frecuenciaHoras?: number; patron?: RegExp };

/**
 * Plan de mantenimiento preventivo anual 2026 (cronograma GTI) de los taladros de roto-percusión.
 * `patron` identifica en el historial el último registro que cumplió la actividad (estimación inicial).
 */
export const PLAN_ANUAL_TALADRO: Plan[] = [
  { actividad: "Inspección visual general y verificación de niveles (aceite motor, hidráulico, refrigerante y combustible)", frecuenciaTexto: "Diario / Semanal — Antes de cada operación" },
  { actividad: "Engrase y lubricación de puntos móviles (rodamientos, pasadores, cadenas)", frecuenciaTexto: "Mensual — Cada jornada laboral", frecuenciaMeses: 1 },
  { actividad: "Revisión general, tensión de cadenas/correas y ajuste de pernos y guardas", frecuenciaTexto: "Mensual — Cada jornada laboral", frecuenciaMeses: 1, patron: /cadena|correa|guarda/ },
  { actividad: "Cambio de aceite de motor y filtros (aceite, aire y combustible)", frecuenciaTexto: "Trimestral — Cada 500 horas de trabajo y/o cada 3 meses", frecuenciaMeses: 3, frecuenciaHoras: 500, patron: /aceites? y filtros|aceite de motor/ },
  { actividad: "Revisión del sistema hidráulico (mangueras, sellos, acoples y presiones)", frecuenciaTexto: "Trimestral — Cada 250 horas aprox.", frecuenciaMeses: 3, frecuenciaHoras: 250, patron: /hidráulic/ },
  { actividad: "Revisión del sistema eléctrico, batería y conexiones", frecuenciaTexto: "Trimestral — Cada 250 horas aprox.", frecuenciaMeses: 3, frecuenciaHoras: 250, patron: /eléctric|batería|alternador|motor de arranque/ },
  { actividad: "Inspección de cabezal de rotación / mordazas y unidad de avance", frecuenciaTexto: "Trimestral — Cada 250 horas aprox.", frecuenciaMeses: 3, frecuenciaHoras: 250, patron: /rotaria|mandril|cabezote|gatos de avance|chuck/ },
  { actividad: "Revisión y ajuste del sistema de clutch/embrague y frenos", frecuenciaTexto: "Trimestral — Cada 250 horas aprox.", frecuenciaMeses: 3, frecuenciaHoras: 250, patron: /clutch|embrague/ },
  { actividad: "Cambio de aceite de transmisión / caja de velocidades", frecuenciaTexto: "Semestral — Cada 1000 horas de trabajo y/o cada 6 meses", frecuenciaMeses: 6, frecuenciaHoras: 1000, patron: /aceite de transmisión|aceite de motor, caja de engranajes/ },
  { actividad: "Cambio de aceite hidráulico y filtro hidráulico", frecuenciaTexto: "Semestral — Cada 1000 horas de trabajo y/o cada 6 meses", frecuenciaMeses: 6, frecuenciaHoras: 1000, patron: /cambio de aceite hidráulico|, aceite hidráulico/ },
  { actividad: "Revisión general mayor, inspección estructural, pruebas y calibración", frecuenciaTexto: "Anual", frecuenciaMeses: 12, patron: /mantenimiento general/ },
];

/** El trípode de percusión solo tiene las actividades 1, 2, 3, 4 y 11 del plan. */
export const PLAN_ANUAL_TRIPODE: Plan[] = [0, 1, 2, 3, 10].map((i) => PLAN_ANUAL_TALADRO[i]);

export type EquipoInicial = {
  articulo: "EQ-TAL" | "EQ-TRI";
  tipo: TipoActivo;
  codigoInterno: string;
  nombre?: string;
  codigoHojaVida?: string;
  lineasHabilitadas: Linea[];
  datosTecnicos: DatosTecnicos;
  notas?: string;
  planes: Plan[];
  mantenimientos: Mantenimiento[];
};

const PERCUSION = "Taladro de perforación mecánico a roto-percusión con sistema wire line";

export const EQUIPOS: EquipoInicial[] = [
  {
    articulo: "EQ-TAL",
    tipo: "TALADRO",
    codigoInterno: RAMROD.codigoInterno,
    nombre: RAMROD.nombre,
    codigoHojaVida: "GTI-EXP-EQU-001",
    lineasHabilitadas: ["AW", "NQ", "HQ"],
    datosTecnicos: RAMROD.datosTecnicos,
    planes: PLANES_RAMROD,
    mantenimientos: MANTENIMIENTOS_RAMROD,
  },
  {
    articulo: "EQ-TAL",
    tipo: "TALADRO",
    codigoInterno: "TAL-02",
    nombre: "JOY",
    codigoHojaVida: "GTI-EXP-EQU-002",
    lineasHabilitadas: ["AW", "NQ"],
    datosTecnicos: {
      descripcion: c(PERCUSION), marca: c("JOY"), modelo: c("JOY"), potenciaHP: c(68), motor: c("DEUTZ"),
      tipoMotor: c("TD 226 B-21"), serialMotor: c("4B11L003880"), color: c("Amarillo y negro"),
      dimensiones: c("2,85 m × 1,85 m × 6,60 m"), anguloPerforacion: c("0° - 90°"), pesoKg: c(3000), rpm: c(2500),
      capacidadNQ: c(200), capacidadHQ: c(80), capacidadAW: c(30), velocidades: c("4 adelante + reversa"),
    },
    notas: "Declaración de importación DIAN 032013000256494-4 (2013).",
    planes: PLAN_ANUAL_TALADRO,
    mantenimientos: [
      ["2026-09-09", C, "Reparación de motor de arranque", "Granizal", "Escobillas"],
      ["2026-09-01", C, "Reparación de culata y fugas de aceite hidráulico", "Oficina GTI", "Empaques"],
      ["2026-07-13", C, "Reparación de la caja de cambios, cambio de rodamientos y retenedores, reparación de inyectores", "Oficina GTI", "Rodamientos y retenedores"],
      ["2026-07-03", C, "Reparación del motor de arranque", "Oficina GTI"],
      ["2026-06-09", C, "Cambio de bomba hidráulica, aceite hidráulico, pintura y mantenimiento general", "Oficina GTI", "Bomba hidráulica, aceite y pintura"],
      ["2026-03-26", C, "Reparación del omega de la bomba hidráulica", "Copacabana"],
      ["2026-02-17", C, "Ajuste del sistema del clutch", "Copacabana"],
      ["2026-02-16", C, "Mantenimiento de inyectores", "Copacabana"],
      ["2026-01-22", C, "Reparación del sistema de la rotaria", "Bodega GTI", "Rodamientos"],
      ["2025-12-03", C, "Reparación y mantenimiento general, cambio de retenedores, pintura, aceites y filtros", "Bodega GTI", "Pintura, aceites y filtros"],
      ["2025-11-14", C, "Reparación del sistema eléctrico", "Aris Mining Marmato"],
      ["2025-11-04", C, "Cambio del omega de la bomba hidráulica", "Aris Mining Marmato", "Omega"],
      ["2025-10-01", C, "Reparación del clutch", "Aris Mining Marmato"],
      ["2025-08-02", C, "Cambio del omega de la bomba hidráulica", "Aris Mining Marmato", "Omega"],
      ["2025-07-14", C, "Cambio de batería", "Aris Mining Marmato", "Batería"],
      ["2025-07-12", C, "Cambio de cuña de la bomba hidráulica", "Aris Mining Marmato", "Cuña de la bomba"],
      ["2025-06-03", P, "Cambio de aceites y filtros", "Bodega GTI", "Aceites y filtros"],
      ["2025-05-09", C, "Reparación del sistema del malacate", "Carolina del Príncipe"],
      ["2025-04-08", C, "Reparación del selector", "Carolina del Príncipe"],
      ["2025-03-11", C, "Reparación del sistema de la rotaria", "Carolina del Príncipe"],
      ["2025-01-15", C, "Cambio de aceites y filtros", "Taller Industrial Multiservicios", "Aceites y filtros"],
      ["2025-01-15", C, "Instalación de caja de cambios, adaptación de cadena piñón a la caja de engranajes, instalación y modificación del gallinazo de la torre, reparación del motor y el sistema de la rotaria", "Taller Industrial Multiservicios", "Caja de cambios, gallinazo, rodamientos y retenedores"],
      ["2024-06-12", P, "Cambio de aceites y filtros", "Bodega GTI", "Aceites y filtros"],
      ["2024-04-30", C, "Cambio de rodamientos del mandril y revisión de la cadena de transmisión", "Bodega GTI", "Rodamientos"],
    ],
  },
  {
    articulo: "EQ-TAL",
    tipo: "TALADRO",
    codigoInterno: "TAL-03",
    nombre: "XY-1B",
    codigoHojaVida: "GTI-EXP-EQU-003",
    lineasHabilitadas: ["AW", "NQ"],
    datosTecnicos: {
      descripcion: c(PERCUSION), marca: c("XY"), modelo: c("XY-1B"), potenciaHP: c(28.5), motor: c("LOMBARDINI"),
      tipoMotor: c("9 LD 625/2"), serialMotor: c("5943130"), color: c("Rojo con negro"),
      dimensiones: c("2,5 m × 1,2 m × 6,0 m"), anguloPerforacion: c("90°"), pesoKg: c(950), rpm: c(3000),
      capacidadNQ: c(60), capacidadHQ: c(20), capacidadAW: c(30), velocidades: c("3 adelante"),
    },
    notas: "Modelo 2012. Compraventa y certificado de propiedad: ver documentos legales del equipo.",
    planes: PLAN_ANUAL_TALADRO,
    mantenimientos: [
      ["2026-09-04", C, "Cambio de cadena paso 60", "Granizal", "Cadena paso 60"],
      ["2026-06-10", P, "Mantenimiento general del taladro, motor, sistema hidráulico y rotaria y cambio de aceites y filtros", "Oficina GTI", "Filtros, aceites y empaques"],
      ["2026-04-30", C, "Cambio de batería", "Bodega GTI", "Batería"],
      ["2026-03-16", C, "Cambio de cadena paso 60", "Carolina del Príncipe", "Cadena paso 60"],
      ["2026-02-24", C, "Reparación de bandas de arrastre", "Metalindustrial", "Bandas"],
      ["2026-01-07", C, "Cambio del eje de salida de la caja de engranajes", "Metalindustrial", "Eje de salida"],
      ["2025-10-25", P, "Cambio de aceite de motor, caja de engranajes, caja de cambios y filtros de aceite y ACPM", "Bodega GTI", "Filtros y aceites"],
      ["2025-07-02", C, "Reparación de piñones de la caja de engranajes", "Popayán", "Piñones"],
      ["2025-04-16", P, "Cambio de aceite de motor, caja de engranajes, caja de cambios y filtros de aceite y ACPM", "Carolina del Príncipe", "Filtros y aceites"],
      ["2025-04-15", C, "Revisión y reparación del motor", "Metalindustrial", "Empaques"],
      ["2025-03-03", C, "Reparación de los piñones satélites del malacate", "Metalindustrial", "Piñones"],
      ["2025-01-27", C, "Reparación del speed de la rotaria", "Metalindustrial", "Rodillos"],
      ["2025-01-16", C, "Reparación de piñones de la caja de engranajes", "Metalindustrial", "Piñones"],
      ["2024-10-10", P, "Cambio de aceite de motor, caja de engranajes, caja de cambios y filtros de aceite y ACPM", "Bodega GTI", "Filtros y aceites"],
      ["2024-08-01", C, "Cambio de piñones del malacate", "Metalindustrial", "Piñones"],
      ["2024-07-16", C, "Cambio de mofle", "Metalindustrial", "Mofle"],
      ["2024-04-30", P, "Cambio de rodillos del cabezote superior y revisión de la cadena de transmisión", "Bodega GTI", "Rodillos y retenedores"],
    ],
  },
  {
    articulo: "EQ-TAL",
    tipo: "TALADRO",
    codigoInterno: "TAL-04",
    nombre: "PETTY",
    lineasHabilitadas: ["AW", "NQ"],
    // Ficha técnica PETTY: no tiene hoja de vida en formato GTI ni historial de mantenimientos.
    datosTecnicos: {
      descripcion: c("Taladro de perforación corazonada"), marca: c("XY-1"), modelo: { confianza: "DESCONOCIDO" },
      potenciaHP: c(25.5), motor: c("Lombardini"), tipoMotor: c("9 LD 625-2"), serialMotor: c("5944801"), rpm: c(3500),
      velocidades: c("3 adelante, sin reversa"),
    },
    notas:
      "Caja de engranajes Petty (China). Motor refrigerado por aire. Filtro de aceite A-54 SP (PARTMO), filtro ACPM A-243004 (PARTMO). " +
      "Embrague seco automotriz 12\", mecánico de palanca. Arranque eléctrico Vulko VK 531 12 V; batería 12 V 650 A/H. " +
      "Bomba de piñones acoplada a la caja con piñón-cadena; avance por cable de acero 1/2\"; torre mecánica; wire-line hidráulico; chuck mecánico. " +
      "Montado sobre chasis metálico retráctil, patines protegidos con madera; tanque de combustible de 5 galones al costado del motor.",
    planes: PLAN_ANUAL_TALADRO,
    mantenimientos: [],
  },
  {
    articulo: "EQ-TRI",
    tipo: "TRIPODE",
    codigoInterno: "TRI-01",
    nombre: "HIEARNS HR186FS",
    codigoHojaVida: "GTI-EXP-EQU-006",
    lineasHabilitadas: ["AW"],
    datosTecnicos: {
      descripcion: c("Taladro de perforación mecánico a percusión"), marca: c("HIEARNS"), modelo: c("HR186FS"), potenciaHP: c(9),
      motor: c("HIEARNS"), tipoMotor: c("Percusión"), serialMotor: c("24074033"), color: c("Amarillo"),
      dimensiones: c("3,00 m × 3,00 m × 4,00 m"), anguloPerforacion: c("90°"), pesoKg: c(100), rpm: c(1800),
      capacidadNQ: c(0), capacidadHQ: c(0), capacidadAW: c(20), velocidades: c("1 adelante"),
    },
    notas: "Motor diésel HIEARNS HR186FS monocilíndrico 418 cc, aceite SAE 15W-40 (1,65 L). Factura de compra: ver documentos del equipo.",
    planes: PLAN_ANUAL_TRIPODE,
    mantenimientos: [["2026-07-29", P, "Cambio de aceite de motor", "Oficina GTI", "Aceite de motor"]],
  },
];

/** Último registro del historial que coincide con el patrón de la actividad (estimación inicial de "última ejecución"). */
export function ultimaEjecucion(plan: Plan, historial: Mantenimiento[]): Date | undefined {
  if (!plan.patron) return undefined;
  const fechas = historial.filter(([, , d]) => plan.patron!.test(d.toLowerCase())).map(([f]) => new Date(f));
  return fechas.sort((a, b) => +b - +a)[0];
}
