import { estadoTaladros } from "@/lib/inventario/consultas";
import { MAX_POR_TIPO_Y_LINEA } from "@/lib/inventario/movimientos";
import { Etiqueta, TIPO_CORTE, Tarjeta, Titulo, Vacio, fmt } from "@/components/ui";

export default async function Taladros() {
  const taladros = await estadoTaladros();
  return (
    <>
      <Titulo sub={`Regla de oro: máximo ${MAX_POR_TIPO_Y_LINEA} brocas, ${MAX_POR_TIPO_Y_LINEA} zapatas y ${MAX_POR_TIPO_Y_LINEA} escariadores por línea en cada taladro.`}>
        Taladros
      </Titulo>
      <div className="grid gap-4">
        {taladros.map(({ taladro, porLinea, saldos }) => (
          <Tarjeta key={taladro.id}>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">
                  <a href={`/equipos/${taladro.id}`} className="hover:underline">
                    {taladro.codigoInterno} {taladro.nombre && `· ${taladro.nombre}`}
                  </a>
                </h2>
                <p className="text-sm text-stone-500">
                  {[taladro.marca, taladro.modelo].filter(Boolean).join(" ") || "Marca/modelo sin registrar"} · {taladro.ubicacion.nombre}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Etiqueta>Líneas: {taladro.lineasHabilitadas.join(" + ")}</Etiqueta>
                <Etiqueta tono={taladro.completitudPct >= 70 ? "verde" : taladro.completitudPct >= 30 ? "ambar" : "rojo"}>
                  Ficha {taladro.completitudPct}% completa
                </Etiqueta>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {porLinea.map((l) => (
                <div key={l.linea} className="rounded-md border border-stone-200 p-3">
                  <h3 className="mb-2 font-semibold">Línea {l.linea}</h3>
                  {l.tipos.map((t) => {
                    const lleno = t.items.length >= MAX_POR_TIPO_Y_LINEA;
                    return (
                      <div key={t.tipo} className="mb-2 last:mb-0">
                        <div className="flex items-center justify-between text-sm">
                          <span>{TIPO_CORTE[t.tipo]}</span>
                          <Etiqueta tono={lleno ? "ambar" : "verde"}>
                            {t.items.length}/{MAX_POR_TIPO_Y_LINEA}
                            {lleno && " · para asignar otra debe entregar una"}
                          </Etiqueta>
                        </div>
                        <ul className="ml-2 text-xs text-stone-600">
                          {t.items.map((i) => (
                            <li key={i.id}>
                              {i.codigoInterno}
                              {i.serialFabricante && ` · S/N ${i.serialFabricante}`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="mt-4">
              <h3 className="mb-1 text-sm font-semibold">Tubería e insumos en el taladro</h3>
              {saldos.length === 0 ? (
                <Vacio>Sin tubería ni insumos asignados</Vacio>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {saldos.map((s) => (
                    <li key={s.articuloId}>
                      <Etiqueta>
                        {s.articulo.nombre}: {fmt(Number(s.cantidad))} {s.articulo.unidad}
                      </Etiqueta>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
