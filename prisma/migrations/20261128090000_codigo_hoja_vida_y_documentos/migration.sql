-- AlterEnum


ALTER TYPE "TipoDocumento" ADD VALUE 'PREOPERACIONAL';
ALTER TYPE "TipoDocumento" ADD VALUE 'DOCUMENTO_LEGAL';

-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "codigoHojaVida" TEXT;

