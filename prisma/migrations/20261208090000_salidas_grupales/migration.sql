-- Salidas grupales: documento de respaldo, quién recibe y retorno estimado.
ALTER TABLE "Movimiento" ADD COLUMN "numeroSalida" TEXT,
ADD COLUMN "responsableRecibe" TEXT,
ADD COLUMN "retornoEstimado" DATE;

CREATE UNIQUE INDEX "Movimiento_numeroSalida_key" ON "Movimiento"("numeroSalida");
