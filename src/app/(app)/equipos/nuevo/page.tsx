import Link from "next/link";
import { prisma } from "@/lib/db";
import { exigirSupervisor } from "@/lib/sesion";
import { esPerforadora } from "@/lib/inventario/fichas";
import { Tarjeta, Titulo } from "@/components/ui";
import { FormNuevoEquipo } from "./form-nuevo";

export default async function NuevoEquipo() {
  await exigirSupervisor();
  const [articulos, bodegas] = await Promise.all([
    prisma.articulo.findMany({ where: { tipoControl: "ACTIVO_MAYOR", activo: true }, orderBy: { nombre: "asc" } }),
    prisma.ubicacion.findMany({ where: { tipo: "BODEGA", activa: true }, orderBy: { nombre: "asc" } }),
  ]);
  return (
    <>
      <Link href="/equipos" className="text-sm text-stone-500 hover:underline">
        ← Equipos
      </Link>
      <Titulo sub="Registra un equipo existente (taladro, trípode, motobomba…). Después se completa su ficha.">Nuevo equipo</Titulo>
      <Tarjeta>
        <FormNuevoEquipo
          articulos={articulos.map((a) => ({ id: a.id, nombre: a.nombre, esTaladro: esPerforadora(a.tipoActivo) }))}
          bodegas={bodegas.map((b) => ({ id: b.id, nombre: b.nombre }))}
        />
      </Tarjeta>
    </>
  );
}
