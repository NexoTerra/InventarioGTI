import { leerArchivo } from "@/lib/archivos";
import { prisma } from "@/lib/db";

// TODO(autenticación): restringir a usuarios con sesión cuando se agregue el inicio de sesión.
export async function GET(_req: Request, { params }: { params: Promise<{ clave: string[] }> }) {
  const { clave } = await params;
  const ruta = clave.join("/");
  const doc = await prisma.documento.findFirst({ where: { archivoUrl: `/api/archivos/${ruta}` } });
  if (!doc) return new Response("No encontrado", { status: 404 });
  const datos = await leerArchivo(ruta);
  return new Response(new Uint8Array(datos), {
    headers: {
      "Content-Type": doc.mime ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="${doc.nombreArchivo.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(doc.nombreArchivo)}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
