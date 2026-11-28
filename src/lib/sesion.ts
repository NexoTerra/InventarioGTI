/** Usuario de la sesión actual, leído fresco de la base de datos (rol y estado al día). */
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function usuarioActual() {
  const s = await auth();
  if (!s?.user?.usuarioId) return null;
  const u = await prisma.usuario.findUnique({ where: { id: s.user.usuarioId } });
  // Una sesión de antes de un cambio o restablecimiento de clave ya no es válida.
  if (!u?.activo || u.versionSesion !== s.user.versionSesion) return null;
  return u;
}

export async function exigirUsuario() {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar?error=SesionVencida");
  if (u.debeCambiarClave) redirect("/cambiar-clave");
  return u;
}

/** Para páginas de registro de movimientos: solo el supervisor. */
export async function exigirSupervisor() {
  const u = await exigirUsuario();
  if (u.rol !== "SUPERVISOR") redirect("/?sinPermiso=1");
  return u;
}

/** Hojas de vida, documentos, mantenimientos y administración: supervisor o administrador de plataforma. */
export async function exigirGestion() {
  const u = await exigirUsuario();
  if (u.rol !== "SUPERVISOR" && u.rol !== "ADMIN") redirect("/?sinPermiso=1");
  return u;
}

export const puedeGestionar = (rol?: string) => rol === "SUPERVISOR" || rol === "ADMIN";
