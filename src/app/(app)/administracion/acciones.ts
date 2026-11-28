"use server";
import { revalidatePath } from "next/cache";
import type { Rol } from "@prisma/client";
import { prisma } from "@/lib/db";
import { exigirSupervisor } from "@/lib/sesion";
import { cerrarProyecto, crearProyecto } from "@/lib/inventario/catalogo";
import { ErrorNegocio } from "@/lib/inventario/errores";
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
    await exigirSupervisor();
    const email = String(f.get("email") ?? "").trim().toLowerCase();
    const nombre = String(f.get("nombre") ?? "").trim();
    const rol = String(f.get("rol")) as Rol;
    if (!email.includes("@") || !nombre) throw new ErrorNegocio("DATOS_INVALIDOS", "Nombre y correo son obligatorios");
    if (!["SUPERVISOR", "DIRECTOR", "CONSULTA"].includes(rol)) throw new ErrorNegocio("DATOS_INVALIDOS", "Rol inválido");
    if (await prisma.usuario.findUnique({ where: { email } })) throw new ErrorNegocio("DATOS_INVALIDOS", "Ese correo ya está registrado");
    await prisma.usuario.create({ data: { email, nombre, rol } });
    return `Usuario ${email} creado. Ya puede entrar con su cuenta Microsoft.`;
  });
}

export async function alternarUsuario(id: string) {
  const yo = await exigirSupervisor();
  if (yo.id === id) return;
  const u = await prisma.usuario.findUniqueOrThrow({ where: { id } });
  await prisma.usuario.update({ where: { id }, data: { activo: !u.activo } });
  revalidatePath("/administracion");
}

export async function crearProyectoAccion(_: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(async () => {
    await exigirSupervisor();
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
    await exigirSupervisor();
    await cerrarProyecto(id);
    return "Proyecto cerrado.";
  });
}

export async function crearBodegaAccion(_: Respuesta, f: FormData): Promise<Respuesta> {
  return manejar(async () => {
    await exigirSupervisor();
    const nombre = String(f.get("nombre") ?? "").trim();
    if (!nombre) throw new ErrorNegocio("DATOS_INVALIDOS", "Nombre obligatorio");
    const tipo = f.get("tipo") === "TALLER" ? "TALLER" : "BODEGA";
    await prisma.ubicacion.create({ data: { tipo, nombre } });
    return `${tipo === "TALLER" ? "Taller" : "Bodega"} ${nombre} creada.`;
  });
}
