import Link from "next/link";
import { exigirSupervisor } from "@/lib/sesion";
import { datosFormularioMovimientos } from "@/lib/inventario/consultas";
import { Tarjeta, Titulo } from "@/components/ui";
import { FormSalida, type TipoSalida } from "./form-salida";
import { FormEntrada } from "./form-entrada";
import { FormDirecto } from "./form-directo";

const PESTANAS = [
  { tipo: "ENTRADA", texto: "Entrada" },
  { tipo: "DESPACHO", texto: "Despacho" },
  { tipo: "DIRECTO", texto: "Directo a campo" },
  { tipo: "TRASLADO", texto: "Traslado" },
  { tipo: "DEVOLUCION", texto: "Devolución" },
  { tipo: "CONSUMO", texto: "Consumo" },
  { tipo: "BAJA", texto: "Baja" },
] as const;

export default async function Registrar({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  await exigirSupervisor();
  const { tipo = "DESPACHO" } = await searchParams;
  const datos = await datosFormularioMovimientos();
  return (
    <>
      <Titulo sub="Cada registro carga y descarga existencias automáticamente.">Registrar movimiento</Titulo>
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-stone-200">
        {PESTANAS.map((p) => (
          <Link
            key={p.tipo}
            href={`/registrar?tipo=${p.tipo}`}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${tipo === p.tipo ? "border-amber-700 font-semibold text-amber-800" : "border-transparent text-stone-500 hover:text-stone-800"}`}
          >
            {p.texto}
          </Link>
        ))}
      </div>
      <Tarjeta>
        {tipo === "ENTRADA" ? (
          <FormEntrada datos={datos} />
        ) : tipo === "DIRECTO" ? (
          <FormDirecto datos={datos} />
        ) : (
          <FormSalida key={tipo} datos={datos} tipo={tipo as TipoSalida} />
        )}
      </Tarjeta>
    </>
  );
}
