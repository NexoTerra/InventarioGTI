"use server";
import { revalidatePath } from "next/cache";
import type { Rol } from "@prisma/client";
import { prisma } from "@/lib/db";
import { exigirGestion } from "@/lib/sesion";
import { cerrarProyecto, crearProyecto } from "@/lib/inventario/catalogo";
import { ErrorNegocio } from "@/lib/inventario/errores";
import { asignarClaveTemporal } from "@/lib/claves";
import type { Respuesta } from "../registrar/acciones";

async function manejar(fn: () => Promise<string>): Promise<Respuesta> {
  try {
    const mensaje = await fn();
    revalidatePath("/administracion");
    return { ok: true, mensaje };
  } catch (e) {
    if (e instanceof ErrorNegocio) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Error inesperado" };
  }
}

export async function crearUsuarioAccion(_: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(async () => {
    await exigirGestion();
    const email = String(f.get("email") ?? "").trim().toLowerCase();
    const nombre = String(f.get("nombre") ?? "").trim();
    const rol = String(f.get("rol")) as Rol;
    if (!email.includes("@") || !nombre) throw new ErrorNegocio("DATOS_INVALIDOS", "Nombre y correo son obligatorios");
    if (!["SUPERVISOR", "ADMIN", "DIRECTOR", "CONSULTA"].includes(rol)) throw new ErrorNegocio("DATOS_INVALIDOS", "Rol inválido");
    if (await prisma.usuario.findUnique({ where: { email } })) throw new ErrorNegocio("DATOS_INVALIDOS", "Ese correo ya está registrado");
    const u = await prisma.usuario.create({ data: { email, nombre, rol } });
    const clave = await asignarClaveTemporal(u.id);
    return `Usuario ${email} creado. Contraseña temporal: ${clave} — entréguesela; al ingresar deberá cambiarla. No se volverá a mostrar.`;
  });
}

export async function alternarUsuario(id: string) {
  const yo = await exigirGestion();
  if (yo.id === id) return;
  const u = await prisma.usuario.findUniqueOrThrow({ where: { id } });
  await prisma.usuario.update({ where: { id }, data: { activo: !u.activo } });
  revalidatePath("/administracion");
}

export async function crearProyectoAccion(_: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(async () => {
    await exigirGestion();
    const p = await crearProyecto({
      codigo: String(f.get("codigo") ?? ""),
      nombre: String(f.get("nombre") ?? ""),
      cliente: String(f.get("cliente") ?? ""),
      municipio: String(f.get("municipio") ?? ""),
    });
    return `Proyecto ${p.codigo} creado.`;
  });
}

export async function cerrarProyectoAccion(id: string, _: Respuesta): Promise<Respuesta> {
  return manejar(async () => {
    await exigirGestion();
    await cerrarProyecto(id);
    return "Proyecto cerrado.";
  });
}

export async function crearBodegaAccion(_: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(async () => {
    await exigirGestion();
    const nombre = String(f.get("nombre") ?? "").trim();
    if (!nombre) throw new ErrorNegocio("DATOS_INVALIDOS", "Nombre obligatorio");
    const tipo = f.get("tipo") === "TALLER" ? "TALLER" : "BODEGA";
    await prisma.ubicacion.create({ data: { tipo, nombre } });
    return `${tipo === "TALLER" ? "Taller" : "Bodega"} ${nombre} creada.`;
  });
}

/** Restablece la contraseña de un usuario: genera una temporal y cierra sus sesiones. */
export async function restablecerClaveAccion(id: string, _: Respuesta): Promise<Respuesta> {
  return manejar(async () => {
    const yo = await exigirGestion();
    const u = await prisma.usuario.findUniqueOrThrow({ where: { id } });
    const clave = await asignarClaveTemporal(u.id);
    await prisma.auditoria.create({ data: { usuarioId: yo.id, accion: "RESTABLECER_CLAVE", entidad: "Usuario", entidadId: u.id } });
    return `Contraseña temporal de ${u.email}: ${clave} — entréguesela; deberá cambiarla al ingresar.`;
  });
}
