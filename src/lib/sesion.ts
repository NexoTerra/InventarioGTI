/** Usuario de la sesión actual, leído fresco de la base de datos (rol y estado al día). */
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export async function usuarioActual() {
  const s = await auth();
  if (!s?.user?.usuarioId) return null;
  const u = await prisma.usuario.findUnique({ where: { id: s.user.usuarioId } });
  return u?.activo ? u : null;
}

export async function exigirUsuario() {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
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
