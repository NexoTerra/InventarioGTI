/**
 * Genera una contraseña temporal para un usuario (por ejemplo, si el administrador quedó sin acceso).
 *   npm run usuarios:restablecer -- correo@empresa.com
 */
import { prisma } from "../src/lib/db";
import { asignarClaveTemporal } from "../src/lib/claves";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Indique el correo: npm run usuarios:restablecer -- correo@empresa.com");
  const u = await prisma.usuario.findUniqueOrThrow({ where: { email } });
  console.log(`Contraseña temporal de ${u.email}: ${await asignarClaveTemporal(u.id)}`);
}

main().finally(() => prisma.$disconnect());
