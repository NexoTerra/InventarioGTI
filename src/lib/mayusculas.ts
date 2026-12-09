/**
 * Todo lo que se registra en el inventario se guarda en MAYÚSCULAS, se escriba como se escriba.
 * La regla vive aquí y se aplica en el cliente de base de datos (src/lib/db.ts), así que cubre
 * formularios, importaciones y scripts por igual. Quedan fuera los datos de usuarios (correo,
 * nombre de la persona), las rutas de archivos y los textos de notificaciones por correo.
 */

export const CAMPOS_EN_MAYUSCULA: Record<string, readonly string[]> = {
  Proveedor: ["nit", "nombre", "contacto"],
  Proyecto: ["codigo", "nombre", "cliente", "municipio"],
  Ubicacion: ["nombre"],
  Categoria: ["nombre"],
  Articulo: ["codigo", "nombre", "descripcion", "unidad"],
  Item: ["codigoInterno", "nombre", "codigoHojaVida", "serialFabricante", "marca", "modelo", "notas"],
  Movimiento: ["numeroFactura", "observaciones", "numeroSalida", "responsableRecibe", "confirmadoPorNombre"],
  MovimientoLinea: ["observacion"],
  PlanMantenimiento: ["actividad", "frecuenciaTexto"],
  OrdenMantenimiento: ["descripcion", "lugar", "insumos", "responsable"],
  Documento: ["titulo", "numero"],
};

/** Relaciones anidadas que también se escriben desde un create/update del modelo padre. */
const RELACIONES: Record<string, Record<string, string>> = {
  Movimiento: { lineas: "MovimientoLinea", documentos: "Documento" },
  Item: { documentos: "Documento" },
  OrdenMantenimiento: { documentos: "Documento" },
};

export const mayuscula = (s: string) => s.toLocaleUpperCase("es-CO");

/** Pasa a mayúsculas los valores de texto de una ficha técnica ({ clave: { valor, confianza } }). */
export function fichaEnMayuscula(datos: unknown): unknown {
  if (!datos || typeof datos !== "object" || Array.isArray(datos)) return datos;
  return Object.fromEntries(
    Object.entries(datos as Record<string, unknown>).map(([k, v]) => {
      if (v && typeof v === "object" && "valor" in v && typeof (v as { valor: unknown }).valor === "string") {
        return [k, { ...(v as object), valor: mayuscula((v as { valor: string }).valor) }];
      }
      return [k, v];
    }),
  );
}

function valor(v: unknown): unknown {
  if (typeof v === "string") return mayuscula(v);
  // update con operadores de Prisma: { set: "texto" }
  if (v && typeof v === "object" && "set" in v && typeof (v as { set: unknown }).set === "string") {
    return { ...(v as object), set: mayuscula((v as { set: string }).set) };
  }
  return v;
}

/** Devuelve una copia de `data` con los campos del modelo en mayúsculas (incluye escrituras anidadas). */
export function enMayuscula(modelo: string, data: unknown): unknown {
  if (Array.isArray(data)) return data.map((d) => enMayuscula(modelo, d));
  if (!data || typeof data !== "object") return data;
  const campos = CAMPOS_EN_MAYUSCULA[modelo];
  const rel = RELACIONES[modelo] ?? {};
  const r: Record<string, unknown> = { ...(data as Record<string, unknown>) };
  for (const [k, v] of Object.entries(r)) {
    if (campos?.includes(k)) r[k] = valor(v);
    else if (modelo === "Item" && k === "datosTecnicos") r[k] = fichaEnMayuscula(v);
    else if (rel[k] && v && typeof v === "object") {
      const anidado = { ...(v as Record<string, unknown>) };
      for (const op of ["create", "createMany"] as const) {
        if (op === "createMany" && anidado.createMany) {
          const cm = anidado.createMany as { data: unknown };
          anidado.createMany = { ...cm, data: enMayuscula(rel[k], cm.data) };
        } else if (op === "create" && anidado.create) {
          anidado.create = enMayuscula(rel[k], anidado.create);
        }
      }
      r[k] = anidado;
    }
  }
  return r;
}
