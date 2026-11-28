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
