/**
 * Campos de la hoja de vida por tipo de activo, siguiendo el formato
 * GTI-EXP-EQU-001 "Ficha técnica de equipos de perforación".
 * Cada valor se guarda con su confianza: CONOCIDO, ESTIMADO o DESCONOCIDO.
 */
import type { TipoActivo } from "@prisma/client";

/** Equipos de perforación: tienen líneas, regla de oro y son ubicación de su herramienta y tubería. */
export const TIPOS_PERFORACION: TipoActivo[] = ["TALADRO", "TRIPODE"];
export const esPerforadora = (t?: TipoActivo | null) => !!t && TIPOS_PERFORACION.includes(t);

export type CampoFicha = { clave: string; etiqueta: string; grupo: "general" | "tecnica"; unidad?: string };

const g = (clave: string, etiqueta: string, unidad?: string): CampoFicha => ({ clave, etiqueta, grupo: "general", unidad });
const t = (clave: string, etiqueta: string, unidad?: string): CampoFicha => ({ clave, etiqueta, grupo: "tecnica", unidad });

const BASICOS = [g("descripcion", "Equipo"), g("marca", "Marca"), g("modelo", "Modelo")];

const FICHA_PERFORACION: CampoFicha[] = [
  ...BASICOS,
  g("potenciaHP", "Potencia", "HP"),
  g("motor", "Motor"),
  g("tipoMotor", "Tipo de motor"),
  g("serialMotor", "Serial del motor"),
  g("color", "Color"),
  t("dimensiones", "Dimensiones (L×A×H)"),
  t("anguloPerforacion", "Ángulo de perforación"),
  t("pesoKg", "Peso del equipo", "kg"),
  t("rpm", "RPM"),
  t("capacidadNQ", "Capacidad NQ", "m"),
  t("capacidadHQ", "Capacidad HQ", "m"),
  t("capacidadAW", "Capacidad AW", "m"),
  t("velocidades", "Velocidades"),
];

export const FICHAS: Record<TipoActivo, CampoFicha[]> = {
  // Los taladros no tienen serial propio: se registra el del motor.
  TALADRO: FICHA_PERFORACION,
  // Los trípodes de percusión (ej. HIEARNS HR186FS) usan la misma ficha GTI-EXP-EQU.
  TRIPODE: FICHA_PERFORACION,
  MOTOBOMBA: [
    ...BASICOS,
    g("motor", "Motor"),
    g("tipoMotor", "Tipo de motor"),
    g("serialMotor", "Serial del motor"),
    g("potenciaHP", "Potencia", "HP"),
    g("combustible", "Combustible"),
    t("caudal", "Caudal", "L/min"),
    t("presionMax", "Presión máxima", "psi"),
    t("pesoKg", "Peso", "kg"),
  ],
  EQUIPO_MANUAL: [...BASICOS, g("serialFabricante", "Serial"), g("potenciaHP", "Potencia", "HP"), t("pesoKg", "Peso", "kg")],
  OTRO: [...BASICOS, g("serialFabricante", "Serial")],
};
