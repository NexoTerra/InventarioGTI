"use client";
import { useActionState, useState } from "react";
import type { Respuesta } from "../../registrar/acciones";
import { Aviso, Boton, Campo, clasesCampo } from "../../registrar/ui-form";
import { crearEquipo } from "../acciones";

export function FormNuevoEquipo({ articulos, bodegas }: { articulos: { id: string; nombre: string; esTaladro: boolean }[]; bodegas: { id: string; nombre: string }[] }) {
  const [r, a, p] = useActionState<Respuesta, FormData>(crearEquipo, null);
  const [articuloId, setArticuloId] = useState(articulos[0]?.id ?? "");
  const esTaladro = articulos.find((x) => x.id === articuloId)?.esTaladro;
  return (
    <form action={a} className="grid gap-4 md:grid-cols-2">
      <Campo etiqueta="Tipo de equipo">
        <select name="articuloId" className={clasesCampo} value={articuloId} onChange={(e) => setArticuloId(e.target.value)}>
          {articulos.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Bodega donde está">
        <select name="bodegaId" className={clasesCampo}>
          {bodegas.map((b) => (
            <option key={b.id} value={b.id}>
              {b.nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Código interno (vacío = automático)">
        <input name="codigo" className={`${clasesCampo} uppercase`} placeholder="TAL-05" />
      </Campo>
      <Campo etiqueta="Código de la hoja de vida">
        <input name="codigoHojaVida" className={`${clasesCampo} uppercase`} placeholder="GTI-EXP-EQU-007" />
      </Campo>
      <Campo etiqueta="Nombre con el que se conoce">
        <input name="nombre" className={clasesCampo} placeholder="Ej. JOY RAMROD" />
      </Campo>
      {esTaladro && (
        <fieldset className="md:col-span-2">
          <legend className="mb-1 text-sm font-medium text-tinta-suave">Líneas que perfora</legend>
          {["AW", "NQ", "HQ"].map((l) => (
            <label key={l} className="mr-4 inline-flex items-center gap-1 text-sm">
              <input type="checkbox" name="linea" value={l} defaultChecked={l !== "HQ"} /> {l}
            </label>
          ))}
        </fieldset>
      )}
      {r && !r.ok && (
        <div className="md:col-span-2">
          <Aviso tono="error">{r.error}</Aviso>
        </div>
      )}
      <div>
        <Boton deshabilitado={p}>Crear y completar ficha</Boton>
      </div>
    </form>
  );
}
