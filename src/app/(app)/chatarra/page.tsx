import { prisma } from "@/lib/db";
import { usuarioActual } from "@/lib/sesion";
import { Etiqueta, Tarjeta, Titulo, Vacio, fmt } from "@/components/ui";
import { recibirChatarraAccion } from "../registrar/acciones";
import { FormVenta } from "./form-venta";

export default async function Chatarra() {
  const u = await usuarioActual();
  const puede = u?.rol === "SUPERVISOR";
  const [items, saldos] = await Promise.all([
    prisma.item.findMany({ where: { estado: "BAJA_PENDIENTE_VENTA" }, include: { articulo: true }, orderBy: { codigoInterno: "asc" } }),
    prisma.saldo.findMany({ where: { ubicacion: { tipo: "BAJA" }, cantidad: { gt: 0 } }, include: { articulo: true } }),
  ]);
  const enCampo = items.filter((i) => !i.recibidoEnBodega);
  const enBodega = items.filter((i) => i.recibidoEnBodega);
  return (
    <>
      <Titulo sub="Lo dado de baja se vende como chatarra cuando está físicamente en bodega.">Chatarra</Titulo>
      <Tarjeta titulo={`Pendiente de llegar de campo (${enCampo.length})`} className="mb-4">
        {enCampo.length === 0 ? (
          <Vacio>Nada pendiente</Vacio>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {enCampo.map((i) => (
              <li key={i.id} className="flex items-center justify-between py-2">
                <span>
                  {i.codigoInterno} · {i.articulo.nombre} {i.serialFabricante && `· S/N ${i.serialFabricante}`}
                </span>
                {puede && (
                  <form action={recibirChatarraAccion.bind(null, i.id)}>
                    <button className="rounded border border-stone-300 px-3 py-1 hover:bg-stone-50">Recibido en bodega</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
      <Tarjeta titulo="En bodega, lista para vender">
        {enBodega.length + saldos.length === 0 ? (
          <Vacio>No hay chatarra en bodega</Vacio>
        ) : puede ? (
          <FormVenta
            items={enBodega.map((i) => ({ id: i.id, texto: `${i.codigoInterno} · ${i.articulo.nombre}${i.serialFabricante ? ` · S/N ${i.serialFabricante}` : ""}` }))}
            saldos={saldos.map((s) => ({ articuloId: s.articuloId, texto: s.articulo.nombre, unidad: s.articulo.unidad, cantidad: Number(s.cantidad) }))}
          />
        ) : (
          <ul className="text-sm">
            {enBodega.map((i) => (
              <li key={i.id}>{i.codigoInterno}</li>
            ))}
            {saldos.map((s) => (
              <li key={s.articuloId}>
                <Etiqueta>
                  {s.articulo.nombre}: {fmt(Number(s.cantidad))}
                </Etiqueta>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  );
}
