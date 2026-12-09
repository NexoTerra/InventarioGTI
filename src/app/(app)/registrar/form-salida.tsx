"use client";
import { useActionState, useMemo, useState } from "react";
import type { DatosFormulario } from "@/lib/inventario/consultas";
import { registrarSalida, type Respuesta } from "./acciones";
import { Aviso, Boton, Campo, clasesCampo } from "./ui-form";

const MAX = 2;

export type TipoSalida = "DESPACHO" | "TRASLADO" | "DEVOLUCION" | "BAJA" | "CONSUMO";

const REGLAS: Record<TipoSalida, { titulo: string; origen: string[]; destino: string[] | null; soloCantidad?: boolean; ayuda: string }> = {
  DESPACHO: { titulo: "Despacho", origen: ["BODEGA"], destino: ["PROYECTO", "TALADRO"], ayuda: "De bodega a un proyecto o taladro. Se avisa al director por correo." },
  TRASLADO: { titulo: "Traslado", origen: ["BODEGA", "PROYECTO", "TALADRO", "TALLER", "TRANSITO"], destino: ["BODEGA", "PROYECTO", "TALADRO", "TALLER", "TRANSITO"], ayuda: "Entre proyectos, taladros, bodegas o taller." },
  DEVOLUCION: { titulo: "Devolución", origen: ["PROYECTO", "TALADRO", "TALLER", "TRANSITO"], destino: ["BODEGA"], ayuda: "De campo a bodega." },
  BAJA: { titulo: "Baja", origen: ["BODEGA", "PROYECTO", "TALADRO", "TALLER"], destino: null, ayuda: "Queda como chatarra pendiente de venta." },
  CONSUMO: { titulo: "Consumo", origen: ["BODEGA", "PROYECTO", "TALADRO"], destino: null, soloCantidad: true, ayuda: "Insumos gastados (bentonita, polímeros, aditivos...)." },
};

type Linea =
  | { key: number; tipo: "item"; itemId: string; itemRetiradoId?: string }
  | { key: number; tipo: "cantidad"; articuloId: string; cantidad: number };

let sec = 0;

export function FormSalida({ datos, tipo }: { datos: DatosFormulario; tipo: TipoSalida }) {
  const regla = REGLAS[tipo];
  const [respuesta, accion, enviando] = useActionState<Respuesta, FormData>(registrarSalida, null);
  const origenes = datos.ubicaciones.filter((u) => regla.origen.includes(u.tipo));
  const [origenId, setOrigenId] = useState(origenes.length === 1 ? origenes[0].id : "");
  const [destinoId, setDestinoId] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [agregar, setAgregar] = useState("");

  const destinos = regla.destino ? datos.ubicaciones.filter((u) => regla.destino!.includes(u.tipo) && u.id !== origenId) : [];
  const destino = datos.ubicaciones.find((u) => u.id === destinoId);
  const itemsOrigen = datos.items.filter((i) => i.ubicacionId === origenId);
  const saldosOrigen = datos.saldos.filter((s) => s.ubicacionId === origenId);
  const usados = new Set(lineas.map((l) => (l.tipo === "item" ? l.itemId : l.articuloId)));

  const cambiarOrigen = (id: string) => {
    setOrigenId(id);
    setLineas([]);
  };

  /** Ocupación del taladro destino por tipo/línea, aplicando las líneas en orden (regla de oro). */
  const analisis = useMemo(() => {
    const r = new Map<number, { necesitaRetiro: boolean; candidatos: DatosFormulario["items"]; lineaNoHabilitada: boolean }>();
    if (destino?.tipo !== "TALADRO") return r;
    const ocupacion = new Map<string, number>();
    const retirados = new Set(lineas.flatMap((l) => (l.tipo === "item" && l.itemRetiradoId ? [l.itemRetiradoId] : [])));
    for (const l of lineas) {
      if (l.tipo !== "item") continue;
      const it = datos.items.find((i) => i.id === l.itemId);
      if (!it?.tipoCorte) continue;
      const k = `${it.tipoCorte}-${it.linea}`;
      const actuales = datos.items.filter((i) => i.ubicacionId === destinoId && i.tipoCorte === it.tipoCorte && i.linea === it.linea);
      const ocup = ocupacion.get(k) ?? actuales.length;
      const necesitaRetiro = ocup >= MAX;
      r.set(l.key, {
        necesitaRetiro,
        candidatos: actuales.filter((a) => a.id === l.itemRetiradoId || !retirados.has(a.id)),
        lineaNoHabilitada: !!it.linea && !destino.lineasTaladro.includes(it.linea),
      });
      ocupacion.set(k, l.itemRetiradoId ? ocup : ocup + 1);
    }
    return r;
  }, [lineas, destino, destinoId, datos.items]);

  const agregarLinea = (valor: string) => {
    setAgregar("");
    if (!valor) return;
    const [clase, id] = valor.split(":");
    setLineas((ls) => [...ls, clase === "i" ? { key: ++sec, tipo: "item", itemId: id } : { key: ++sec, tipo: "cantidad", articuloId: id, cantidad: 1 }]);
  };
  const actualizar = (key: number, cambio: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.key === key ? ({ ...l, ...cambio } as Linea) : l)));
  const quitar = (key: number) => setLineas((ls) => ls.filter((l) => l.key !== key));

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
          Registrar otro
        </button>
      </Aviso>
    );
  }

  const payload = JSON.stringify({
    tipo,
    origenId,
    destinoId,
    observaciones,
    lineas: lineas.map((l) =>
      l.tipo === "item" ? { itemId: l.itemId, itemRetiradoId: l.itemRetiradoId || undefined } : { articuloId: l.articuloId, cantidad: Number(l.cantidad) },
    ),
  });
  const faltaRetiro = [...analisis.entries()].some(([k, a]) => a.necesitaRetiro && !lineas.find((l) => l.key === k && l.tipo === "item" && l.itemRetiradoId));

  return (
    <form action={accion} className="space-y-4">
      <p className="text-sm text-tenue">{regla.ayuda}</p>
      <input type="hidden" name="datos" value={payload} />
      <div className="grid gap-4 md:grid-cols-2">
        <Campo etiqueta={regla.destino ? "Desde" : "Ubicación"}>
          <select className={clasesCampo} value={origenId} onChange={(e) => cambiarOrigen(e.target.value)} required>
            <option value="">Seleccione…</option>
            {origenes.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        </Campo>
        {regla.destino && (
          <Campo etiqueta="Hacia">
            <select className={clasesCampo} value={destinoId} onChange={(e) => setDestinoId(e.target.value)} required>
              <option value="">Seleccione…</option>
              {destinos.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                  {u.tipo === "TALADRO" && ` (${u.lineasTaladro.join("+")})`}
                </option>
              ))}
            </select>
          </Campo>
        )}
      </div>

      {origenId && (
        <Campo etiqueta="Agregar">
          <select className={clasesCampo} value={agregar} onChange={(e) => agregarLinea(e.target.value)}>
            <option value="">+ Agregar ítem o material…</option>
            {saldosOrigen.length > 0 && (
              <optgroup label="Por cantidad">
                {saldosOrigen
                  .filter((s) => !usados.has(s.articuloId))
                  .map((s) => (
                    <option key={s.articuloId} value={`c:${s.articuloId}`}>
                      {s.nombre} — hay {s.cantidad} {s.unidad}
                    </option>
                  ))}
              </optgroup>
            )}
            {!regla.soloCantidad && itemsOrigen.length > 0 && (
              <optgroup label="Unidades (serializadas)">
                {itemsOrigen
                  .filter((i) => !usados.has(i.id))
                  .map((i) => (
                    <option key={i.id} value={`i:${i.id}`}>
                      {i.codigoInterno} · {i.nombre}
                      {i.serial ? ` · S/N ${i.serial}` : ""}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
        </Campo>
      )}

      {lineas.length > 0 && (
        <ul className="divide-y divide-borde rounded-md border border-borde">
          {lineas.map((l) => {
            if (l.tipo === "cantidad") {
              const s = saldosOrigen.find((x) => x.articuloId === l.articuloId)!;
              return (
                <li key={l.key} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                  <span className="flex-1">{s.nombre}</span>
                  <input
                    type="number"
                    min={0.001}
                    step="any"
                    max={s.cantidad}
                    value={l.cantidad}
                    onChange={(e) => actualizar(l.key, { cantidad: Number(e.target.value) })}
                    className={`${clasesCampo} w-28`}
                    required
                  />
                  <span className="text-tenue">
                    {s.unidad} (hay {s.cantidad})
                  </span>
                  <button type="button" onClick={() => quitar(l.key)} className="text-red-700">
                    Quitar
                  </button>
                </li>
              );
            }
            const it = datos.items.find((i) => i.id === l.itemId)!;
            const a = analisis.get(l.key);
            return (
              <li key={l.key} className="p-3 text-sm">
                <div className="flex items-center gap-3">
                  <span className="flex-1">
                    <strong>{it.codigoInterno}</strong> · {it.nombre}
                    {it.serial && ` · S/N ${it.serial}`}
                  </span>
                  <button type="button" onClick={() => quitar(l.key)} className="text-red-700">
                    Quitar
                  </button>
                </div>
                {a?.lineaNoHabilitada && <p className="mt-2 text-red-700">Este taladro no trabaja la línea {it.linea}.</p>}
                {a && (a.necesitaRetiro || l.itemRetiradoId) && (
                  <div className="mt-2 rounded bg-amber-50 p-2">
                    <p className="font-medium text-amber-900">
                      Regla de oro: el taladro ya tiene {MAX} {it.tipoCorte?.toLowerCase()}s {it.linea}. ¿Cuál entrega para dar de baja?
                    </p>
                    <select
                      className={`${clasesCampo} mt-1`}
                      value={l.itemRetiradoId ?? ""}
                      onChange={(e) => actualizar(l.key, { itemRetiradoId: e.target.value || undefined })}
                      required
                    >
                      <option value="">Seleccione la herramienta que sale…</option>
                      {a.candidatos.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.codigoInterno} {c.serial ? `· S/N ${c.serial}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Campo etiqueta={tipo === "BAJA" ? "Motivo de la baja" : "Observaciones"}>
        <textarea className={clasesCampo} rows={2} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} required={tipo === "BAJA"} />
      </Campo>

      {respuesta && !respuesta.ok && <Aviso tono="error">{respuesta.error}</Aviso>}
      <Boton deshabilitado={enviando || lineas.length === 0 || faltaRetiro}>{enviando ? "Guardando…" : `Registrar ${regla.titulo.toLowerCase()}`}</Boton>
    </form>
  );
}
