import { barrasSvg, qrSvg } from "@/lib/etiquetas";

/** QR con el enlace al elemento (se escala al tamaño de su contenedor). */
export function Qr({ codigo, className = "h-24 w-24" }: { codigo: string; className?: string }) {
  return <div role="img" aria-label={`Código QR de ${codigo}`} className={`${className} [&>svg]:h-full [&>svg]:w-full`} dangerouslySetInnerHTML={{ __html: qrSvg(codigo) }} />;
}

/** Código de barras Code 128 (pistola lectora). */
export function Barras({ codigo, className = "h-8 w-full" }: { codigo: string; className?: string }) {
  return <div role="img" aria-label={`Código de barras de ${codigo}`} className={`${className} [&>svg]:h-full [&>svg]:w-full`} dangerouslySetInnerHTML={{ __html: barrasSvg(codigo) }} />;
}

/**
 * Etiqueta adhesiva de 62 × 40 mm: QR (celular) + código de barras (pistola) + texto legible.
 * Se imprime en hoja carta o en impresora de etiquetas.
 */
export function EtiquetaCodigo({ codigo, titulo, detalle }: { codigo: string; titulo: string; detalle?: string | null }) {
  return (
    <div className="etiqueta flex h-[40mm] w-[62mm] break-inside-avoid flex-col justify-between overflow-hidden rounded-md border border-borde bg-white p-[2.5mm] text-black print:rounded-none print:border-black/40">
      <div className="flex min-h-0 gap-[2.5mm]">
        <Qr codigo={codigo} className="h-[22mm] w-[22mm] shrink-0" />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-[7pt] font-semibold tracking-wide text-black/60">GEOTECH INGENIERÍA</div>
          <div className="mt-[0.5mm] break-all font-mono text-[10pt] font-bold">{codigo}</div>
          <div className="mt-[0.5mm] line-clamp-3 text-[7pt] uppercase">{titulo}</div>
          {detalle && <div className="mt-[0.5mm] truncate text-[6.5pt] text-black/60">{detalle}</div>}
        </div>
      </div>
      <Barras codigo={codigo} className="h-[9mm] w-full" />
    </div>
  );
}
