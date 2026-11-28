"use client";
import { useActionState } from "react";
import type { Respuesta } from "../registrar/acciones";
import { Aviso, Campo, clasesCampo } from "../registrar/ui-form";
import { nuevoDocumento, nuevoMantenimiento, nuevoPlan } from "./acciones";

const boton = "rounded-lg bg-marca px-4 py-2 text-sm font-medium text-white hover:bg-marca-hover disabled:opacity-50";
function Mensaje({ r }: { r: Respuesta }) {
  return r ? <Aviso tono={r.ok ? "ok" : "error"}>{r.ok ? r.mensaje : r.error}</Aviso> : null;
}
const hoy = () => new Date().toISOString().slice(0, 10);

export function FormMantenimiento({ itemId, planes }: { itemId: string; planes: { id: string; actividad: string }[] }) {
  const [r, a, p] = useActionState<Respuesta, FormData>(nuevoMantenimiento.bind(null, itemId), null);
  return (
    <form action={a} className="grid gap-3 md:grid-cols-4">
      <Campo etiqueta="Fecha">
        <input type="date" name="fecha" defaultValue={hoy()} max={hoy()} required className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Tipo">
        <select name="tipo" className={clasesCampo}>
          <option value="PREVENTIVO">Preventivo</option>
          <option value="CORRECTIVO">Correctivo</option>
        </select>
      </Campo>
      <Campo etiqueta="Lugar">
        <input name="lugar" className={clasesCampo} placeholder="Bodega GTI, taller…" />
      </Campo>
      <Campo etiqueta="Insumo">
        <input name="insumos" className={clasesCampo} placeholder="Aceites y filtros…" />
      </Campo>
      <div className="md:col-span-4">
        <Campo etiqueta="Descripción">
          <textarea name="descripcion" required rows={2} className={clasesCampo} />
        </Campo>
      </div>
      {planes.length > 0 && (
        <fieldset className="text-sm md:col-span-4">
          <legend className="mb-1 font-medium text-tinta-suave">¿Cumple algún mantenimiento programado?</legend>
          {planes.map((pl) => (
            <label key={pl.id} className="mr-4 inline-flex items-center gap-1">
              <input type="checkbox" name="plan" value={pl.id} /> {pl.actividad}
            </label>
          ))}
        </fieldset>
      )}
      <Campo etiqueta="Soporte (factura del taller, informe)">
        <input type="file" name="soporte" accept="application/pdf,image/*" className="text-sm" />
      </Campo>
      <Campo etiqueta="N.º factura soporte">
        <input name="numeroSoporte" className={clasesCampo} />
      </Campo>
      <div className="self-end md:col-span-2">
        <button className={boton} disabled={p}>
          {p ? "Guardando…" : "Registrar mantenimiento"}
        </button>
      </div>
      <div className="md:col-span-4">
        <Mensaje r={r} />
      </div>
    </form>
  );
}

export function FormPlan({ itemId }: { itemId: string }) {
  const [r, a, p] = useActionState<Respuesta, FormData>(nuevoPlan.bind(null, itemId), null);
  return (
    <form action={a} className="grid gap-3 md:grid-cols-4">
      <div className="md:col-span-2">
        <Campo etiqueta="Actividad">
          <input name="actividad" required className={clasesCampo} placeholder="Cambio de aceite hidráulico" />
        </Campo>
      </div>
      <Campo etiqueta="Cada (horas, referencia)">
        <input name="horas" type="number" min={1} className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Cada (meses) — genera alerta">
        <input name="meses" type="number" min={1} className={clasesCampo} />
      </Campo>
      <div className="md:col-span-3">
        <Campo etiqueta="Frecuencia en texto (opcional, ej. «Cada jornada laboral»)">
          <input name="frecuenciaTexto" className={clasesCampo} />
        </Campo>
      </div>
      <div className="self-end">
        <button className={boton} disabled={p}>
          Agregar
        </button>
      </div>
      <div className="md:col-span-4">
        <Mensaje r={r} />
      </div>
    </form>
  );
}

const TIPOS_DOC: [string, string][] = [
  ["FICHA_TECNICA", "Ficha técnica"],
  ["HOJA_DE_VIDA", "Hoja de vida"],
  ["PLAN_MANTENIMIENTO", "Plan de mantenimiento"],
  ["MANUAL", "Manual"],
  ["FACTURA", "Factura de compra"],
  ["MANIFIESTO_IMPORTACION", "Manifiesto de importación"],
  ["CERTIFICADO", "Certificado"],
  ["DOCUMENTO_LEGAL", "Documento legal (contrato, certificado de propiedad)"],
  ["PREOPERACIONAL", "Preoperacional"],
  ["POLIZA", "Póliza"],
  ["FOTO", "Foto (registro fotográfico)"],
  ["OTRO", "Otro"],
];

export function FormDocumento({ itemId }: { itemId: string }) {
  const [r, a, p] = useActionState<Respuesta, FormData>(nuevoDocumento.bind(null, itemId), null);
  return (
    <form action={a} className="grid gap-3 md:grid-cols-3">
      <Campo etiqueta="Tipo">
        <select name="tipo" className={clasesCampo}>
          {TIPOS_DOC.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Título">
        <input name="titulo" className={clasesCampo} placeholder="Se usa el nombre del archivo si se deja vacío" />
      </Campo>
      <Campo etiqueta="Número (factura, póliza…)">
        <input name="numero" className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Fecha de emisión">
        <input type="date" name="emision" className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Vence (pólizas, certificados)">
        <input type="date" name="vencimiento" className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Archivo (PDF, imagen, Word, Excel)">
        <input type="file" name="archivo" required className="text-sm" />
      </Campo>
      <div className="md:col-span-3">
        <button className={boton} disabled={p}>
          {p ? "Subiendo…" : "Cargar documento"}
        </button>
      </div>
      <div className="md:col-span-3">
        <Mensaje r={r} />
      </div>
    </form>
  );
}
