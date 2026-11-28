/**
 * Almacenamiento de archivos (fotos, fichas técnicas, facturas...).
 * En desarrollo se guarda en disco (carpeta `storage/`). En producción se cambia
 * esta implementación por un almacenamiento en la nube (ej. Cloudflare R2 / S3).
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { ErrorNegocio } from "@/lib/inventario/errores";

export type ArchivoSubido = { nombre: string; mime: string; contenido: Buffer | Uint8Array };
export type ArchivoGuardado = { clave: string; url: string; nombreArchivo: string; mime: string; tamanoBytes: number };

export const TAMANO_MAXIMO = 15 * 1024 * 1024;
const MIMES_PERMITIDOS = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf|application\/vnd\.openxmlformats-officedocument\..+|application\/vnd\.ms-excel|application\/msword)$/;

const raiz = () => path.resolve(process.env.STORAGE_DIR ?? "storage");

export async function guardarArchivo(f: ArchivoSubido): Promise<ArchivoGuardado> {
  if (!MIMES_PERMITIDOS.test(f.mime)) throw new ErrorNegocio("DATOS_INVALIDOS", `Tipo de archivo no permitido: ${f.mime}`);
  if (f.contenido.byteLength === 0) throw new ErrorNegocio("DATOS_INVALIDOS", `El archivo ${f.nombre} está vacío`);
  if (f.contenido.byteLength > TAMANO_MAXIMO) throw new ErrorNegocio("DATOS_INVALIDOS", `El archivo ${f.nombre} supera 15 MB`);
  const ext = path.extname(f.nombre).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 8);
  const ahora = new Date();
  const clave = `${ahora.getFullYear()}/${String(ahora.getMonth() + 1).padStart(2, "0")}/${randomUUID()}${ext}`;
  const destino = path.join(raiz(), clave);
  await mkdir(path.dirname(destino), { recursive: true });
  await writeFile(destino, f.contenido);
  return { clave, url: `/api/archivos/${clave}`, nombreArchivo: f.nombre, mime: f.mime, tamanoBytes: f.contenido.byteLength };
}

export async function leerArchivo(clave: string): Promise<Buffer> {
  const ruta = path.resolve(raiz(), clave);
  if (!ruta.startsWith(raiz() + path.sep)) throw new ErrorNegocio("DATOS_INVALIDOS", "Ruta inválida");
  return readFile(ruta);
}

export async function eliminarArchivo(clave: string) {
  const ruta = path.resolve(raiz(), clave);
  if (!ruta.startsWith(raiz() + path.sep)) return;
  await rm(ruta, { force: true });
}
