-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "bloqueadoHasta" TIMESTAMP(3),
ADD COLUMN     "claveHash" TEXT,
ADD COLUMN     "debeCambiarClave" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "intentosFallidos" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ultimoIngreso" TIMESTAMP(3),
ADD COLUMN     "versionSesion" INTEGER NOT NULL DEFAULT 0;

