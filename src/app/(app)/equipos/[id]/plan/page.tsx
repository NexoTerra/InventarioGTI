import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { mesesProgramados } from "@/lib/inventario/mantenimiento";
import type { DatosTecnicos } from "@/lib/inventario/completitud";
import { BotonImprimir } from "../imprimir";

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

/** Plan de mantenimiento preventivo anual (cronograma), como el formato GTI. */
export default async function PlanAnual({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ anio?: string }> }) {
  const { id } = await params;
  const anio = Number((await searchParams).anio) || new Date().getFullYear();
  const item = await prisma.item.findUnique({
    where: { id },
    include: {
      planes: { where: { activo: true }, orderBy: [{ frecuenciaMeses: { sort: "asc", nulls: "first" } }, { actividad: "asc" }] },
      ordenes: { where: { fecha: { gte: new Date(Date.UTC(anio, 0, 1)), lt: new Date(Date.UTC(anio + 1, 0, 1)) } } },
    },
  });
  if (!item) notFound();
  const d = (item.datosTecnicos ?? {}) as DatosTecnicos;
  const v = (k: string) => (d[k]?.valor != null ? String(d[k].valor) : "");
  const mesesConPreventivo = new Set(item.ordenes.filter((o) => o.tipo === "PREVENTIVO").map((o) => o.fecha.getUTCMonth() + 1));

  return (
    <article className="bg-white p-4 shadow-sm md:p-8 print:p-0 print:shadow-none">
      <style>{"@media print { @page { size: letter landscape; } }"}</style>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/equipos/${id}`} className="text-sm text-stone-500 hover:underline">
          ← Hoja de vida
        </Link>
        <div className="flex items-center gap-2 text-sm">
          <Link href={`?anio=${anio - 1}`} className="rounded border border-stone-300 px-2 py-1">
            ← {anio - 1}
          </Link>
          <Link href={`?anio=${anio + 1}`} className="rounded border border-stone-300 px-2 py-1">
            {anio + 1} →
          </Link>
          <BotonImprimir />
        </div>
      </div>
      <header className="flex items-center justify-between border-b-4 border-emerald-600 pb-3">
        <div className="w-36 text-xs font-bold text-emerald-700">geotech</div>
        <div className="text-center">
          <div className="text-lg font-bold">GEOTECH INGENIERÍA S.A.S.</div>
          <div className="text-sm text-emerald-700">PLAN DE MANTENIMIENTO PREVENTIVO ANUAL — {anio}</div>
        </div>
        <div className="w-36 whitespace-nowrap text-right text-[10px] text-stone-500">
          CÓDIGO: {item.codigoHojaVida ?? "—"}
          <br />
          VERSIÓN: 1
        </div>
      </header>
      <table className="mt-4 w-full border-collapse text-sm">
        <tbody>
          <tr>
            <th className="w-32 border border-stone-300 bg-stone-50 px-2 py-1 text-left text-xs">EQUIPO:</th>
            <td colSpan={3} className="border border-stone-300 px-2 py-1">
              {v("descripcion") || item.codigoInterno} {item.nombre && `(${item.codigoInterno} · ${item.nombre})`}
            </td>
          </tr>
          <tr>
            <th className="border border-stone-300 bg-stone-50 px-2 py-1 text-left text-xs">MARCA:</th>
            <td className="border border-stone-300 px-2 py-1">{v("marca")}</td>
            <th className="w-32 border border-stone-300 bg-stone-50 px-2 py-1 text-left text-xs">MODELO:</th>
            <td className="border border-stone-300 px-2 py-1">{v("modelo")}</td>
          </tr>
          <tr>
            <th className="border border-stone-300 bg-stone-50 px-2 py-1 text-left text-xs">MOTOR:</th>
            <td colSpan={3} className="border border-stone-300 px-2 py-1">
              {v("motor")} {v("serialMotor") && `(${v("serialMotor")})`}
            </td>
          </tr>
        </tbody>
      </table>
      <h2 className="mt-6 mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Cronograma anual de mantenimiento</h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-stone-50 text-stone-500">
              <th className="border border-stone-300 px-1 py-1">#</th>
              <th className="border border-stone-300 px-2 py-1 text-left">ACTIVIDAD DE MANTENIMIENTO</th>
              <th className="border border-stone-300 px-2 py-1 text-left">FRECUENCIA</th>
              {MESES.map((m) => (
                <th key={m} className="w-8 border border-stone-300 px-1 py-1">
                  {m}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {item.planes.map((p, i) => {
              const meses = mesesProgramados(p.frecuenciaMeses);
              return (
                <tr key={p.id}>
                  <td className="border border-stone-300 px-1 py-1 text-center">{i + 1}</td>
                  <td className="border border-stone-300 px-2 py-1">{p.actividad}</td>
                  <td className="border border-stone-300 px-2 py-1">{p.frecuenciaTexto}</td>
                  {MESES.map((_, m) => (
                    <td key={m} className="border border-stone-300 text-center font-bold">
                      {meses.includes(m + 1) ? "✕" : ""}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-stone-500">
        Mes programado para ejecutar la actividad. Plan propuesto: ajustar según las condiciones de campo.
        {mesesConPreventivo.size > 0 && ` Meses de ${anio} con mantenimiento preventivo registrado: ${[...mesesConPreventivo].sort((a, b) => a - b).map((m) => MESES[m - 1]).join(", ")}.`}
      </p>
      <div className="mt-16 grid grid-cols-3 gap-8 text-center text-xs text-stone-500">
        {["Elaborado por", "Revisado por", "Aprobado por"].map((t) => (
          <div key={t} className="border-t border-stone-400 pt-1">
            {t}
          </div>
        ))}
      </div>
    </article>
  );
}
