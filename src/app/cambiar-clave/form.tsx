"use client";
import { useActionState, useEffect } from "react";
import { cambiarClaveAccion } from "./acciones";

const campo =
  "block w-full rounded-lg border border-borde-fuerte bg-superficie px-3 py-2.5 text-sm text-tinta focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20";

export function FormCambiarClave({ obligatorio }: { obligatorio: boolean }) {
  const [r, accion, enviando] = useActionState(cambiarClaveAccion, null);
  useEffect(() => {
    if (r === "ok") window.location.assign("/");
  }, [r]);
  return (
    <form action={accion} className="space-y-4">
      <label className="block text-sm font-medium text-tinta-suave">
        <span className="mb-1 block">{obligatorio ? "Contraseña temporal" : "Contraseña actual"}</span>
        <input name="actual" type="password" required autoComplete="current-password" className={campo} />
      </label>
      <label className="block text-sm font-medium text-tinta-suave">
        <span className="mb-1 block">Nueva contraseña</span>
        <input name="nueva" type="password" required minLength={10} autoComplete="new-password" className={campo} />
        <span className="mt-1 block text-xs font-normal text-tenue">Mínimo 10 caracteres, con letras y números.</span>
      </label>
      <label className="block text-sm font-medium text-tinta-suave">
        <span className="mb-1 block">Confirmar nueva contraseña</span>
        <input name="confirmacion" type="password" required minLength={10} autoComplete="new-password" className={campo} />
      </label>
      {r && r !== "ok" && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-inset ring-red-200">
          {r}
        </p>
      )}
      <button disabled={enviando || r === "ok"} className="w-full rounded-lg bg-marca px-4 py-2.5 text-sm font-medium text-white hover:bg-marca-hover disabled:opacity-50">
        {enviando ? "Guardando…" : "Guardar contraseña"}
      </button>
    </form>
  );
}
