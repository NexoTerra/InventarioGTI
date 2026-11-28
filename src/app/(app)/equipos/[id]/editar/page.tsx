import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirGestion } from "@/lib/sesion";
import { FICHAS, esPerforadora } from "@/lib/inventario/fichas";
import type { DatosTecnicos } from "@/lib/inventario/completitud";
import { Titulo, Tarjeta } from "@/components/ui";
import { FormFicha } from "./form-ficha";

export default async function EditarFicha({ params }: { params: Promise<{ id: string }> }) {
  await exigirGestion();
  const { id } = await params;
  const item = await prisma.item.findUnique({ where: { id }, include: { articulo: true } });
  if (!item?.articulo.tipoActivo) notFound();
  return (
    <>
      <Link href={`/equipos/${id}`} className="text-sm text-stone-500 hover:underline">
        ← Hoja de vida
      </Link>
      <Titulo sub="Marque cada dato como conocido, estimado o desconocido. Los desconocidos bajan el % de la ficha.">
        Ficha técnica · {item.codigoInterno}
      </Titulo>
      <Tarjeta>
        <FormFicha
          itemId={id}
          nombre={item.nombre ?? ""}
          esTaladro={esPerforadora(item.articulo.tipoActivo)}
          codigoHojaVida={item.codigoHojaVida ?? ""}
          lineas={item.lineasHabilitadas}
          campos={FICHAS[item.articulo.tipoActivo]}
          datos={(item.datosTecnicos ?? {}) as DatosTecnicos}
        />
      </Tarjeta>
    </>
  );
}
