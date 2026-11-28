"use client";
import { useActionState, useState } from "react";
import { confirmar, type Resultado } from "./acciones";

export type LineaVista = {
  lineaId: string;
  nombre: string;
  unidad: string;
  cantidad: number;
  serializado: boolean;
  pideSerial: boolean;
  actuales: { id: string; codigoInterno: string; serial: string | null }[];
  retirosMinimos: number;
};

const campo = "mt-1 block w-full rounded-md border border-stone-300 px-3 py-2 text-base";

export function Formulario({ token, lineas }: { token: string; lineas: LineaVista[] }) {
  const [resultado, accion, enviando] = useActionState<Resultado, FormData>(confirmar.bind(null, token), null);
  const [retiros, setRetiros] = useState<Record<string, string[]>>({});

  if (resultado?.ok) {
    return (
      <div className="mt-4 rounded-md bg-emerald-50 p-4 text-emerald-900">
        <p className="font-semibold">¡Listo! Recibido registrado (movimiento #{resultado.consecutivo}).</p>
        <p className="mt-1 text-sm">Entregue las herramientas retiradas para que lleguen a bodega como chatarra.</p>
      </div>
    );
  }

  const alternar = (lineaId: string, id: string, max: number) =>
    setRetiros((r) => {
      const actual = r[lineaId] ?? [];
      const nuevo = actual.includes(id) ? actual.filter((x) => x !== id) : actual.length < max ? [...actual, id] : actual;
      return { ...r, [lineaId]: nuevo };
    });

  return (
    <form action={accion} className="mt-4 space-y-5">
      <label className="block text-sm font-medium">
        Su nombre
        <input name="nombre" required className={campo} autoComplete="name" />
      </label>

      {lineas.map((l) => (
        <fieldset key={l.lineaId} className="min-w-0 rounded-md border border-stone-200 p-3">
          <legend className="px-1 font-semibold">
            {l.nombre} — {l.cantidad} {l.unidad}
          </legend>

          {l.pideSerial &&
            Array.from({ length: l.cantidad }, (_, i) => (
              <label key={i} className="mt-2 block text-sm">
                Serial de fábrica {l.cantidad > 1 ? `unidad ${i + 1}` : ""}
                <input name={`serial:${l.lineaId}:${i}`} required className={`${campo} font-mono uppercase`} />
              </label>
            ))}

          {l.actuales.length > 0 && (
            <div className="mt-3">
              <p className="text-sm font-medium">
                {l.retirosMinimos > 0 ? (
                  <span className="text-red-700">
                    El taladro ya tiene {l.actuales.length}. Debe entregar {l.retirosMinimos} para dar de baja:
                  </span>
                ) : (
                  "¿Entrega alguna para dar de baja? (opcional)"
                )}
              </p>
              {l.actuales.map((a) => {
                const marcado = (retiros[l.lineaId] ?? []).includes(a.id);
                return (
                  <div key={a.id} className="mt-2 rounded border border-stone-200 p-2">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        name={`retiro:${l.lineaId}`}
                        value={a.id}
                        checked={marcado}
                        onChange={() => alternar(l.lineaId, a.id, l.cantidad)}
                        className="h-5 w-5"
                      />
                      {a.codigoInterno} {a.serial && `· S/N ${a.serial}`}
                    </label>
                    {marcado && (
                      <label className="mt-2 block text-sm">
                        Foto de la herramienta que entrega
                        <input type="file" name={`fotoEntregada:${a.id}`} accept="image/*" capture="environment" required className="mt-1 block text-sm" />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </fieldset>
      ))}

      <label className="block text-sm font-medium">
        Foto(s) de lo recibido
        <input type="file" name="fotoRecibido" accept="image/*" capture="environment" multiple required className="mt-1 block text-sm" />
      </label>

      {resultado && !resultado.ok && <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{resultado.error}</p>}

      <button
        type="submit"
        disabled={enviando}
        className="w-full rounded-md bg-amber-700 px-4 py-3 font-semibold text-white disabled:opacity-60"
      >
        {enviando ? "Enviando…" : "Confirmar recibido"}
      </button>
    </form>
  );
}
