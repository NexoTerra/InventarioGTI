import Link from "next/link";
import { notFound } from "next/navigation";
import { detalleTaladro } from "@/lib/inventario/consultas";
import { MAX_POR_TIPO_Y_LINEA } from "@/lib/inventario/movimientos";
import { Cifra, ESTADO_ITEM, EncabezadoGTI, Etiqueta, TIPO_MOVIMIENTO, Tarjeta, Vacio, fmt, soloFecha, dia } from "@/components/ui";
import { Icono } from "@/components/iconos";
import { rutaUnidad } from "@/lib/inventario/busqueda";
import { BotonImprimir, TablaDotacion } from "./tabla-dotacion";

export default async function DetalleTaladro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await detalleTaladro(id);
  if (!d) notFound();
  const { taladro: t, dotacion, unidades, salidas } = d;
  const ultima = salidas.find((s) => s.numeroSalida);
  const corte = unidades.filter((u) => u.tipoCorte);
  const otras = unidades.filter((u) => !u.tipoCorte);
  const totalUnidades = dotacion.reduce((n, f) => n + f.cantidad, 0);
  const sinSerial = corte.filter((u) => !u.serialFabricante).length;
  const titulo = `${t.codigoInterno}${t.nombre ? ` · ${t.nombre}` : ""}`;

  return (
    <>
      <div className="hidden print:block">
        <EncabezadoGTI subtitulo={`Dotación en campo — ${titulo}`} />
      </div>

      <Link href="/taladros" className="mb-3 inline-flex items-center gap-1 text-sm text-tenue hover:text-tinta print:hidden">
        <Icono nombre="izquierda" className="h-4 w-4" />
        Taladros y trípodes
      </Link>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-tinta md:text-[1.75rem]">{titulo}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-tenue">
            <span className="inline-flex items-center gap-1.5">
              <Icono nombre="ubicacion" className="h-4 w-4" />
              {t.ubicacion.nombre}
            </span>
            {ultima?.responsableRecibe && (
              <span className="inline-flex items-center gap-1.5">
                <Icono nombre="persona" className="h-4 w-4" />
                {ultima.responsableRecibe}
              </span>
            )}
            {ultima?.retornoEstimado && (
              <span className="inline-flex items-center gap-1.5">
                <Icono nombre="calendario" className="h-4 w-4" />
                Retorno estimado {dia(ultima.retornoEstimado)}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link
            href={`/equipos/${t.id}`}
            className="inline-flex items-center gap-2 rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm font-medium text-tinta hover:bg-lienzo"
          >
            <Icono nombre="hojaVida" className="h-4 w-4" />
            Hoja de vida
          </Link>
          <Link
            href={`/etiquetas?ubicacion=${d.ubicacionTaladroId}`}
            className="inline-flex items-center gap-2 rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm font-medium text-tinta hover:bg-lienzo"
          >
            <Icono nombre="qr" className="h-4 w-4" />
            Etiquetas QR
          </Link>
          <BotonImprimir />
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Cifra etiqueta="Artículos en dotación" valor={fmt(dotacion.length)} />
        <Cifra etiqueta="Unidades" valor={fmt(totalUnidades)} />
        <Cifra
          etiqueta="Herramienta de corte"
          valor={fmt(corte.length)}
          detalle={sinSerial ? `${sinSerial} sin serial verificado` : `Máx. ${MAX_POR_TIPO_Y_LINEA} por tipo y línea`}
        />
        <Cifra etiqueta="Última salida" valor={ultima?.numeroSalida ?? "—"} detalle={ultima ? soloFecha(ultima.fecha) : "Sin salidas registradas"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Tarjeta titulo="Dotación por cantidad">
          <TablaDotacion filas={dotacion} />
        </Tarjeta>

        <div className="grid content-start gap-6">
          <Tarjeta titulo="Unidades con número interno">
            {unidades.length === 0 ? (
              <Vacio>Sin unidades serializadas</Vacio>
            ) : (
              <ul className="divide-y divide-borde text-sm">
                {[...corte, ...otras].map((u) => (
                  <li key={u.id} className="flex items-start justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <Link href={rutaUnidad(u)} className="font-mono font-medium text-marca hover:underline print:text-tinta">
                        {u.codigoInterno}
                      </Link>
                      <div className="truncate text-xs text-tenue">
                        {u.nombre ?? u.articulo.nombre}
                        {u.serialFabricante ? ` · S/N ${u.serialFabricante}` : u.tipoCorte ? " · serial por verificar" : ""}
                      </div>
                    </div>
                    <Etiqueta tono={ESTADO_ITEM[u.estado]?.tono}>{ESTADO_ITEM[u.estado]?.texto ?? u.estado}</Etiqueta>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>

          <Tarjeta titulo="Salidas y movimientos" className="print:hidden">
            {salidas.length === 0 ? (
              <Vacio>Sin movimientos</Vacio>
            ) : (
              <ol className="relative ml-2 border-l border-borde">
                {salidas.map((m) => (
                  <li key={m.id} className="mb-4 ml-4 last:mb-0">
                    <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-superficie bg-marca-claro" aria-hidden="true" />
                    <Link href={`/movimientos/${m.id}`} className="text-sm font-medium hover:text-marca hover:underline">
                      {m.numeroSalida ? `Salida ${m.numeroSalida}` : `#${m.consecutivo} · ${TIPO_MOVIMIENTO[m.tipo]}`}
                    </Link>
                    <div className="text-xs text-tenue">
                      {soloFecha(m.fecha)} · {m._count.lineas} renglones
                      {m.proyecto && ` · obra ${m.proyecto.codigo}`}
                    </div>
                    {m.responsableRecibe && <div className="text-xs text-tenue">Recibe: {m.responsableRecibe}</div>}
                  </li>
                ))}
              </ol>
            )}
            <Link href="/movimientos" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-marca hover:underline">
              Ver todo el kárdex
              <Icono nombre="derecha" className="h-4 w-4" />
            </Link>
          </Tarjeta>
        </div>
      </div>

      <div className="mt-10 hidden grid-cols-3 gap-8 text-center text-xs print:grid">
        {["Entregado por (almacén)", "Recibido por (responsable en obra)", "Verificado por"].map((r) => (
          <div key={r} className="border-t border-tinta pt-1">
            {r}
          </div>
        ))}
      </div>
    </>
  );
}
