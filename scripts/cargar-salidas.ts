/**
 * Carga las Salidas Grupales en papel (prisma/datos/salidas-2026/*.json) como inventario por taladro.
 * Uso:  npm run inventario:cargar-salidas            → carga lo que falte
 *       npm run inventario:cargar-salidas -- --revisar → solo valida las actas, no escribe nada
 * Es seguro repetirlo: las actas ya cargadas se saltan.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "@/lib/db";
import { cargarSalidaHistorica, clasificar, validarActa, type SalidaActa } from "@/lib/inventario/salidas-historicas";

const CARPETA = join(process.cwd(), "prisma", "datos", "salidas-2026");

async function main() {
  const soloRevisar = process.argv.includes("--revisar");
  const actas: SalidaActa[] = readdirSync(CARPETA)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(CARPETA, f), "utf8")) as SalidaActa)
    .sort((a, b) => a.fechaSalida.localeCompare(b.fechaSalida) || a.numero.localeCompare(b.numero, "es", { numeric: true }));

  for (const a of actas) {
    validarActa(a);
    a.items.forEach(([c, d]) => clasificar(c, d));
  }
  console.log(`${actas.length} actas válidas (${actas.reduce((n, a) => n + a.totalDeclarado, 0)} unidades).`);
  if (soloRevisar) return;

  const supervisor = await prisma.usuario.findFirst({ where: { rol: "SUPERVISOR", activo: true }, orderBy: { creadoEn: "asc" } });
  if (!supervisor) throw new Error("No hay un usuario SUPERVISOR activo: las cargas quedan a su nombre.");

  for (const a of actas) {
    const r = await cargarSalidaHistorica(supervisor.id, a);
    console.log(`${r.cargada ? "Cargada " : "Omitida "} ${r.numero.padEnd(5)} ${r.equipo.padEnd(10)} ${String(r.lineas).padStart(3)} renglones, ${String(r.unidades).padStart(3)} unidades`);
    for (const av of r.avisos) console.log(`          · ${av}`);
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
