import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { FormCambiarClave } from "./form";

export const dynamic = "force-dynamic";

export default async function CambiarClave() {
  const s = await auth();
  if (!s?.user?.usuarioId) redirect("/ingresar");
  const u = await prisma.usuario.findUnique({ where: { id: s.user.usuarioId } });
  if (!u?.activo || u.versionSesion !== s.user.versionSesion) redirect("/ingresar?error=SesionVencida");
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-lienzo p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-borde bg-superficie shadow-suave">
        <div className="linea-marca h-1" />
        <div className="p-8">
          <h1 className="font-display text-xl font-semibold text-tinta">{u.debeCambiarClave ? "Cree su contraseña" : "Cambiar contraseña"}</h1>
          <p className="mt-1 mb-6 text-sm text-tenue">
            {u.debeCambiarClave ? `Hola, ${u.nombre}. Reemplace la contraseña temporal por una propia.` : "Al cambiarla se cierran sus otras sesiones."}
          </p>
          <FormCambiarClave obligatorio={u.debeCambiarClave} />
        </div>
      </div>
    </main>
  );
}
