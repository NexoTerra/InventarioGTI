"use client";
import { useActionState, useState } from "react";
import type { DatosFormulario } from "@/lib/inventario/consultas";
import { registrarEntradaAccion, type Respuesta } from "./acciones";
import { Aviso, Boton, Campo, clasesCampo } from "./ui-form";

type Linea = { key: number; articuloId: string; cantidad: number; seriales: string };
let sec = 0;

export function FormEntrada({ datos }: { datos: DatosFormulario }) {
  const [respuesta, accion, enviando] = useActionState<Respuesta, FormData>(registrarEntradaAccion, null);
  const bodegas = datos.ubicaciones.filter((u) => u.tipo === "BODEGA");
  const [bodegaId, setBodegaId] = useState(bodegas[0]?.id ?? "");
  const [proveedorId, setProveedorId] = useState("");
  const [proveedorNuevo, setProveedorNuevo] = useState("");
  const [numeroFactura, setNumeroFactura] = useState("");
  const [inventarioInicial, setInventarioInicial] = useState(false);
  const [lineas, setLineas] = useState<Linea[]>([]);
  // Los equipos mayores (taladros, trípodes, motobombas) se crean desde su hoja de vida.
  const articulos = datos.articulos.filter((a) => a.tipoControl !== "ACTIVO_MAYOR");

  if (respuesta?.ok) {
    return (
      <Aviso tono="ok">
        <p>{respuesta.mensaje}</p>
        {respuesta.remision && (
          <a href={respuesta.remision} className="mt-2 inline-block font-medium text-marca underline">
            Ver e imprimir la remisión con QR
          </a>
        )}
        <button className="mt-3 underline" onClick={() => location.reload()}>
          Registrar otra
        </button>
      </Aviso>
    );
  }

  const art = (id: string) => articulos.find((a) => a.id === id)!;
  const seriales = (t: string) => t.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  const payload = JSON.stringify({
    bodegaId,
    proveedorId,
    proveedorNuevo,
    numeroFactura,
    inventarioInicial,
    lineas: lineas.map((l) => ({ articuloId: l.articuloId, cantidad: Number(l.cantidad), seriales: seriales(l.seriales) })),
  });

  return (
    <form action={accion} className="space-y-4">
      <input type="hidden" name="datos" value={payload} />
      <div className="grid gap-4 md:grid-cols-2">
        <Campo etiqueta="Bodega">
          <select className={clasesCampo} value={bodegaId} onChange={(e) => setBodegaId(e.target.value)} required>
            {bodegas.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" checked={inventarioInicial} onChange={(e) => setInventarioInicial(e.target.checked)} />
          Es carga de inventario inicial (no es compra)
        </label>
        {!inventarioInicial && (
          <>
            <Campo etiqueta="Proveedor">
              <select className={clasesCampo} value={proveedorId} onChange={(e) => setProveedorId(e.target.value)}>
                <option value="">— Proveedor nuevo o sin proveedor —</option>
                {datos.proveedores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
              {!proveedorId && (
                <input className={`${clasesCampo} mt-2`} placeholder="Nombre del proveedor nuevo" value={proveedorNuevo} onChange={(e) => setProveedorNuevo(e.target.value)} />
              )}
            </Campo>
            <Campo etiqueta="N.º de factura">
              <input className={clasesCampo} value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} />
            </Campo>
            <Campo etiqueta="Factura (PDF o foto, opcional)">
              <input type="file" name="factura" accept="application/pdf,image/*" className="text-sm" />
            </Campo>
          </>
        )}
      </div>

      <Campo etiqueta="Agregar artículo">
        <select
          className={clasesCampo}
          value=""
          onChange={(e) => e.target.value && setLineas((ls) => [...ls, { key: ++sec, articuloId: e.target.value, cantidad: 1, seriales: "" }])}
        >
          <option value="">+ Agregar…</option>
          {[...Map.groupBy(articulos, (a) => a.categoria)].map(([cat, as]) => (
            <optgroup key={cat} label={cat}>
              {as.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre} ({a.codigo})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Campo>

      {lineas.length > 0 && (
        <ul className="divide-y divide-borde rounded-md border border-borde">
          {lineas.map((l) => {
            const a = art(l.articuloId);
            const pideSeriales = a.serializado && a.tipoCorte !== "ESCARIADOR";
            const set = (c: Partial<Linea>) => setLineas((ls) => ls.map((x) => (x.key === l.key ? { ...x, ...c } : x)));
            return (
              <li key={l.key} className="p-3 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex-1 font-medium">{a.nombre}</span>
                  {!pideSeriales && (
                    <>
                      <input type="number" min={a.serializado ? 1 : 0.001} step={a.serializado ? 1 : "any"} className={`${clasesCampo} w-28`} value={l.cantidad} onChange={(e) => set({ cantidad: Number(e.target.value) })} required />
                      <span className="text-tenue">{a.unidad}</span>
                    </>
                  )}
                  <button type="button" className="text-red-700" onClick={() => setLineas((ls) => ls.filter((x) => x.key !== l.key))}>
                    Quitar
                  </button>
                </div>
                {pideSeriales && (
                  <div className="mt-2">
                    <textarea
                      className={`${clasesCampo} font-mono uppercase`}
                      rows={3}
                      placeholder="Un serial de fábrica por línea"
                      value={l.seriales}
                      onChange={(e) => set({ seriales: e.target.value })}
                      required
                    />
                    <p className="mt-1 text-xs text-tenue">{seriales(l.seriales).length} unidad(es)</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {respuesta && !respuesta.ok && <Aviso tono="error">{respuesta.error}</Aviso>}
      <Boton deshabilitado={enviando || lineas.length === 0}>{enviando ? "Guardando…" : "Registrar entrada"}</Boton>
    </form>
  );
}
