/**
 * Carga una carpeta de documentos de equipos a sus hojas de vida.
 *   npm run importar:documentos -- <carpeta> [<carpeta>...] [--simular] [--usuario correo@empresa.com]
 * Los archivos que no se reconocen se listan y no se cargan. Si un documento ya está cargado, se omite.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../src/lib/db";
import { subirDocumento } from "../src/lib/inventario/hoja-de-vida";
import { clasificarArchivo } from "../src/lib/inventario/importar-documentos";

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

async function archivos(dir: string): Promise<string[]> {
  const entradas = await readdir(dir, { withFileTypes: true });
  const r = await Promise.all(entradas.map((e) => (e.isDirectory() ? archivos(path.join(dir, e.name)) : [path.join(dir, e.name)])));
  return r.flat();
}

async function main() {
  const args = process.argv.slice(2);
  const carpetas = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--usuario");
  if (!carpetas.length) throw new Error("Indique la carpeta: npm run importar:documentos -- <carpeta> [<carpeta>...]");
  const simular = args.includes("--simular");
  const correo = args.includes("--usuario") ? args[args.indexOf("--usuario") + 1] : undefined;
  const usuario = await prisma.usuario.findFirstOrThrow({
    where: correo ? { email: correo.toLowerCase() } : { rol: { in: ["SUPERVISOR", "ADMIN"] }, activo: true },
  });

  const sinClasificar: string[] = [];
  let cargados = 0;
  let omitidos = 0;
  const rutas = (await Promise.all(carpetas.map(archivos))).flat().sort();
  for (const ruta of rutas) {
    const nombre = path.basename(ruta);
    const mime = MIME[path.extname(nombre).toLowerCase()];
    const c = clasificarArchivo(nombre);
    if (!c || !mime) {
      sinClasificar.push(nombre);
      continue;
    }
    const destinos = c.equipos.length ? c.equipos : [null];
    for (const codigo of destinos) {
      const item = codigo ? await prisma.item.findUnique({ where: { codigoInterno: codigo } }) : null;
      if (codigo && !item) {
        sinClasificar.push(`${nombre} (no existe el equipo ${codigo})`);
        continue;
      }
      const ya = await prisma.documento.findFirst({ where: { itemId: item?.id ?? null, tipo: c.tipo, nombreArchivo: nombre } });
      if (ya) {
        omitidos++;
        continue;
      }
      const orden =
        c.fechaMantenimiento && item
          ? await prisma.ordenMantenimiento.findFirst({ where: { itemId: item.id, fecha: new Date(c.fechaMantenimiento) } })
          : null;
      console.log(`${simular ? "[simulación] " : ""}${codigo ?? "general"} ← ${c.tipo}: ${c.titulo}${orden ? " (soporte del mantenimiento " + c.fechaMantenimiento + ")" : ""}`);
      if (simular) continue;
      await subirDocumento({
        usuarioId: usuario.id,
        archivo: { nombre, mime, contenido: await readFile(ruta) },
        tipo: c.tipo,
        titulo: c.titulo,
        numero: c.numero,
        fechaEmision: c.fechaEmision ? new Date(c.fechaEmision) : undefined,
        fechaVencimiento: c.fechaVencimiento ? new Date(c.fechaVencimiento) : undefined,
        itemId: item?.id,
        ordenMantenimientoId: orden?.id,
      });
      cargados++;
    }
  }
  console.log(`\n${cargados} documento(s) cargado(s), ${omitidos} ya existían.`);
  if (sinClasificar.length) console.log(`Sin cargar (no se reconoció el tipo o el equipo):\n  ${sinClasificar.join("\n  ")}`);
}

main().finally(() => prisma.$disconnect());
