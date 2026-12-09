import { toSVG } from "bwip-js/node";
import { rutaCodigo } from "./codigos";

/** Dirección pública de la app (la misma que usa el ingreso). */
export const urlPublica = () => (process.env.APP_URL ?? process.env.AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Enlace que va dentro del QR. */
export const enlaceCodigo = (codigo: string) => `${urlPublica()}${rutaCodigo(codigo)}`;

/** SVG del QR con el enlace al elemento o movimiento. */
export function qrSvg(codigo: string) {
  // eclevel (corrección de errores) es opción válida de BWIPP aunque los tipos no la declaren.
  return toSVG({ bcid: "qrcode", text: enlaceCodigo(codigo), eclevel: "M", scale: 2 } as Parameters<typeof toSVG>[0]);
}

/** SVG del código de barras Code 128 con el código solo (para pistola lectora 1D). */
export function barrasSvg(codigo: string) {
  return toSVG({ bcid: "code128", text: codigo, height: 9, scale: 2, includetext: false, paddingwidth: 0, paddingheight: 0 });
}
