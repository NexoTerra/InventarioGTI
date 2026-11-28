import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { usuarioActual } from "@/lib/sesion";
import { MAX_INTENTOS, MINUTOS_BLOQUEO } from "@/lib/claves";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const ERRORES: Record<string, string> = {
  credenciales: "Correo o contraseña incorrectos.",
  bloqueado: `La cuenta quedó bloqueada ${MINUTOS_BLOQUEO} minutos por ${MAX_INTENTOS} intentos fallidos. Intente más tarde o pida al administrador que restablezca su contraseña.`,
  SesionVencida: "Su sesión terminó. Ingrese de nuevo.",
};

/** Solo redirige dentro de la aplicación (evita redirecciones abiertas). */
function rutaInterna(url?: string) {
  if (!url) return "/";
  try {
    const u = new URL(url, "http://interno");
    const mismoSitio = u.origin === "http://interno" || (process.env.APP_URL && url.startsWith(process.env.APP_URL));
    return mismoSitio && u.pathname !== "/ingresar" ? `${u.pathname}${u.search}` : "/";
  } catch {
    return "/";
  }
}

export default async function Ingresar({ searchParams }: { searchParams: Promise<{ error?: string; code?: string; callbackUrl?: string }> }) {
  const { error, code, callbackUrl } = await searchParams;
  const destino = rutaInterna(callbackUrl);
  if (await usuarioActual()) redirect(destino);
  const mensaje = error ? (ERRORES[code ?? ""] ?? ERRORES[error] ?? ERRORES.credenciales) : null;

  async function ingresar(f: FormData) {
    "use server";
    const email = String(f.get("email") ?? "").trim().toLowerCase();
    try {
      await signIn("clave", { email, clave: String(f.get("clave") ?? ""), redirect: false });
    } catch (e) {
      if (e instanceof AuthError) {
        const motivo = (e as AuthError & { code?: string }).code === "bloqueado" ? "bloqueado" : "credenciales";
        redirect(`/ingresar?error=1&code=${motivo}&callbackUrl=${encodeURIComponent(destino)}`);
      }
      throw e;
    }
    // Con contraseña temporal va directo a cambiarla (la URL debe ser la del formulario).
    const u = await prisma.usuario.findUnique({ where: { email }, select: { debeCambiarClave: true } });
    redirect(u?.debeCambiarClave ? "/cambiar-clave" : destino);
  }

  const campo =
    "block w-full rounded-lg border border-borde-fuerte bg-superficie px-3 py-2.5 text-sm text-tinta focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20";
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-lienzo p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-borde bg-superficie shadow-suave">
        <div className="linea-marca h-1" />
        <div className="p-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo.png" alt="Geotech Ingeniería" className="mx-auto h-24 w-auto" />
          <h1 className="mt-6 mb-6 text-center font-display text-xl font-semibold text-tinta">Inventario de equipos</h1>
          {mensaje && (
            <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-inset ring-red-200">
              {mensaje}
            </p>
          )}
          <form action={ingresar} className="space-y-4">
            <label className="block text-sm font-medium text-tinta-suave">
              <span className="mb-1 block">Correo</span>
              <input name="email" type="email" required autoComplete="username" className={campo} />
            </label>
            <label className="block text-sm font-medium text-tinta-suave">
              <span className="mb-1 block">Contraseña</span>
              <input name="clave" type="password" required autoComplete="current-password" className={campo} />
            </label>
            <button className="w-full rounded-lg bg-marca px-4 py-2.5 text-sm font-medium text-white hover:bg-marca-hover">Ingresar</button>
          </form>
          <p className="mt-6 text-center text-xs text-tenue">¿Olvidó su contraseña? Pídale al administrador que la restablezca.</p>
        </div>
      </div>
      <p className="mt-6 text-xs text-tenue">Geotech Ingeniería S.A.S.</p>
    </main>
  );
}
