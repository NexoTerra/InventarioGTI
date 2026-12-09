import Link from "next/link";
import { buscar, rutaUnidad } from "@/lib/inventario/busqueda";
import { codigoMovimiento } from "@/lib/codigos";
import { ESTADO_ITEM, Etiqueta, TIPO_MOVIMIENTO, Tarjeta, Titulo, Vacio, fecha } from "@/components/ui";
import { Icono } from "@/components/iconos";

export default async function Buscar({ searchParams }: { searchParams: Promise<{ q?: string; noEncontrado?: string }> }) {
  const { q = "", noEncontrado } = await searchParams;
  const r = await buscar(q);
  return (
    <>
      <Titulo sub="Busque por código, nombre, serial, número de salida, factura o proyecto. También puede escanear una etiqueta con la pistola lectora.">
        Buscar
      </Titulo>
      <form action="/buscar" className="mb-6 flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Texto a buscar</span>
          <Icono nombre="buscar" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tenue" />
          <input
            name="q"
            defaultValue={q}
            autoFocus
            placeholder="Ej.: BRO-NQ-0001, tubería NQ, G-28, 26-086"
            className="block w-full rounded-lg border border-borde-fuerte bg-superficie py-2.5 pl-9 pr-3 text-sm uppercase placeholder:normal-case focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20"
          />
        </label>
        <button className="rounded-lg bg-marca px-5 text-sm font-medium text-white hover:bg-marca-hover">Buscar</button>
      </form>

      {noEncontrado && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
          El código «{q.toUpperCase()}» no corresponde exactamente a ningún elemento. Estos son los resultados parecidos.
        </p>
      )}
      {q.trim().length > 0 && q.trim().length < 2 && <Vacio>Escriba al menos 2 caracteres</Vacio>}
      {r && r.total === 0 && <Vacio>Sin resultados para «{q}»</Vacio>}

      {r && r.unidades.length > 0 && (
        <Tarjeta titulo={`Unidades y equipos (${r.unidades.length})`} className="mb-4">
          <ul className="divide-y divide-borde text-sm">
            {r.unidades.map((i) => (
              <li key={i.id}>
                <Link href={rutaUnidad(i)} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 hover:bg-lienzo">
                  <span className="font-mono font-medium text-marca">{i.codigoInterno}</span>
                  <span className="flex-1">
                    {i.nombre ?? i.articulo.nombre}
                    {i.serialFabricante && <span className="text-tenue"> · S/N {i.serialFabricante}</span>}
                  </span>
                  <span className="text-xs text-tenue">{i.ubicacion.nombre}</span>
                  <Etiqueta tono={ESTADO_ITEM[i.estado].tono}>{ESTADO_ITEM[i.estado].texto}</Etiqueta>
                </Link>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
      {r && r.articulos.length > 0 && (
        <Tarjeta titulo={`Artículos (${r.articulos.length})`} className="mb-4">
          <ul className="divide-y divide-borde text-sm">
            {r.articulos.map((a) => (
              <li key={a.id}>
                <Link href={`/articulos/${a.id}`} className="flex flex-wrap items-center gap-x-3 py-2 hover:bg-lienzo">
                  <span className="font-mono font-medium text-marca">{a.codigo}</span>
                  <span className="flex-1">{a.nombre}</span>
                  <span className="text-xs text-tenue">{a.categoria.nombre}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
      {r && r.movimientos.length > 0 && (
        <Tarjeta titulo={`Movimientos (${r.movimientos.length})`} className="mb-4">
          <ul className="divide-y divide-borde text-sm">
            {r.movimientos.map((m) => (
              <li key={m.id}>
                <Link href={`/movimientos/${m.id}`} className="flex flex-wrap items-center gap-x-3 py-2 hover:bg-lienzo">
                  <span className="font-mono font-medium text-marca">{codigoMovimiento(m.consecutivo)}</span>
                  <span className="flex-1">
                    {TIPO_MOVIMIENTO[m.tipo]}
                    {m.numeroSalida && ` · salida ${m.numeroSalida}`} · {m.origen?.nombre ?? "—"} → {m.destino?.nombre ?? "—"}
                  </span>
                  <span className="text-xs text-tenue">{fecha(m.fecha)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
      {r && r.proyectos.length > 0 && (
        <Tarjeta titulo={`Proyectos (${r.proyectos.length})`}>
          <ul className="divide-y divide-borde text-sm">
            {r.proyectos.map((p) => (
              <li key={p.id} className="py-2">
                <strong>{p.codigo}</strong> · {p.nombre} {p.cliente && `· ${p.cliente}`} {p.municipio && `· ${p.municipio}`}
                {!p.activo && <span className="ml-2"><Etiqueta>Cerrado</Etiqueta></span>}
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </>
  );
}
