-- Todo lo registrado en el inventario queda en MAYÚSCULAS (la app aplica la misma regla a lo nuevo).
UPDATE "Proveedor" SET "nit" = UPPER("nit"), "nombre" = UPPER("nombre"), "contacto" = UPPER("contacto");
UPDATE "Proyecto" SET "codigo" = UPPER("codigo"), "nombre" = UPPER("nombre"), "cliente" = UPPER("cliente"), "municipio" = UPPER("municipio");
UPDATE "Ubicacion" SET "nombre" = UPPER("nombre");
UPDATE "Categoria" SET "nombre" = UPPER("nombre");
UPDATE "Articulo" SET "codigo" = UPPER("codigo"), "nombre" = UPPER("nombre"), "descripcion" = UPPER("descripcion"), "unidad" = UPPER("unidad");
UPDATE "Item" SET "codigoInterno" = UPPER("codigoInterno"), "nombre" = UPPER("nombre"), "codigoHojaVida" = UPPER("codigoHojaVida"), "serialFabricante" = UPPER("serialFabricante"), "marca" = UPPER("marca"), "modelo" = UPPER("modelo"), "notas" = UPPER("notas");
UPDATE "Movimiento" SET "numeroFactura" = UPPER("numeroFactura"), "observaciones" = UPPER("observaciones"), "numeroSalida" = UPPER("numeroSalida"), "responsableRecibe" = UPPER("responsableRecibe"), "confirmadoPorNombre" = UPPER("confirmadoPorNombre");
UPDATE "MovimientoLinea" SET "observacion" = UPPER("observacion");
UPDATE "PlanMantenimiento" SET "actividad" = UPPER("actividad"), "frecuenciaTexto" = UPPER("frecuenciaTexto");
UPDATE "OrdenMantenimiento" SET "descripcion" = UPPER("descripcion"), "lugar" = UPPER("lugar"), "insumos" = UPPER("insumos"), "responsable" = UPPER("responsable");
UPDATE "Documento" SET "titulo" = UPPER("titulo"), "numero" = UPPER("numero");

-- Valores de texto de las fichas técnicas: { clave: { valor, confianza } }
UPDATE "Item" SET "datosTecnicos" = (
  SELECT jsonb_object_agg(e.k, CASE WHEN jsonb_typeof(e.v) = 'object' AND jsonb_typeof(e.v->'valor') = 'string'
    THEN jsonb_set(e.v, '{valor}', to_jsonb(UPPER(e.v->>'valor'))) ELSE e.v END)
  FROM jsonb_each("datosTecnicos") AS e(k, v)
)
WHERE jsonb_typeof("datosTecnicos") = 'object' AND "datosTecnicos" <> '{}'::jsonb;