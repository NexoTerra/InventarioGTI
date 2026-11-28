-- CreateEnum
CREATE TYPE "TipoControl" AS ENUM ('ACTIVO_MAYOR', 'HERRAMIENTA_CORTE', 'HERRAMIENTA_MANUAL', 'SARTA', 'INSUMO', 'REPUESTO');

-- CreateEnum
CREATE TYPE "TipoCorte" AS ENUM ('BROCA', 'ZAPATA', 'ESCARIADOR');

-- CreateEnum
CREATE TYPE "TipoActivo" AS ENUM ('TALADRO', 'TRIPODE', 'MOTOBOMBA', 'EQUIPO_MANUAL', 'OTRO');

-- CreateEnum
CREATE TYPE "Linea" AS ENUM ('AQ', 'BQ', 'NQ', 'HQ', 'PQ');

-- CreateEnum
CREATE TYPE "EstadoItem" AS ENUM ('DISPONIBLE', 'ASIGNADO', 'EN_MANTENIMIENTO', 'EN_TRANSITO', 'FUERA_DE_SERVICIO', 'BAJA_PENDIENTE_VENTA', 'VENDIDO_CHATARRA');

-- CreateEnum
CREATE TYPE "TipoUbicacion" AS ENUM ('BODEGA', 'PROYECTO', 'TALADRO', 'TALLER', 'TRANSITO', 'BAJA', 'EXTERNA');

-- CreateEnum
CREATE TYPE "TipoMovimiento" AS ENUM ('ENTRADA_COMPRA', 'DESPACHO', 'DESPACHO_DIRECTO', 'TRASLADO', 'DEVOLUCION', 'CONSUMO', 'BAJA', 'VENTA_CHATARRA', 'AJUSTE');

-- CreateEnum
CREATE TYPE "EstadoMovimiento" AS ENUM ('PENDIENTE_CONFIRMACION', 'CONFIRMADO', 'ANULADO');

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'SUPERVISOR', 'ALMACENISTA', 'DIRECTOR', 'CONSULTA');

-- CreateEnum
CREATE TYPE "Confianza" AS ENUM ('CONOCIDO', 'ESTIMADO', 'DESCONOCIDO');

-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('FICHA_TECNICA', 'PLAN_MANTENIMIENTO', 'MANUAL', 'FACTURA', 'CERTIFICADO', 'POLIZA', 'ACTA_BAJA', 'ACTA_VENTA_CHATARRA', 'REMISION', 'FOTO', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoNotificacion" AS ENUM ('PENDIENTE', 'ENVIADA', 'ERROR');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Proveedor" (
    "id" TEXT NOT NULL,
    "nit" TEXT,
    "nombre" TEXT NOT NULL,
    "contacto" TEXT,
    "telefono" TEXT,
    "email" TEXT,

    CONSTRAINT "Proveedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Proyecto" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "cliente" TEXT,
    "municipio" TEXT,
    "fechaInicio" TIMESTAMP(3),
    "fechaFin" TIMESTAMP(3),
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Proyecto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ubicacion" (
    "id" TEXT NOT NULL,
    "tipo" "TipoUbicacion" NOT NULL,
    "nombre" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "proyectoId" TEXT,
    "taladroId" TEXT,

    CONSTRAINT "Ubicacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Articulo" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "tipoControl" "TipoControl" NOT NULL,
    "serializado" BOOLEAN NOT NULL,
    "tipoActivo" "TipoActivo",
    "tipoCorte" "TipoCorte",
    "linea" "Linea",
    "unidad" TEXT NOT NULL DEFAULT 'UND',
    "stockMinimo" DECIMAL(14,3),
    "costoReferencia" DECIMAL(14,2),
    "descripcion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Articulo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Item" (
    "id" TEXT NOT NULL,
    "articuloId" TEXT NOT NULL,
    "codigoInterno" TEXT NOT NULL,
    "serialFabricante" TEXT,
    "marca" TEXT,
    "modelo" TEXT,
    "anioFabricacion" INTEGER,
    "tipoCorte" "TipoCorte",
    "linea" "Linea",
    "lineasHabilitadas" "Linea"[],
    "estado" "EstadoItem" NOT NULL DEFAULT 'DISPONIBLE',
    "ubicacionId" TEXT NOT NULL,
    "datosTecnicos" JSONB NOT NULL DEFAULT '{}',
    "completitudPct" INTEGER NOT NULL DEFAULT 0,
    "costoAdquisicion" DECIMAL(14,2),
    "fechaIngreso" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recibidoEnBodega" BOOLEAN NOT NULL DEFAULT true,
    "notas" TEXT,

    CONSTRAINT "Item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Saldo" (
    "articuloId" TEXT NOT NULL,
    "ubicacionId" TEXT NOT NULL,
    "cantidad" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Saldo_pkey" PRIMARY KEY ("articuloId","ubicacionId")
);

-- CreateTable
CREATE TABLE "Movimiento" (
    "id" TEXT NOT NULL,
    "consecutivo" SERIAL NOT NULL,
    "tipo" "TipoMovimiento" NOT NULL,
    "estado" "EstadoMovimiento" NOT NULL DEFAULT 'CONFIRMADO',
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "origenId" TEXT,
    "destinoId" TEXT,
    "proyectoId" TEXT,
    "proveedorId" TEXT,
    "registradoPorId" TEXT NOT NULL,
    "numeroFactura" TEXT,
    "valorVenta" DECIMAL(14,2),
    "observaciones" TEXT,
    "tokenConfirmacion" TEXT,
    "tokenExpiraEn" TIMESTAMP(3),
    "confirmadoPorNombre" TEXT,
    "confirmadoEn" TIMESTAMP(3),
    "ordenMantenimientoId" TEXT,

    CONSTRAINT "Movimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimientoLinea" (
    "id" TEXT NOT NULL,
    "movimientoId" TEXT NOT NULL,
    "articuloId" TEXT NOT NULL,
    "itemId" TEXT,
    "cantidad" DECIMAL(14,3) NOT NULL,
    "costoUnitario" DECIMAL(14,2),
    "itemRetiradoId" TEXT,
    "datosItem" JSONB,
    "observacion" TEXT,

    CONSTRAINT "MovimientoLinea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanMantenimiento" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "actividad" TEXT NOT NULL,
    "frecuenciaDias" INTEGER,
    "alTerminarProyecto" BOOLEAN NOT NULL DEFAULT false,
    "ultimaEjecucion" TIMESTAMP(3),
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "PlanMantenimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrdenMantenimiento" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "descripcion" TEXT NOT NULL,
    "responsable" TEXT,
    "costo" DECIMAL(14,2),
    "cerrada" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "OrdenMantenimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Documento" (
    "id" TEXT NOT NULL,
    "tipo" "TipoDocumento" NOT NULL,
    "titulo" TEXT NOT NULL,
    "archivoUrl" TEXT NOT NULL,
    "nombreArchivo" TEXT NOT NULL,
    "mime" TEXT,
    "tamanoBytes" INTEGER,
    "version" INTEGER NOT NULL DEFAULT 1,
    "fechaEmision" TIMESTAMP(3),
    "fechaVencimiento" TIMESTAMP(3),
    "itemId" TEXT,
    "articuloId" TEXT,
    "movimientoId" TEXT,
    "proveedorId" TEXT,
    "subidoPorId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Documento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notificacion" (
    "id" TEXT NOT NULL,
    "destinatario" TEXT NOT NULL,
    "asunto" TEXT NOT NULL,
    "cuerpo" TEXT NOT NULL,
    "estado" "EstadoNotificacion" NOT NULL DEFAULT 'PENDIENTE',
    "movimientoId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enviadoEn" TIMESTAMP(3),
    "error" TEXT,

    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Auditoria" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidadId" TEXT NOT NULL,
    "datos" JSONB,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Proveedor_nit_key" ON "Proveedor"("nit");

-- CreateIndex
CREATE UNIQUE INDEX "Proyecto_codigo_key" ON "Proyecto"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Ubicacion_taladroId_key" ON "Ubicacion"("taladroId");

-- CreateIndex
CREATE INDEX "Ubicacion_tipo_idx" ON "Ubicacion"("tipo");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_nombre_key" ON "Categoria"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Articulo_codigo_key" ON "Articulo"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Item_codigoInterno_key" ON "Item"("codigoInterno");

-- CreateIndex
CREATE INDEX "Item_ubicacionId_tipoCorte_linea_idx" ON "Item"("ubicacionId", "tipoCorte", "linea");

-- CreateIndex
CREATE UNIQUE INDEX "Movimiento_consecutivo_key" ON "Movimiento"("consecutivo");

-- CreateIndex
CREATE UNIQUE INDEX "Movimiento_tokenConfirmacion_key" ON "Movimiento"("tokenConfirmacion");

-- CreateIndex
CREATE INDEX "Movimiento_tipo_fecha_idx" ON "Movimiento"("tipo", "fecha");

-- CreateIndex
CREATE INDEX "Documento_fechaVencimiento_idx" ON "Documento"("fechaVencimiento");

-- CreateIndex
CREATE INDEX "Auditoria_entidad_entidadId_idx" ON "Auditoria"("entidad", "entidadId");

-- AddForeignKey
ALTER TABLE "Ubicacion" ADD CONSTRAINT "Ubicacion_proyectoId_fkey" FOREIGN KEY ("proyectoId") REFERENCES "Proyecto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ubicacion" ADD CONSTRAINT "Ubicacion_taladroId_fkey" FOREIGN KEY ("taladroId") REFERENCES "Item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Articulo" ADD CONSTRAINT "Articulo_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Saldo" ADD CONSTRAINT "Saldo_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Saldo" ADD CONSTRAINT "Saldo_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_origenId_fkey" FOREIGN KEY ("origenId") REFERENCES "Ubicacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_destinoId_fkey" FOREIGN KEY ("destinoId") REFERENCES "Ubicacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_proyectoId_fkey" FOREIGN KEY ("proyectoId") REFERENCES "Proyecto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_proveedorId_fkey" FOREIGN KEY ("proveedorId") REFERENCES "Proveedor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_ordenMantenimientoId_fkey" FOREIGN KEY ("ordenMantenimientoId") REFERENCES "OrdenMantenimiento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoLinea" ADD CONSTRAINT "MovimientoLinea_movimientoId_fkey" FOREIGN KEY ("movimientoId") REFERENCES "Movimiento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoLinea" ADD CONSTRAINT "MovimientoLinea_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoLinea" ADD CONSTRAINT "MovimientoLinea_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoLinea" ADD CONSTRAINT "MovimientoLinea_itemRetiradoId_fkey" FOREIGN KEY ("itemRetiradoId") REFERENCES "Item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanMantenimiento" ADD CONSTRAINT "PlanMantenimiento_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdenMantenimiento" ADD CONSTRAINT "OrdenMantenimiento_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_movimientoId_fkey" FOREIGN KEY ("movimientoId") REFERENCES "Movimiento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_proveedorId_fkey" FOREIGN KEY ("proveedorId") REFERENCES "Proveedor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_subidoPorId_fkey" FOREIGN KEY ("subidoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_movimientoId_fkey" FOREIGN KEY ("movimientoId") REFERENCES "Movimiento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Auditoria" ADD CONSTRAINT "Auditoria_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ═══════════════════════════════════════════════════════════════════════
-- Reglas de negocio garantizadas por la base de datos
-- ═══════════════════════════════════════════════════════════════════════

-- Ninguna existencia puede quedar negativa.
ALTER TABLE "Saldo" ADD CONSTRAINT "saldo_no_negativo" CHECK ("cantidad" >= 0);

-- Una ubicación de tipo TALADRO debe apuntar a su taladro.
ALTER TABLE "Ubicacion" ADD CONSTRAINT "ubicacion_taladro_coherente"
  CHECK (("tipo" = 'TALADRO') = ("taladroId" IS NOT NULL));

-- REGLA DE ORO: un taladro no puede tener más de 2 brocas, 2 zapatas ni 2 escariadores
-- por línea (diámetro), y solo puede recibir herramienta de las líneas que tiene habilitadas.
CREATE OR REPLACE FUNCTION validar_regla_de_oro() RETURNS trigger AS $$
DECLARE
  v_taladro TEXT;
  v_codigo  TEXT;
  v_lineas  "Linea"[];
  v_count   INT;
BEGIN
  IF NEW."tipoCorte" IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT "taladroId" INTO v_taladro
    FROM "Ubicacion" WHERE "id" = NEW."ubicacionId" AND "tipo" = 'TALADRO';
  IF v_taladro IS NULL THEN
    RETURN NEW; -- no está en un taladro (bodega, baja, tránsito...)
  END IF;

  -- Bloquea la fila del taladro: serializa asignaciones concurrentes al mismo taladro.
  SELECT "codigoInterno", "lineasHabilitadas" INTO v_codigo, v_lineas
    FROM "Item" WHERE "id" = v_taladro FOR UPDATE;

  IF NEW."linea" IS NULL OR NOT (NEW."linea" = ANY (v_lineas)) THEN
    RAISE EXCEPTION 'LINEA_NO_HABILITADA: el taladro % no trabaja la línea %', v_codigo, NEW."linea"
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_count
    FROM "Item"
   WHERE "ubicacionId" = NEW."ubicacionId"
     AND "tipoCorte" = NEW."tipoCorte"
     AND "linea" = NEW."linea"
     AND "id" <> NEW."id";

  IF v_count >= 2 THEN
    RAISE EXCEPTION 'REGLA_DE_ORO: el taladro % ya tiene 2 % de línea %; debe entregar una para darla de baja',
      v_codigo, NEW."tipoCorte", NEW."linea"
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_regla_de_oro"
  BEFORE INSERT OR UPDATE OF "ubicacionId", "tipoCorte", "linea" ON "Item"
  FOR EACH ROW EXECUTE FUNCTION validar_regla_de_oro();
