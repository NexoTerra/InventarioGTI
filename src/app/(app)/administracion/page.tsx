import { prisma } from "@/lib/db";
import { exigirGestion } from "@/lib/sesion";
import { Etiqueta, Tarjeta, Titulo } from "@/components/ui";
import { alternarUsuario } from "./acciones";
import { BotonCerrarProyecto, FormBodega, FormProyecto, FormUsuario } from "./formularios";

const ROL: Record<string, string> = { SUPERVISOR: "Supervisor / almacenista", ADMIN: "Admin. plataforma", DIRECTOR: "Director", CONSULTA: "Consulta" };

export default async function Administracion() {
  const yo = await exigirGestion();
  const [usuarios, proyectos, bodegas] = await Promise.all([
    prisma.usuario.findMany({ orderBy: [{ activo: "desc" }, { nombre: "asc" }] }),
    prisma.proyecto.findMany({ where: { activo: true }, orderBy: { codigo: "desc" } }),
    prisma.ubicacion.findMany({ where: { tipo: { in: ["BODEGA", "TALLER"] }, activa: true }, orderBy: { nombre: "asc" } }),
  ]);
  return (
    <>
      <Titulo>Administración</Titulo>
      <Tarjeta titulo="Usuarios" className="mb-4">
        <p className="mb-3 text-sm text-stone-500">Solo entran los correos registrados aquí, con su cuenta Microsoft.</p>
        <ul className="mb-4 divide-y divide-stone-100 text-sm">
          {usuarios.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className={`flex-1 ${u.activo ? "" : "text-stone-400 line-through"}`}>
                {u.nombre} · {u.email}
              </span>
              <Etiqueta tono={u.rol === "SUPERVISOR" ? "ambar" : u.rol === "ADMIN" ? "azul" : "gris"}>{ROL[u.rol]}</Etiqueta>
              {u.id !== yo.id && (
                <form action={alternarUsuario.bind(null, u.id)}>
                  <button className="text-xs underline">{u.activo ? "Desactivar" : "Activar"}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        <FormUsuario />
      </Tarjeta>
      <Tarjeta titulo={`Proyectos activos (${proyectos.length})`} className="mb-4">
        <ul className="mb-4 divide-y divide-stone-100 text-sm">
          {proyectos.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <span className="flex-1">
                <strong>{p.codigo}</strong> · {p.nombre} {p.municipio && `· ${p.municipio}`} {p.cliente && `· ${p.cliente}`}
              </span>
              <BotonCerrarProyecto id={p.id} />
            </li>
          ))}
        </ul>
        <FormProyecto />
      </Tarjeta>
      <Tarjeta titulo="Bodegas y talleres">
        <ul className="mb-4 text-sm">
          {bodegas.map((b) => (
            <li key={b.id}>
              {b.nombre} <Etiqueta>{b.tipo === "TALLER" ? "Taller" : "Bodega"}</Etiqueta>
            </li>
          ))}
        </ul>
        <FormBodega />
      </Tarjeta>
    </>
  );
}
