"use server";
import { confirmarDespachoDirecto, consultarDespachoPorToken, REQUIERE_SERIAL } from "@/lib/inventario/movimientos";
import { ErrorNegocio } from "@/lib/inventario/errores";
import type { ArchivoSubido } from "@/lib/archivos";

export type Resultado = { ok: true; consecutivo: number } | { ok: false; error: string } | null;

async function aArchivo(f: FormDataEntryValue | null): Promise<ArchivoSubido | null> {
  if (!f || typeof f === "string" || f.size === 0) return null;
  return { nombre: f.name, mime: f.type, contenido: Buffer.from(await f.arrayBuffer()) };
}

export async function confirmar(token: string, _prev: Resultado, form: FormData): Promise<Resultado> {
  try {
    const info = await consultarDespachoPorToken(token);
    const lineas = info.lineas.map((l) => {
      if (!l.articulo.serializado) return { lineaId: l.lineaId };
      const pideSerial = !!l.articulo.tipoCorte && REQUIERE_SERIAL.includes(l.articulo.tipoCorte);
      return {
        lineaId: l.lineaId,
        unidades: Array.from({ length: l.cantidad }, (_, i) => ({
          serialFabricante: pideSerial ? String(form.get(`serial:${l.lineaId}:${i}`) ?? "").trim().toUpperCase() : undefined,
        })),
        retiros: form.getAll(`retiro:${l.lineaId}`).map(String),
      };
    });
    const recibido = (await Promise.all(form.getAll("fotoRecibido").map(aArchivo))).filter((x): x is ArchivoSubido => !!x);
    const entregadas: Record<string, ArchivoSubido> = {};
    for (const id of lineas.flatMap((l) => l.retiros ?? [])) {
      const a = await aArchivo(form.get(`fotoEntregada:${id}`));
      if (a) entregadas[id] = a;
    }
    const mov = await confirmarDespachoDirecto({
      token,
      nombrePerforador: String(form.get("nombre") ?? ""),
      fotos: { recibido, entregadas },
      lineas,
    });
    return { ok: true, consecutivo: mov.consecutivo };
  } catch (e) {
    if (e instanceof ErrorNegocio) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "No se pudo registrar. Intente de nuevo o comuníquese con el supervisor." };
  }
}
