"use client";
import { useActionState, useState } from "react";
import type { DatosFormulario } from "@/lib/inventario/consultas";
import { registrarDespachoDirecto, type Respuesta } from "./acciones";
import { Aviso, Boton, Campo, clasesCampo } from "./ui-form";

type Linea = { key: number; articuloId: string; cantidad: number };
let sec = 0;

export function FormDirecto({ datos }: { datos: DatosFormulario }) {
  const [respuesta, accion, enviando] = useActionState<Respuesta, FormData>(registrarDespachoDirecto, null);
  const [proveedorId, setProveedorId] = useState("");
  const [proveedorNuevo, setProveedorNuevo] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [numeroFactura, setNumeroFactura] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [copiado, setCopiado] = useState(false);
  const destinos = datos.ubicaciones.filter((u) => u.tipo === "TALADRO" || u.tipo === "PROYECTO");
  const articulos = datos.articulos.filter((a) => a.tipoControl !== "ACTIVO_MAYOR");

  if (respuesta?.ok) {
    const texto = `Confirme lo recibido del proveedor en este link (fotos obligatorias): ${respuesta.url}`;
    return (
      <Aviso tono="ok">
        <p>{respuesta.mensaje}</p>
        <p className="mt-2 break-all rounded bg-white p-2 font-mono text-xs">{respuesta.url}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="button"
            className="rounded bg-emerald-700 px-3 py-1.5 text-white"
            onClick={async () => {
              await navigator.clipboard.writeText(respuesta.url!);
              setCopiado(true);
            }}
          >
            {copiado ? "¡Copiado!" : "Copiar link"}
          </button>
          <a className="rounded bg-emerald-700 px-3 py-1.5 text-white" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
            Enviar por WhatsApp
          </a>
          <button type="button" className="underline" onClick={() => location.reload()}>
            Registrar otro
          </button>
        </div>
      </Aviso>
    );
  }

  return (
    <form action={accion} className="space-y-4">
      <p className="text-sm text-stone-500">
        El proveedor despacha directo a campo. No se mueve inventario hasta que el perforador confirme por el link con seriales y fotos.
      </p>
      <input type="hidden" name="datos" value={JSON.stringify({ proveedorId, proveedorNuevo, destinoId, numeroFactura, lineas })} />
      <div className="grid gap-4 md:grid-cols-2">
        <Campo etiqueta="Proveedor">
          <select className={clasesCampo} value={proveedorId} onChange={(e) => setProveedorId(e.target.value)}>
            <option value="">— Proveedor nuevo —</option>
            {datos.proveedores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
          {!proveedorId && <input className={`${clasesCampo} mt-2`} placeholder="Nombre del proveedor" value={proveedorNuevo} onChange={(e) => setProveedorNuevo(e.target.value)} required />}
        </Campo>
        <Campo etiqueta="Destino en campo">
          <select className={clasesCampo} value={destinoId} onChange={(e) => setDestinoId(e.target.value)} required>
            <option value="">Seleccione…</option>
            {destinos.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="N.º de factura / remisión">
          <input className={clasesCampo} value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} />
        </Campo>
      </div>
      <Campo etiqueta="Agregar artículo">
        <select className={clasesCampo} value="" onChange={(e) => e.target.value && setLineas((ls) => [...ls, { key: ++sec, articuloId: e.target.value, cantidad: 1 }])}>
          <option value="">+ Agregar…</option>
          {articulos.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre} ({a.codigo})
            </option>
          ))}
        </select>
      </Campo>
      {lineas.length > 0 && (
        <ul className="divide-y divide-stone-100 rounded-md border border-stone-200">
          {lineas.map((l) => {
            const a = articulos.find((x) => x.id === l.articuloId)!;
            return (
              <li key={l.key} className="flex items-center gap-3 p-3 text-sm">
                <span className="flex-1">{a.nombre}</span>
                <input
                  type="number"
                  min={a.serializado ? 1 : 0.001}
                  step={a.serializado ? 1 : "any"}
                  className={`${clasesCampo} w-28`}
                  value={l.cantidad}
                  onChange={(e) => setLineas((ls) => ls.map((x) => (x.key === l.key ? { ...x, cantidad: Number(e.target.value) } : x)))}
                  required
                />
                <span className="text-stone-500">{a.unidad}</span>
                <button type="button" className="text-red-700" onClick={() => setLineas((ls) => ls.filter((x) => x.key !== l.key))}>
                  Quitar
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {respuesta && !respuesta.ok && <Aviso tono="error">{respuesta.error}</Aviso>}
      <Boton deshabilitado={enviando || lineas.length === 0}>{enviando ? "Generando…" : "Crear despacho y generar link"}</Boton>
    </form>
  );
}
