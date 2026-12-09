"use client";
import { useActionState } from "react";
import type { Respuesta } from "../registrar/acciones";
import { Aviso, Campo, clasesCampo } from "../registrar/ui-form";
import { cerrarProyectoAccion, crearBodegaAccion, crearProyectoAccion, crearUsuarioAccion, restablecerClaveAccion } from "./acciones";

function Mensaje({ r }: { r: Respuesta }) {
  if (!r) return null;
  return <Aviso tono={r.ok ? "ok" : "error"}>{r.ok ? r.mensaje : r.error}</Aviso>;
}
const boton = "rounded-lg bg-marca px-4 py-2 text-sm font-medium text-white hover:bg-marca-hover disabled:opacity-50";

export function FormUsuario() {
  const [r, a, p] = useActionState<Respuesta, FormData>(crearUsuarioAccion, null);
  return (
    <form action={a} className="grid gap-3 md:grid-cols-4 md:items-end">
      <Campo etiqueta="Nombre">
        <input name="nombre" required data-normal className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Correo">
        <input name="email" type="email" required className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Rol">
        <select name="rol" className={clasesCampo}>
          <option value="DIRECTOR">Director (consulta + correo de despachos)</option>
          <option value="CONSULTA">Consulta</option>
          <option value="SUPERVISOR">Supervisor / almacenista (opera todo)</option>
          <option value="ADMIN">Administrador de plataforma</option>
        </select>
      </Campo>
      <button className={boton} disabled={p}>
        Agregar usuario
      </button>
      <div className="md:col-span-4">
        <Mensaje r={r} />
      </div>
    </form>
  );
}

export function FormProyecto() {
  const [r, a, p] = useActionState<Respuesta, FormData>(crearProyectoAccion, null);
  return (
    <form action={a} className="grid gap-3 md:grid-cols-5 md:items-end">
      <Campo etiqueta="Código">
        <input name="codigo" required className={`${clasesCampo} uppercase`} placeholder="25-107" />
      </Campo>
      <Campo etiqueta="Nombre">
        <input name="nombre" required data-normal className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Cliente">
        <input name="cliente" className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Municipio">
        <input name="municipio" className={clasesCampo} />
      </Campo>
      <button className={boton} disabled={p}>
        Crear proyecto
      </button>
      <div className="md:col-span-5">
        <Mensaje r={r} />
      </div>
    </form>
  );
}

export function BotonCerrarProyecto({ id }: { id: string }) {
  const [r, a, p] = useActionState<Respuesta, FormData>(cerrarProyectoAccion.bind(null, id), null);
  return (
    <form action={a} className="inline">
      <button className="text-xs text-red-700 underline" disabled={p}>
        Cerrar
      </button>
      {r && !r.ok && <span className="ml-2 text-xs text-red-700">{r.error}</span>}
    </form>
  );
}

export function FormBodega() {
  const [r, a, p] = useActionState<Respuesta, FormData>(crearBodegaAccion, null);
  return (
    <form action={a} className="grid gap-3 md:grid-cols-3 md:items-end">
      <Campo etiqueta="Nombre">
        <input name="nombre" required data-normal className={clasesCampo} />
      </Campo>
      <Campo etiqueta="Tipo">
        <select name="tipo" className={clasesCampo}>
          <option value="BODEGA">Bodega</option>
          <option value="TALLER">Taller / mantenimiento externo</option>
        </select>
      </Campo>
      <button className={boton} disabled={p}>
        Crear
      </button>
      <div className="md:col-span-3">
        <Mensaje r={r} />
      </div>
    </form>
  );
}

export function BotonRestablecerClave({ id }: { id: string }) {
  const [r, a, p] = useActionState<Respuesta, FormData>(restablecerClaveAccion.bind(null, id), null);
  if (r?.ok) return <span className="basis-full rounded-lg bg-marca-suave px-3 py-2 text-sm text-tinta">{r.mensaje}</span>;
  return (
    <form action={a} className="inline">
      <button className="text-xs underline" disabled={p}>
        Restablecer contraseña
      </button>
      {r && !r.ok && <span className="ml-2 text-xs text-red-700">{r.error}</span>}
    </form>
  );
}
