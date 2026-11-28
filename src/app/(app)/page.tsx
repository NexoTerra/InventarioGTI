import Link from "next/link";
import { estadoTaladros, pendientes } from "@/lib/inventario/consultas";
import { Etiqueta, Tarjeta, Titulo, Vacio, fecha, fmt } from "@/components/ui";

export default async function Inicio() {
  const [p, taladros] = await Promise.all([pendientes(), estadoTaladros()]);
  return (
    <>
      <Titulo sub="Lo que requiere atención hoy">Inicio</Titulo>
      <div className="grid gap-4 md:grid-cols-2">
        <Tarjeta titulo={`Stock mínimo (${p.alertas.length})`}>
          {p.alertas.length === 0 ? (
            <Vacio>Ningún insumo por debajo del mínimo</Vacio>
          ) : (
            <ul className="divide-y divide-stone-100">
              {p.alertas.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                  <span>{a.nombre}</span>
                  <Etiqueta tono={a.enBodega === 0 ? "rojo" : "ambar"}>
                    {fmt(a.enBodega)} {a.unidad} en bodega (mín. {fmt(a.stockMinimo)})
                  </Etiqueta>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta titulo={`Despachos directos sin confirmar (${p.despachosDirectos.length})`}>
          {p.despachosDirectos.length === 0 ? (
            <Vacio>No hay despachos esperando confirmación del perforador</Vacio>
          ) : (
            <ul className="divide-y divide-stone-100 text-sm">
              {p.despachosDirectos.map((m) => (
                <li key={m.id} className="py-2">
                  #{m.consecutivo} · {m.proveedor?.nombre} → {m.destino?.nombre}
                  <div className="text-xs text-stone-500">
                    {fecha(m.fecha)} · link vence {m.tokenExpiraEn ? fecha(m.tokenExpiraEn) : "-"}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta titulo="Chatarra">
          <p className="text-sm">
            <strong>{p.chatarraEnCampo.length}</strong> herramienta(s) dadas de baja que aún no llegan de campo a bodega.
          </p>
          {p.chatarraEnCampo.length > 0 && (
            <ul className="mt-2 text-sm text-stone-600">
              {p.chatarraEnCampo.map((i) => (
                <li key={i.id}>
                  {i.codigoInterno} — {i.articulo.nombre} {i.serialFabricante && `(S/N ${i.serialFabricante})`}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-sm">
            <strong>{p.chatarraEnBodega}</strong> en bodega listas para vender.
          </p>
        </Tarjeta>

        <Tarjeta titulo="Taladros">
          <ul className="divide-y divide-stone-100 text-sm">
            {taladros.map(({ taladro, porLinea }) => (
              <li key={taladro.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link href="/taladros" className="font-medium hover:underline">
                  {taladro.codigoInterno}
                </Link>
                <span className="text-stone-500">{taladro.ubicacion.nombre}</span>
                <span className="flex gap-1">
                  {porLinea.map((l) => (
                    <Etiqueta key={l.linea} tono="azul">
                      {l.linea}: {l.tipos.find((t) => t.tipo === "BROCA")!.items.length}/2 brocas
                    </Etiqueta>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </Tarjeta>
      </div>
      {p.notificacionesPendientes > 0 && (
        <p className="mt-4 text-xs text-stone-500">
          {p.notificacionesPendientes} correo(s) al director en cola. El envío se activa al configurar el servidor de correo.
        </p>
      )}
    </>
  );
}
