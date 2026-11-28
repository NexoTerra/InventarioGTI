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
    <main className="flex min-h-screen items-center justify-center bg-stone-900 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-lg">
        <h1 className="text-xl font-bold">InventarioGTI</h1>
        <p className="mb-6 text-sm text-stone-500">Geotech Ingeniería</p>
        {error && <p className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{ERRORES[error] ?? "No fue posible iniciar sesión."}</p>}
        <form
          action={async () => {
            "use server";
            await signIn("microsoft-entra-id", { redirectTo: destino });
          }}
        >
          <button className="flex w-full items-center justify-center gap-3 rounded-md border border-stone-300 px-4 py-3 font-medium hover:bg-stone-50">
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
            className="mt-6 border-t border-dashed border-stone-300 pt-4"
            action={async (f: FormData) => {
              "use server";
              await signIn("desarrollo", { email: String(f.get("email")), redirectTo: destino });
            }}
          >
            <p className="mb-2 text-xs text-amber-700">Solo desarrollo: entrar con un correo registrado</p>
            <input name="email" type="email" required className="mb-2 w-full rounded-md border border-stone-300 px-3 py-2" placeholder="correo@empresa.com" />
            <button className="w-full rounded-md bg-stone-800 px-4 py-2 text-sm text-white">Entrar (desarrollo)</button>
          </form>
        )}
      </div>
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
