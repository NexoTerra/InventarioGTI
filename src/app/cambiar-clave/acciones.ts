"use server";
import { auth, unstable_update } from "@/auth";
import { cambiarClave } from "@/lib/claves";
import { ErrorNegocio } from "@/lib/inventario/errores";

export async function cambiarClaveAccion(_: string | null, f: FormData): Promise<string | null> {
  const s = await auth();
  if (!s?.user?.usuarioId) return "Su sesión terminó. Ingrese de nuevo.";
  const nueva = String(f.get("nueva") ?? "");
  if (nueva !== String(f.get("confirmacion") ?? "")) return "La confirmación no coincide con la nueva contraseña.";
  try {
    const versionSesion = await cambiarClave(s.user.usuarioId, String(f.get("actual") ?? ""), nueva);
    // Actualiza esta sesión a la nueva versión (las demás quedan cerradas).
    await unstable_update({ user: { ...s.user }, versionSesion } as never);
  } catch (e) {
    if (e instanceof ErrorNegocio) return e.message;
    throw e;
  }
  return "ok";
}
