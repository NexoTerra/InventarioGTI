import Link from "next/link";
import { verificaciones } from "@/lib/inventario/verificacion";
import { Etiqueta, Tarjeta, Titulo } from "@/components/ui";
import { BotonImprimir } from "@/components/boton-imprimir";

const PASOS: { titulo: string; pasos: string[] }[] = [
  {
    titulo: "1. Entrar",
    pasos: [
      "Abra https://inventario.nexoterra.co (o el acceso directo InventarioGTI.exe del escritorio). En el celular: ábralo en Chrome → «Agregar a pantalla principal».",
      "Ingrese con su correo y contraseña. La primera vez el sistema le pide cambiar la contraseña temporal.",
      "Roles: SUPERVISOR registra movimientos; ADMINISTRADOR gestiona usuarios, proyectos y bodegas; DIRECTOR y CONSULTA solo consultan.",
    ],
  },
  {
    titulo: "2. Registrar una entrada (compra o inventario inicial)",
    pasos: [
      "Registrar movimiento → Entrada. Elija la bodega y el proveedor (o escriba uno nuevo) y el número de factura.",
      "Agregue cada artículo con su cantidad. Brocas y zapatas piden el serial de fábrica (uno por línea; sirve la pistola lectora).",
      "Adjunte la factura (PDF o foto) y guarde. Todo queda en MAYÚSCULAS automáticamente.",
    ],
  },
  {
    titulo: "3. Despachar a un taladro u obra",
    pasos: [
      "Registrar movimiento → Despacho. Origen: bodega. Destino: el taladro o la obra.",
      "Agregue artículos y unidades. Regla de oro: máximo 2 brocas, 2 zapatas y 2 escariadores por línea en cada taladro.",
      "Al guardar aparece «Ver e imprimir la remisión con QR»: imprímala y que firme quien recibe. El director recibe aviso.",
    ],
  },
  {
    titulo: "4. Traslados, devoluciones, consumos y bajas",
    pasos: [
      "Traslado: entre taladros, obras o bodegas. Devolución: de campo a bodega.",
      "Consumo: lo que se gasta en obra (aditivos, grasas, cemento).",
      "Baja: herramienta dañada; indique el motivo. Queda como chatarra pendiente de venta (menú Chatarra).",
    ],
  },
  {
    titulo: "5. Etiquetas QR y pistola lectora",
    pasos: [
      "Menú Etiquetas QR → elija ubicación o categoría → Imprimir. Cada etiqueta (62 × 40 mm) trae QR y código de barras.",
      "Pegue la etiqueta en la herramienta o en el estante del artículo.",
      "Celular: escanee el QR con la cámara y se abre la ficha. Computador: conecte una pistola USB (modo teclado, sufijo Enter, que lea Code 128 y QR) y escanee en cualquier pantalla: abre el elemento o la remisión.",
      "Configure la pistola con distribución de teclado «Español/Latinoamérica» (viene en el manual como código para escanear).",
    ],
  },
  {
    titulo: "6. Consultar",
    pasos: [
      "Caja «Buscar o escanear código» (tecla /): busca por código, nombre, serial, salida, factura u obra.",
      "Existencias: filtre, ordene y toque un artículo para ver dónde está, su kárdex y su QR.",
      "Taladros y trípodes → Ver dotación: todo lo que lleva cada equipo, imprimible como lista de chequeo.",
      "Movimientos: el kárdex completo; cada movimiento tiene su remisión con QR.",
    ],
  },
];

export default async function Guia() {
  const lista = await verificaciones();
  const total = lista.reduce((n, v) => n + v.pendientes, 0);
  return (
    <>
      <Titulo sub="Paso a paso para usar InventarioGTI y lista viva de lo que falta verificar." acciones={<BotonImprimir texto="Imprimir guía" />}>
        Guía de uso
      </Titulo>
      <div className="grid gap-4">
        {PASOS.map((s) => (
          <Tarjeta key={s.titulo} titulo={s.titulo}>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm">
              {s.pasos.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
          </Tarjeta>
        ))}
        <Tarjeta titulo={<>Pendientes por verificar <Etiqueta tono={total ? "ambar" : "verde"}>{total}</Etiqueta></>}>
          <p className="mb-3 text-sm text-tenue">
            Parte de la información se cargó de actas en papel y hojas de vida antiguas y debe confirmarse en campo. Esta lista se actualiza sola.
          </p>
          <ul className="divide-y divide-borde">
            {lista.map((v) => (
              <li key={v.clave} className="py-3 text-sm">
                <details open={v.pendientes > 0}>
                  <summary className="flex cursor-pointer items-center gap-2 font-medium">
                    <Etiqueta tono={v.pendientes ? "ambar" : "verde"}>{v.pendientes ? v.pendientes : "OK"}</Etiqueta>
                    {v.titulo}
                  </summary>
                  <p className="mt-1 text-tenue">{v.porque}</p>
                  <p className="mt-1"><strong>Cómo:</strong> {v.como}</p>
                  {v.ejemplos.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {v.ejemplos.map((e) => (
                        <li key={e.texto} className="rounded bg-lienzo px-2 py-0.5 text-xs">
                          {e.href ? <Link href={e.href} className="text-marca hover:underline">{e.texto}</Link> : e.texto}
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              </li>
            ))}
          </ul>
        </Tarjeta>
      </div>
    </>
  );
}
