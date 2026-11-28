import Link from "next/link";
import { notFound } from "next/navigation";
import { hojaDeVida } from "@/lib/inventario/hoja-de-vida";
import { FICHAS } from "@/lib/inventario/fichas";
import type { DatosTecnicos } from "@/lib/inventario/completitud";
import { usuarioActual, puedeGestionar } from "@/lib/sesion";
import { ESTADO_ITEM, Etiqueta, TIPO_MOVIMIENTO, fecha } from "@/components/ui";
import { FormDocumento, FormMantenimiento, FormPlan } from "../formularios";
import { BotonImprimir } from "./imprimir";

const fechaCorta = (d: Date) => d.toLocaleDateString("es-CO", { timeZone: "UTC" });
const sumarMeses = (d: Date, m: number) => {
  const r = new Date(d);
  r.setUTCMonth(r.getUTCMonth() + m);
  return r;
};
const TIPO_DOC: Record<string, string> = {
  FICHA_TECNICA: "Ficha técnica", HOJA_DE_VIDA: "Hoja de vida", PLAN_MANTENIMIENTO: "Plan de mantenimiento", MANUAL: "Manual",
  PREOPERACIONAL: "Preoperacional", DOCUMENTO_LEGAL: "Documento legal",
  FACTURA: "Factura", MANIFIESTO_IMPORTACION: "Manifiesto de importación", CERTIFICADO: "Certificado", POLIZA: "Póliza",
  SOPORTE_MANTENIMIENTO: "Soporte de mantenimiento", ACTA_BAJA: "Acta de baja", ACTA_VENTA_CHATARRA: "Acta venta chatarra",
  REMISION: "Remisión", FOTO: "Foto", OTRO: "Otro",
};

function Celda({ etiqueta, dato, unidad }: { etiqueta: string; dato?: DatosTecnicos[string]; unidad?: string }) {
  const tiene = dato?.valor !== undefined && dato?.valor !== null && dato?.valor !== "";
  return (
    <>
      <th className="w-1/4 border border-stone-300 bg-stone-50 px-2 py-1.5 text-left text-xs font-semibold uppercase">{etiqueta}:</th>
      <td className="w-1/4 border border-stone-300 px-2 py-1.5 text-sm">
        {tiene ? (
          <>
            {String(dato!.valor)}
            {unidad && ` ${unidad}`}
            {dato!.confianza === "ESTIMADO" && <span className="ml-1 text-xs text-amber-700 print:text-stone-500">(estimado)</span>}
          </>
        ) : (
          <span className="text-xs text-red-700 print:text-stone-400">Desconocido</span>
        )}
      </td>
    </>
  );
}

function Tabla2({ campos, datos }: { campos: { clave: string; etiqueta: string; unidad?: string }[]; datos: DatosTecnicos }) {
  const filas = [];
  for (let i = 0; i < campos.length; i += 2) filas.push(campos.slice(i, i + 2));
  return (
    <table className="w-full border-collapse">
      <tbody>
        {filas.map((f) => (
          <tr key={f[0].clave}>
            {f.map((c) => (
              <Celda key={c.clave} etiqueta={c.etiqueta} dato={datos[c.clave]} unidad={c.unidad} />
            ))}
            {f.length === 1 && <td colSpan={2} className="border border-stone-300" />}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Seccion({ titulo, children, sinImprimir }: { titulo: string; children: React.ReactNode; sinImprimir?: boolean }) {
  return (
    <section className={`mt-6 break-inside-avoid-page ${sinImprimir ? "print:hidden" : ""}`}>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{titulo}</h2>
      {children}
    </section>
  );
}

export default async function HojaDeVida({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [hv, u] = await Promise.all([hojaDeVida(id), usuarioActual()]);
  if (!hv) notFound();
  const { item, herramientas, movimientos } = hv;
  const tipo = item.articulo.tipoActivo;
  const gestiona = puedeGestionar(u?.rol);
  const datos = (item.datosTecnicos ?? {}) as DatosTecnicos;
  const campos = tipo ? FICHAS[tipo] : [];
  const fotos = item.documentos.filter((d) => d.tipo === "FOTO" && d.mime?.startsWith("image/"));
  const documentos = item.documentos.filter((d) => !(d.tipo === "FOTO" && d.mime?.startsWith("image/")));
  const preventivos = item.ordenes.filter((o) => o.tipo === "PREVENTIVO").length;
  const hoy = new Date();
  const est = ESTADO_ITEM[item.estado];

  return (
    <article className="bg-white p-4 shadow-sm md:p-8 print:p-0 print:shadow-none">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/equipos" className="text-sm text-stone-500 hover:underline">
          ← Equipos
        </Link>
        <div className="flex gap-2">
          {gestiona && tipo && (
            <Link href={`/equipos/${item.id}/editar`} className="rounded-md border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-50">
              Editar ficha
            </Link>
          )}
          {item.planes.length > 0 && (
            <Link href={`/equipos/${item.id}/plan`} className="rounded-md border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-50">
              Plan anual
            </Link>
          )}
          <BotonImprimir />
        </div>
      </div>

      {/* Encabezado formato GTI-EXP-EQU-001 */}
      <header className="flex items-center justify-between border-b-4 border-emerald-600 pb-3">
        <div className="w-36 text-xs font-bold text-emerald-700">geotech</div>
        <div className="text-center">
          <div className="text-lg font-bold">GEOTECH INGENIERÍA S.A.S.</div>
          <div className="text-sm text-emerald-700">FICHA TÉCNICA DE EQUIPOS DE PERFORACIÓN</div>
        </div>
        <div className="w-36 text-right text-[10px] whitespace-nowrap text-stone-500">
          CÓDIGO: {item.codigoHojaVida ?? "—"}
          <br />
          VERSIÓN: 1
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-baseline gap-3">
        <h1 className="text-2xl font-semibold">
          {item.codigoInterno} {item.nombre && `· ${item.nombre}`}
        </h1>
        <Etiqueta tono={est.tono}>{est.texto}</Etiqueta>
        <span className="text-sm text-stone-500">{item.ubicacion.nombre}</span>
        {item.lineasHabilitadas.length > 0 && <Etiqueta>Líneas {item.lineasHabilitadas.join(" · ")}</Etiqueta>}
        <span className="text-sm text-stone-500 print:hidden">Ficha {item.completitudPct}% completa</span>
      </div>

      <Seccion titulo="Datos generales">
        <Tabla2 campos={campos.filter((c) => c.grupo === "general")} datos={datos} />
      </Seccion>
      <Seccion titulo="Características técnicas">
        <Tabla2 campos={campos.filter((c) => c.grupo === "tecnica")} datos={datos} />
      </Seccion>

      {item.notas && (
        <Seccion titulo="Observaciones">
          <p className="text-sm text-stone-700">{item.notas}</p>
        </Seccion>
      )}

      <Seccion titulo="Registro fotográfico">
        {fotos.length === 0 ? (
          <p className="text-sm text-stone-400">Sin fotos. Cárguelas en Documentos con tipo «Foto».</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {fotos.slice(0, 4).map((f) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f.id} src={f.archivoUrl} alt={f.titulo} className="aspect-[4/3] w-full rounded object-cover" />
            ))}
          </div>
        )}
      </Seccion>

      <Seccion titulo="Mantenimientos programados">
        <table className="w-full border-collapse text-sm">
          <tbody>
            {item.planes.map((p) => {
              const proxima = p.frecuenciaMeses && p.ultimaEjecucion ? sumarMeses(p.ultimaEjecucion, p.frecuenciaMeses) : null;
              const vencido = !!p.frecuenciaMeses && (!proxima || proxima < hoy);
              return (
                <tr key={p.id}>
                  <td className="border border-stone-300 px-2 py-1.5">{p.actividad}</td>
                  <td className="border border-stone-300 px-2 py-1.5">{p.frecuenciaTexto}</td>
                  <td className="border border-stone-300 px-2 py-1.5 text-xs print:hidden">
                    {p.ultimaEjecucion && <>Último: {fechaCorta(p.ultimaEjecucion)}. </>}
                    {proxima && <>Próximo: {fechaCorta(proxima)} </>}
                    {vencido && <Etiqueta tono="rojo">{proxima ? "Vencido" : "Sin registro"}</Etiqueta>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {item.planes.length === 0 && <p className="text-sm text-stone-400">Sin mantenimientos programados</p>}
        {gestiona && (
          <details className="mt-3 print:hidden">
            <summary className="cursor-pointer text-sm text-amber-800">+ Agregar mantenimiento programado</summary>
            <div className="mt-3">
              <FormPlan itemId={item.id} />
            </div>
          </details>
        )}
      </Seccion>

      <Seccion titulo="Mantenimientos realizados">
        <p className="mb-2 text-sm">
          Total: {item.ordenes.length} &nbsp; Preventivos: {preventivos} &nbsp; Correctivos: {item.ordenes.length - preventivos}
        </p>
        {gestiona && (
          <details className="mb-3 print:hidden">
            <summary className="cursor-pointer text-sm text-amber-800">+ Registrar mantenimiento</summary>
            <div className="mt-3 rounded-md border border-stone-200 p-3">
              <FormMantenimiento itemId={item.id} planes={item.planes.map((p) => ({ id: p.id, actividad: p.actividad }))} />
            </div>
          </details>
        )}
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-stone-50 text-xs">
              <th className="border border-stone-300 px-2 py-1 text-left">FECHA</th>
              <th className="border border-stone-300 px-2 py-1">PREV.</th>
              <th className="border border-stone-300 px-2 py-1">CORR.</th>
              <th className="border border-stone-300 px-2 py-1 text-left">DESCRIPCIÓN</th>
              <th className="border border-stone-300 px-2 py-1 text-left">LUGAR</th>
              <th className="border border-stone-300 px-2 py-1 text-left">INSUMO</th>
            </tr>
          </thead>
          <tbody>
            {item.ordenes.map((o) => (
              <tr key={o.id} className="break-inside-avoid">
                <td className="border border-stone-300 px-2 py-1 whitespace-nowrap">{fechaCorta(o.fecha)}</td>
                <td className="border border-stone-300 px-2 py-1 text-center">{o.tipo === "PREVENTIVO" ? "X" : ""}</td>
                <td className="border border-stone-300 px-2 py-1 text-center">{o.tipo === "CORRECTIVO" ? "X" : ""}</td>
                <td className="border border-stone-300 px-2 py-1">
                  {o.descripcion}
                  {o.documentos.map((d) => (
                    <a key={d.id} href={d.archivoUrl} target="_blank" className="ml-2 text-xs text-amber-800 underline print:hidden" rel="noreferrer">
                      soporte
                    </a>
                  ))}
                </td>
                <td className="border border-stone-300 px-2 py-1">{o.lugar}</td>
                <td className="border border-stone-300 px-2 py-1">{o.insumos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Seccion>

      {herramientas.length > 0 && (
        <Seccion titulo="Herramienta de corte asignada" sinImprimir>
          <ul className="text-sm">
            {herramientas.map((h) => (
              <li key={h.id}>
                {h.linea} · {h.tipoCorte?.toLowerCase()} · {h.codigoInterno} {h.serialFabricante && `· S/N ${h.serialFabricante}`}
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <Seccion titulo="Documentos" sinImprimir>
        {documentos.length === 0 ? (
          <p className="text-sm text-stone-400">Sin documentos</p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {documentos.map((d) => {
              const vencido = d.fechaVencimiento && d.fechaVencimiento < hoy;
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-2 py-2">
                  <Etiqueta>{TIPO_DOC[d.tipo]}</Etiqueta>
                  <a href={d.archivoUrl} target="_blank" rel="noreferrer" className="flex-1 hover:underline">
                    {d.titulo} {d.numero && `· N.º ${d.numero}`} {d.version > 1 && `· v${d.version}`}
                  </a>
                  {d.fechaVencimiento && <Etiqueta tono={vencido ? "rojo" : "gris"}>{vencido ? "Venció" : "Vence"} {fechaCorta(d.fechaVencimiento)}</Etiqueta>}
                </li>
              );
            })}
          </ul>
        )}
        {gestiona && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm text-amber-800">+ Cargar documento o foto</summary>
            <div className="mt-3 rounded-md border border-stone-200 p-3">
              <FormDocumento itemId={item.id} />
            </div>
          </details>
        )}
      </Seccion>

      {movimientos.length > 0 && (
        <Seccion titulo="Últimos movimientos" sinImprimir>
          <ul className="text-sm text-stone-600">
            {movimientos.map((m) => (
              <li key={m.id}>
                {fecha(m.movimiento.fecha)} · #{m.movimiento.consecutivo} {TIPO_MOVIMIENTO[m.movimiento.tipo]} · {m.movimiento.origen?.nombre ?? "—"} → {m.movimiento.destino?.nombre ?? "—"}
                {m.itemRetiradoId === item.id && " (retirada para baja)"}
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <footer className="mt-8 border-t border-stone-300 pt-2 text-center text-xs text-stone-500">
        Geotech Ingeniería S.A.S. — InventarioGTI · Documento generado: {hoy.toLocaleDateString("es-CO", { timeZone: "America/Bogota" })}
      </footer>
    </article>
  );
}
