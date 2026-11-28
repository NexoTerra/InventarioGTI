/**
 * Ingreso con correo y contraseña.
 * - Las claves se guardan con hash bcrypt (costo 12).
 * - 5 intentos fallidos bloquean la cuenta 15 minutos.
 * - Al crear o restablecer una clave, el usuario debe cambiarla en su primer ingreso.
 * - Cambiar o restablecer la clave cierra las sesiones anteriores (versionSesion).
 */
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { ErrorNegocio } from "@/lib/inventario/errores";

const COSTO = 12;
export const MAX_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 15;
// Hash de referencia para comparar cuando el correo no existe (mismo tiempo de respuesta).
const HASH_FICTICIO = bcrypt.hashSync("clave-que-no-existe", COSTO);

/** Clave temporal legible: 12 caracteres sin confusiones (sin 0/O, 1/l/I). */
export function generarClaveTemporal() {
  const letras = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  while (!/[a-z]/.test(c) || !/[A-Z]/.test(c) || !/\d/.test(c)) {
    c = Array.from({ length: 12 }, () => letras[randomInt(letras.length)]).join("");
  }
  return c;
}

export function validarClaveNueva(clave: string) {
  if (clave.length < 10) throw new ErrorNegocio("DATOS_INVALIDOS", "La contraseña debe tener al menos 10 caracteres");
  if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(clave) || !/\d/.test(clave)) {
    throw new ErrorNegocio("DATOS_INVALIDOS", "La contraseña debe combinar letras y números");
  }
}

export type ResultadoIngreso =
  | { ok: true; usuario: { id: string; nombre: string; email: string; rol: string; debeCambiarClave: boolean; versionSesion: number } }
  | { ok: false; motivo: "credenciales" | "bloqueado" };

export async function verificarIngreso(emailCrudo: string, clave: string, ahora = new Date()): Promise<ResultadoIngreso> {
  const email = emailCrudo.trim().toLowerCase();
  const u = email ? await prisma.usuario.findUnique({ where: { email } }) : null;
  if (!u || !u.activo || !u.claveHash) {
    await bcrypt.compare(clave, HASH_FICTICIO);
    return { ok: false, motivo: "credenciales" };
  }
  if (u.bloqueadoHasta && u.bloqueadoHasta > ahora) return { ok: false, motivo: "bloqueado" };
  if (!(await bcrypt.compare(clave, u.claveHash))) {
    const intentos = u.intentosFallidos + 1;
    const bloquear = intentos >= MAX_INTENTOS;
    await prisma.usuario.update({
      where: { id: u.id },
      data: { intentosFallidos: bloquear ? 0 : intentos, bloqueadoHasta: bloquear ? new Date(ahora.getTime() + MINUTOS_BLOQUEO * 60_000) : u.bloqueadoHasta },
    });
    return { ok: false, motivo: bloquear ? "bloqueado" : "credenciales" };
  }
  await prisma.usuario.update({ where: { id: u.id }, data: { intentosFallidos: 0, bloqueadoHasta: null, ultimoIngreso: ahora } });
  return {
    ok: true,
    usuario: { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, debeCambiarClave: u.debeCambiarClave, versionSesion: u.versionSesion },
  };
}

/** Asigna una clave temporal (usuario nuevo o restablecimiento). Devuelve la clave para entregarla una sola vez. */
export async function asignarClaveTemporal(usuarioId: string) {
  const clave = generarClaveTemporal();
  await prisma.usuario.update({
    where: { id: usuarioId },
    data: {
      claveHash: await bcrypt.hash(clave, COSTO),
      debeCambiarClave: true,
      intentosFallidos: 0,
      bloqueadoHasta: null,
      versionSesion: { increment: 1 },
    },
  });
  return clave;
}

/** El usuario cambia su clave. Devuelve la nueva versión de sesión. */
export async function cambiarClave(usuarioId: string, actual: string, nueva: string) {
  const u = await prisma.usuario.findUniqueOrThrow({ where: { id: usuarioId } });
  if (!u.claveHash || !(await bcrypt.compare(actual, u.claveHash))) throw new ErrorNegocio("DATOS_INVALIDOS", "La contraseña actual no es correcta");
  validarClaveNueva(nueva);
  if (nueva === actual) throw new ErrorNegocio("DATOS_INVALIDOS", "La nueva contraseña debe ser distinta de la actual");
  const r = await prisma.usuario.update({
    where: { id: usuarioId },
    data: { claveHash: await bcrypt.hash(nueva, COSTO), debeCambiarClave: false, versionSesion: { increment: 1 } },
  });
  await prisma.auditoria.create({ data: { usuarioId, accion: "CAMBIO_CLAVE", entidad: "Usuario", entidadId: usuarioId } });
  return r.versionSesion;
}
