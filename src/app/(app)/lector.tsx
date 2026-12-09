"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { codigoDesdeLectura, rutaCodigo } from "@/lib/codigos";
import { Icono } from "@/components/iconos";

/** Una pistola lectora "teclea" muy rápido: menos de esto entre teclas se considera lectura. */
const MS_ENTRE_TECLAS = 40;

/**
 * Buscador global + soporte de pistola lectora de códigos de barras / QR.
 *  - Escribir o escanear en la caja y Enter abre el elemento (o la búsqueda si no hay coincidencia exacta).
 *  - Con el cursor fuera de cualquier campo, una lectura de pistola se detecta sola y abre el elemento.
 *  - Atajo: tecla «/» para ir a la caja.
 * Dentro de un formulario la pistola escribe en el campo enfocado (útil para seriales y códigos).
 */
export function Lector() {
  const router = useRouter();
  const caja = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const abrir = (texto: string) => {
    const codigo = codigoDesdeLectura(texto);
    if (!codigo) return;
    setAviso(`Abriendo ${codigo}…`);
    router.push(rutaCodigo(codigo));
    setTimeout(() => setAviso(null), 2500);
  };

  useEffect(() => {
    let buffer = "";
    let ultima = 0;
    const enCampo = (el: EventTarget | null) =>
      el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

    const alTeclear = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (enCampo(e.target)) return;
      if (e.key === "/" && !buffer) {
        e.preventDefault();
        caja.current?.focus();
        return;
      }
      const ahora = performance.now();
      if (ahora - ultima > 120) buffer = "";
      if (e.key === "Enter") {
        if (buffer.length >= 3 && ahora - ultima < 120) {
          e.preventDefault();
          abrir(buffer);
        }
        buffer = "";
        return;
      }
      if (e.key.length === 1) {
        // Solo acumula si llega en ráfaga (pistola) o es la primera tecla.
        if (buffer && ahora - ultima > MS_ENTRE_TECLAS) buffer = "";
        buffer += e.key;
        ultima = ahora;
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <form
      role="search"
      className="relative w-full max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        const v = caja.current?.value ?? "";
        if (v.trim()) abrir(v);
        if (caja.current) caja.current.value = "";
      }}
    >
      <label htmlFor="lector-global" className="sr-only">
        Buscar o escanear un código
      </label>
      <Icono nombre="escanear" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tenue" />
      <input
        id="lector-global"
        ref={caja}
        autoComplete="off"
        placeholder="Buscar o escanear código…"
        className="block w-full rounded-lg border border-borde bg-superficie py-2 pl-9 pr-10 text-sm uppercase shadow-suave placeholder:normal-case placeholder:text-tenue focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-borde px-1.5 text-[11px] text-tenue md:block">/</kbd>
      {aviso && (
        <p role="status" className="absolute left-0 top-full z-20 mt-1 rounded-md bg-tinta px-2.5 py-1 text-xs text-white shadow-suave">
          {aviso}
        </p>
      )}
    </form>
  );
}
