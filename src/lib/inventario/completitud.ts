import type { TipoActivo } from "@prisma/client";

export type Confianza = "CONOCIDO" | "ESTIMADO" | "DESCONOCIDO";
export type DatoTecnico = { valor?: string | number | null; confianza: Confianza };
export type DatosTecnicos = Record<string, DatoTecnico>;

/** Campos que se espera conocer de cada tipo de activo para considerar la ficha completa. */
export const CAMPOS_CLAVE: Record<TipoActivo | "GENERAL", string[]> = {
  GENERAL: ["marca", "modelo", "serialFabricante", "anioFabricacion", "fotoPlaca"],
  // Formato GTI-EXP-EQU-001 "Ficha técnica de equipos de perforación".
  TALADRO: [
    "descripcion", "marca", "modelo", "potenciaHP", "motor", "tipoMotor", "serialFabricante", "color",
    "dimensiones", "anguloPerforacion", "pesoKg", "rpm", "capacidades", "velocidades", "fotos",
  ],
  TRIPODE: ["marca", "modelo", "serialFabricante", "anioFabricacion", "fotoPlaca", "alturaM", "capacidadCargaKg", "material"],
  MOTOBOMBA: [
    "marca", "modelo", "serialFabricante", "anioFabricacion", "fotoPlaca",
    "motorMarca", "potenciaHP", "combustible", "caudalLpm", "presionMaxPsi",
  ],
  EQUIPO_MANUAL: ["marca", "modelo", "serialFabricante", "anioFabricacion", "fotoPlaca"],
  OTRO: ["marca", "modelo", "serialFabricante", "anioFabricacion", "fotoPlaca"],
};

/**
 * % de completitud de la hoja de vida. Un dato CONOCIDO vale 1, uno ESTIMADO vale 0,5
 * y uno DESCONOCIDO o ausente vale 0.
 */
export function calcularCompletitud(tipo: TipoActivo | null | undefined, datos: DatosTecnicos): number {
  const campos = CAMPOS_CLAVE[tipo ?? "GENERAL"];
  const puntos = campos.reduce((acc, campo) => {
    const d = datos[campo];
    if (!d || d.valor === undefined || d.valor === null || d.valor === "") return acc;
    return acc + (d.confianza === "CONOCIDO" ? 1 : d.confianza === "ESTIMADO" ? 0.5 : 0);
  }, 0);
  return Math.round((puntos / campos.length) * 100);
}
