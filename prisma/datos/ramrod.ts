/**
 * Taladro JOY RAMROD — transcrito de su hoja de vida (GTI-EXP-EQU-001, versión 1, generada 4/11/2026).
 * Los documentos (factura, manifiesto, póliza, soportes) se suben desde la aplicación; no se guardan en el repositorio.
 */
import type { TipoMantenimiento } from "@prisma/client";
import type { DatosTecnicos } from "../../src/lib/inventario/completitud";

const c = (valor: string | number) => ({ valor, confianza: "CONOCIDO" as const });

export const RAMROD = {
  codigoInterno: "TAL-01",
  nombre: "JOY RAMROD",
  marca: "JOY",
  modelo: "JOY RAMROD",
  // Los taladros no tienen serial propio; 08803243 es el serial del motor DEUTZ.
  datosTecnicos: {
    descripcion: c("Taladro de perforación mecánico a roto-percusión con sistema wire line"),
    marca: c("JOY"),
    modelo: c("JOY RAMROD"),
    potenciaHP: c(76),
    motor: c("DEUTZ"),
    tipoMotor: c("F4L914"),
    serialMotor: c("08803243"),
    color: c("Amarillo y negro"),
    dimensiones: c("2,85 m × 1,85 m × 6,30 m"),
    anguloPerforacion: c("0° - 90°"),
    pesoKg: c(3500),
    rpm: c(2500),
    capacidadNQ: c(400),
    capacidadHQ: c(100),
    capacidadAW: c(30),
    velocidades: c("4 adelante + reversa"),
    fechaCompra: c("2023-04-18"),
    facturaCompra: c("RL622 — INT. ING. SUPERVISION S.A.S"),
  } satisfies DatosTecnicos,
};

export const PLANES_RAMROD: { actividad: string; frecuenciaTexto: string; frecuenciaMeses?: number; frecuenciaHoras?: number; patron?: RegExp }[] = [
  { actividad: "Cambio de aceite de motor y filtros", frecuenciaTexto: "Cada 500 horas de trabajo y/o cada 3 meses", frecuenciaHoras: 500, frecuenciaMeses: 3, patron: /aceites y filtros|aceite de transmisión, motor/ },
  { actividad: "Cambio de aceite de transmisión", frecuenciaTexto: "Cada 1000 horas de trabajo y/o cada 6 meses", frecuenciaHoras: 1000, frecuenciaMeses: 6, patron: /aceite de transmisión/ },
  { actividad: "Cambio de aceite hidráulico", frecuenciaTexto: "Cada 1000 horas de trabajo y/o cada 6 meses", frecuenciaHoras: 1000, frecuenciaMeses: 6, patron: /cambio de aceite hidráulico|, aceite hidráulico/ },
  { actividad: "Revisión general, engrase y tensión", frecuenciaTexto: "Cada jornada laboral" },
];

export type M = [fecha: string, tipo: TipoMantenimiento, descripcion: string, lugar: string, insumos?: string];
const P: TipoMantenimiento = "PREVENTIVO";
const C: TipoMantenimiento = "CORRECTIVO";

/** 29 mantenimientos realizados (12 preventivos, 17 correctivos). Fecha en formato AAAA-MM-DD. */
export const MANTENIMIENTOS_RAMROD: M[] = [
  ["2026-10-02", C, "Reparación y soldadura de la base soporte de la torre hidráulica", "Metalindustrial", "Soldadura"],
  ["2026-08-24", C, "Reparación del alternador, cambio de escobillas y ajuste", "Eléctricos El Niño", "Escobillas"],
  ["2026-08-10", P, "Cambio de aceite hidráulico, soldadura de guardas de seguridad, reparación de fugas de aceite, cambio de correas del motor, mantenimiento de la caja de cambios", "Oficina GTI", "Correas y aceite hidráulico"],
  ["2026-04-21", C, "Cambio de batería y reparación del alternador", "Bodega GTI", "Batería"],
  ["2026-03-30", C, "Reparación de bomba hidráulica", "Tecnihidráulica"],
  ["2026-03-27", C, "Soldadura de patines, platinado y refuerzo", "Axiatech", "Soldadura y platina"],
  ["2026-03-24", C, "Reparación de gatos de avance", "Copacabana", "Empaques"],
  ["2026-03-18", P, "Cambio de aceites y filtros", "Bodega GTI", "Aceites y filtros"],
  ["2026-01-08", P, "Cambio de cruceta del cardán", "Copacabana", "Cruceta"],
  ["2025-10-22", P, "Mantenimiento general, cambio de aceites y filtros", "Bodega GTI", "Pintura, aceites y filtros"],
  ["2025-08-24", C, "Cambio de polea de arrastre", "Carolina del Príncipe", "Polea"],
  ["2025-05-19", C, "Cambio de canastillas de la caja de engranajes", "Carolina del Príncipe", "Canastillas"],
  ["2025-04-07", P, "Cambio de aceites y filtros", "Carolina del Príncipe", "Aceites y filtros"],
  ["2025-04-04", C, "Reparación del chuck hidráulico", "Metalindustrial"],
  ["2025-02-11", C, "Cambio de cruceta del cardán", "Ituango", "Cruceta"],
  ["2025-01-29", C, "Reparación clutch", "Ituango"],
  ["2024-12-04", P, "Soldadura de patines", "Bodega GTI"],
  ["2024-11-06", P, "Cambio de acelerador, guayas, aceites y filtros", "Bodega GTI", "Acelerador, guaya, aceites y filtros"],
  ["2024-09-23", C, "Cambio de guaya de arrastre", "Aris Mining Marmato", "Guaya de arrastre"],
  ["2024-07-23", P, "Mantenimiento general, cambio de aceites y filtros", "Bodega GTI", "Aceites y filtros"],
  ["2024-07-17", C, "Reparación del chuck hidráulico", "Metalindustrial"],
  ["2024-05-08", P, "Mantenimiento del sistema de clutch", "Bodega GTI"],
  ["2024-03-11", P, "Mantenimiento general, cambio de aceites y filtros", "Bodega GTI", "Aceites y filtros"],
  ["2024-02-26", C, "Cambio de rodamientos de la caja de engranajes", "Bodega GTI", "Rodamientos"],
  ["2024-02-26", C, "Cambio de empaques de botellas de los gatos hidráulicos", "Bodega GTI", "Empaquetadura de botellas"],
  ["2023-10-18", C, "Cambio de aceite de transmisión, motor y filtros", "Bodega GTI", "Aceites y filtros"],
  ["2023-06-15", C, "Reparación de botellas del mandril", "Bodega GTI"],
  ["2023-05-17", P, "Cambio de aceite de transmisión, motor y filtros", "Bodega GTI", "Aceites y filtros"],
  ["2023-05-08", P, "Cambio de batería", "Bodega GTI", "Batería"],
];
