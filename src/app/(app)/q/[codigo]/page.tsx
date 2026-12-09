import { redirect } from "next/navigation";
import { resolverCodigo } from "@/lib/inventario/busqueda";

/**
 * Destino de todos los QR y de la pistola lectora: /q/CODIGO abre la pantalla del elemento,
 * del artículo o del movimiento. Si el código no existe, muestra la búsqueda con ese texto.
 */
export default async function ResolverCodigo({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const texto = decodeURIComponent(codigo);
  const ruta = await resolverCodigo(texto);
  redirect(ruta ?? `/buscar?q=${encodeURIComponent(texto)}&noEncontrado=1`);
}
