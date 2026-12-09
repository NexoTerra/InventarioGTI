/**
 * Códigos que se imprimen en etiquetas y remisiones, y cómo se interpretan al escanearlos.
 *
 * Cada etiqueta lleva el mismo dato en dos formas:
 *  - QR con el enlace completo (https://…/q/CODIGO): lo abre cualquier celular.
 *  - Código de barras Code 128 con el código solo (CODIGO): lo lee cualquier pistola lectora.
 * Una pistola funciona como teclado: escribe lo leído y pulsa Enter. La app acepta las dos formas.
 *
 * Este módulo no toca la base de datos: lo usan tanto el servidor como el navegador.
 */

/** Código de un movimiento (remisión): MOV-000123. */
export const codigoMovimiento = (consecutivo: number) => `MOV-${String(consecutivo).padStart(6, "0")}`;

/** Ruta corta que resuelve cualquier código impreso. */
export const rutaCodigo = (codigo: string) => `/q/${encodeURIComponent(codigo)}`;

/**
 * Normaliza lo que entrega una pistola o una cámara: acepta el enlace del QR
 * (https://dominio/q/CODIGO) o el código solo, con espacios o minúsculas.
 */
export function codigoDesdeLectura(texto: string): string {
  let t = texto.trim();
  const enlace = t.match(/\/q\/([^/?#\s]+)/i);
  if (enlace) t = decodeURIComponent(enlace[1]);
  // Pistola configurada con teclado de EE. UU. en un Windows en español: el guion llega como apóstrofo.
  if (!t.includes("-")) t = t.replace(/'/g, "-");
  return t.replace(/\s+/g, " ").toLocaleUpperCase("es-CO");
}

/** Número de consecutivo si el código es de movimiento (MOV-000123 o MOV-123). */
export function consecutivoDeCodigo(codigo: string): number | null {
  const m = codigo.match(/^MOV-?(\d+)$/i);
  return m ? Number(m[1]) : null;
}
