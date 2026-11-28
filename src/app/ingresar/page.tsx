import { redirect } from "next/navigation";
import { auth, loginDesarrollo, signIn } from "@/auth";

export const dynamic = "force-dynamic";

const ERRORES: Record<string, string> = {
  NoAutorizado: "Su correo no está autorizado. Pida al supervisor que lo registre como usuario.",
  AccessDenied: "Su correo no está autorizado. Pida al supervisor que lo registre como usuario.",
  Configuration: "El inicio de sesión con Microsoft aún no está configurado en el servidor.",
};

export default async function Ingresar({ searchParams }: { searchParams: Promise<{ error?: string; callbackUrl?: string }> }) {
  const { error, callbackUrl } = await searchParams;
  const destino = rutaInterna(callbackUrl);
  if ((await auth())?.user?.usuarioId) redirect(destino);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-lienzo p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-borde bg-superficie shadow-suave">
        <div className="linea-marca h-1" />
        <div className="p-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo.png" alt="Geotech Ingeniería" className="mx-auto h-24 w-auto" />
          <h1 className="mt-6 text-center font-display text-xl font-semibold text-tinta">Inventario de equipos</h1>
          <p className="mt-1 mb-6 text-center text-sm text-tenue">Ingrese con su cuenta de Microsoft 365 de la empresa.</p>
          {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-inset ring-red-200">{ERRORES[error] ?? "No fue posible iniciar sesión."}</p>}
          <form
            action={async () => {
              "use server";
              await signIn("microsoft-entra-id", { redirectTo: destino });
            }}
          >
            <button className="flex w-full items-center justify-center gap-3 rounded-lg bg-tinta px-4 py-3 text-sm font-medium text-white hover:bg-tinta/90">
              <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
                <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
              </svg>
              Entrar con Microsoft
            </button>
          </form>
          {loginDesarrollo && (
            <form
              className="mt-6 border-t border-dashed border-borde pt-4"
              action={async (f: FormData) => {
                "use server";
                await signIn("desarrollo", { email: String(f.get("email")), redirectTo: destino });
              }}
            >
              <label className="mb-1 block text-xs text-amber-800" htmlFor="email-dev">
                Solo desarrollo: entrar con un correo registrado
              </label>
              <input id="email-dev" name="email" type="email" required className="mb-2 w-full rounded-lg border border-borde px-3 py-2 text-sm" />
              <button className="w-full rounded-lg border border-borde px-4 py-2 text-sm text-tinta-suave hover:bg-lienzo">Entrar (desarrollo)</button>
            </form>
          )}
        </div>
      </div>
      <p className="mt-6 text-xs text-tenue">Geotech Ingeniería S.A.S.</p>
    </main>
  );
}

/** Solo redirige dentro de la aplicación (evita redirecciones abiertas). */
function rutaInterna(url?: string) {
  if (!url) return "/";
  try {
    const u = new URL(url, "http://interno");
    return u.origin === "http://interno" || url.startsWith(process.env.APP_URL ?? "\u0000") ? `${u.pathname}${u.search}` : "/";
  } catch {
    return "/";
  }
}
