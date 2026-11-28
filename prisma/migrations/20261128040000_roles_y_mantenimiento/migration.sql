-- El supervisor es también almacenista y administrador: se unifican los roles.
UPDATE "Usuario" SET "rol" = 'SUPERVISOR' WHERE "rol" IN ('ADMIN', 'ALMACENISTA');

-- CreateEnum
CREATE TYPE "TipoMantenimiento" AS ENUM ('PREVENTIVO', 'CORRECTIVO');

-- AlterEnum
ALTER TYPE "Linea" ADD VALUE 'AW';

-- AlterEnum
BEGIN;
CREATE TYPE "Rol_new" AS ENUM ('SUPERVISOR', 'DIRECTOR', 'CONSULTA');
ALTER TABLE "Usuario" ALTER COLUMN "rol" TYPE "Rol_new" USING ("rol"::text::"Rol_new");
ALTER TYPE "Rol" RENAME TO "Rol_old";
ALTER TYPE "Rol_new" RENAME TO "Rol";
DROP TYPE "public"."Rol_old";
COMMIT;

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoDocumento" ADD VALUE 'MANIFIESTO_IMPORTACION';
ALTER TYPE "TipoDocumento" ADD VALUE 'SOPORTE_MANTENIMIENTO';
ALTER TYPE "TipoDocumento" ADD VALUE 'HOJA_DE_VIDA';

-- AlterTable
ALTER TABLE "Documento" ADD COLUMN     "numero" TEXT,
ADD COLUMN     "ordenMantenimientoId" TEXT;

-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "nombre" TEXT;

-- AlterTable
ALTER TABLE "OrdenMantenimiento" DROP COLUMN "cerrada",
DROP COLUMN "costo",
ADD COLUMN     "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "insumos" TEXT,
ADD COLUMN     "lugar" TEXT,
DROP COLUMN "tipo",
ADD COLUMN     "tipo" "TipoMantenimiento" NOT NULL,
ALTER COLUMN "fecha" DROP DEFAULT,
ALTER COLUMN "fecha" SET DATA TYPE DATE;

-- AlterTable
ALTER TABLE "PlanMantenimiento" DROP COLUMN "frecuenciaDias",
ADD COLUMN     "frecuenciaHoras" INTEGER,
ADD COLUMN     "frecuenciaMeses" INTEGER,
ADD COLUMN     "frecuenciaTexto" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "OrdenMantenimiento_itemId_fecha_idx" ON "OrdenMantenimiento"("itemId", "fecha");

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_ordenMantenimientoId_fkey" FOREIGN KEY ("ordenMantenimientoId") REFERENCES "OrdenMantenimiento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

