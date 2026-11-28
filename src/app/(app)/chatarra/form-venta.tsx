"use client";
import { useActionState } from "react";
import { venderChatarraAccion, type Respuesta } from "../registrar/acciones";
import { Aviso, Boton, Campo, clasesCampo } from "../registrar/ui-form";

export function FormVenta({ items, saldos }: { items: { id: string; texto: string }[]; saldos: { articuloId: string; texto: string; unidad: string; cantidad: number }[] }) {
  const [r, accion, enviando] = useActionState<Respuesta, FormData>(venderChatarraAccion, null);
  if (r?.ok) return <Aviso tono="ok">{r.mensaje}</Aviso>;
  return (
    <form action={accion} className="space-y-3 text-sm">
      {items.map((i) => (
        <label key={i.id} className="flex items-center gap-2">
          <input type="checkbox" name="itemId" value={i.id} /> {i.texto}
        </label>
      ))}
      {saldos.map((s) => (
        <div key={s.articuloId} className="flex items-center gap-2">
          <input type="hidden" name="articuloId" value={s.articuloId} />
          <span className="flex-1">
            {s.texto} (hay {s.cantidad} {s.unidad})
          </span>
          <input type="number" name={`cantidad:${s.articuloId}`} min={0} max={s.cantidad} step="any" defaultValue={0} className={`${clasesCampo} w-24`} />
        </div>
      ))}
      <Campo etiqueta="Comprador">
        <input name="comprador" required className={clasesCampo} />
      </Campo>
      {r && !r.ok && <Aviso tono="error">{r.error}</Aviso>}
      <Boton deshabilitado={enviando}>Registrar venta</Boton>
    </form>
  );
}
