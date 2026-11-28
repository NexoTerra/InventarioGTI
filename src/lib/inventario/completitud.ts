import type { TipoActivo } from "@prisma/client";
import { FICHAS } from "./fichas";

export type Confianza = "CONOCIDO" | "ESTIMADO" | "DESCONOCIDO";
export type DatoTecnico = { valor?: string | number | null; confianza: Confianza };
export type DatosTecnicos = Record<string, DatoTecnico>;

/** Campos que se espera conocer de cada tipo de activo para considerar la ficha completa. */
export const CAMPOS_CLAVE: Record<TipoActivo | "GENERAL", string[]> = {
  GENERAL: ["marca", "modelo", "serialFabricante"],
  ...(Object.fromEntries(Object.entries(FICHAS).map(([k, v]) => [k, v.map((c) => c.clave)])) as Record<TipoActivo, string[]>),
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
