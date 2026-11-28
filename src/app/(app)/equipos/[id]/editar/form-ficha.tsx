"use client";
import { useActionState } from "react";
import type { CampoFicha } from "@/lib/inventario/fichas";
import type { DatosTecnicos } from "@/lib/inventario/completitud";
import type { Respuesta } from "../../../registrar/acciones";
import { Aviso, Boton, Campo, clasesCampo } from "../../../registrar/ui-form";
import { guardarFicha } from "../../acciones";

const LINEAS = ["AW", "AQ", "BQ", "NQ", "HQ", "PQ"];

export function FormFicha(p: { itemId: string; nombre: string; codigoHojaVida: string; esTaladro: boolean; lineas: string[]; campos: CampoFicha[]; datos: DatosTecnicos }) {
  const [r, a, pend] = useActionState<Respuesta, FormData>(guardarFicha.bind(null, p.itemId), null);
  return (
    <form action={a} className="space-y-4">
      <Campo etiqueta="Nombre con el que se conoce el equipo">
        <input name="nombre" defaultValue={p.nombre} className={clasesCampo} placeholder="JOY RAMROD" />
      </Campo>
      <Campo etiqueta="Código de la hoja de vida">
        <input name="codigoHojaVida" defaultValue={p.codigoHojaVida} className={`${clasesCampo} uppercase`} placeholder="GTI-EXP-EQU-001" />
      </Campo>
      {p.esTaladro && (
        <fieldset>
          <input type="hidden" name="esTaladro" value="1" />
          <legend className="mb-1 text-sm font-medium text-stone-700">Líneas que perfora (aplica la regla de oro por línea)</legend>
          {LINEAS.map((l) => (
            <label key={l} className="mr-4 inline-flex items-center gap-1 text-sm">
              <input type="checkbox" name="linea" value={l} defaultChecked={p.lineas.includes(l)} /> {l}
              {l === "AW" && <span className="text-xs text-stone-500">(percusión)</span>}
            </label>
          ))}
        </fieldset>
      )}
      {(["general", "tecnica"] as const).map((grupo) => (
        <fieldset key={grupo} className="rounded-md border border-stone-200 p-3">
          <legend className="px-1 text-sm font-semibold">{grupo === "general" ? "Datos generales" : "Características técnicas"}</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {p.campos
              .filter((c) => c.grupo === grupo)
              .map((c) => {
                const d = p.datos[c.clave];
                return (
                  <div key={c.clave} className="flex items-end gap-2">
                    <div className="flex-1">
                      <Campo etiqueta={`${c.etiqueta}${c.unidad ? ` (${c.unidad})` : ""}`}>
                        <input name={`valor:${c.clave}`} defaultValue={d?.valor != null ? String(d.valor) : ""} className={clasesCampo} />
                      </Campo>
                    </div>
                    <select name={`confianza:${c.clave}`} defaultValue={d?.valor != null && d.valor !== "" ? d.confianza : "CONOCIDO"} className={`${clasesCampo} w-32`}>
                      <option value="CONOCIDO">Conocido</option>
                      <option value="ESTIMADO">Estimado</option>
                    </select>
                  </div>
                );
              })}
          </div>
        </fieldset>
      ))}
      <p className="text-xs text-stone-500">Deje vacío lo que no se sabe: quedará como «Desconocido».</p>
      {r && !r.ok && <Aviso tono="error">{r.error}</Aviso>}
      <Boton deshabilitado={pend}>{pend ? "Guardando…" : "Guardar ficha"}</Boton>
    </form>
  );
}
