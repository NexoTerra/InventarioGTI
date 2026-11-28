import { consultarDespachoPorToken, REQUIERE_SERIAL } from "@/lib/inventario/movimientos";
import { ErrorNegocio } from "@/lib/inventario/errores";
import { Formulario, type LineaVista } from "./formulario";

export const dynamic = "force-dynamic";

export default async function Confirmar({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let info;
  try {
    info = await consultarDespachoPorToken(token);
  } catch (e) {
    if (!(e instanceof ErrorNegocio)) throw e;
    return (
      <Marco>
        <h1 className="text-xl font-semibold">Link no válido</h1>
        <p className="mt-2 text-tenue">Este link no existe, ya fue usado o venció. Comuníquese con el supervisor.</p>
      </Marco>
    );
  }
  const lineas: LineaVista[] = info.lineas.map((l) => ({
    lineaId: l.lineaId,
    nombre: l.articulo.nombre,
    unidad: l.articulo.unidad,
    cantidad: l.cantidad,
    serializado: l.articulo.serializado,
    pideSerial: !!l.articulo.tipoCorte && REQUIERE_SERIAL.includes(l.articulo.tipoCorte),
    actuales: l.actualesEnTaladro,
    retirosMinimos: l.retirosMinimos,
  }));
  return (
    <Marco>
      <h1 className="text-xl font-semibold">Confirmar recibido en campo</h1>
      <p className="mt-1 text-sm text-tenue">
        Despacho #{info.movimiento.consecutivo} de <strong>{info.movimiento.proveedor?.nombre}</strong> para{" "}
        <strong>{info.movimiento.destino?.nombre}</strong>
        {info.movimiento.numeroFactura && ` · Factura ${info.movimiento.numeroFactura}`}
      </p>
      <Formulario token={token} lineas={lineas} />
    </Marco>
  );
}

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-lg p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/marca/logo.png" alt="Geotech Ingeniería" className="mx-auto mb-4 h-16 w-auto" />
      <div className="overflow-hidden rounded-xl border border-borde bg-superficie shadow-suave">
        <div className="linea-marca h-1" />
        <div className="p-4">{children}</div>
      </div>
    </main>
  );
}
