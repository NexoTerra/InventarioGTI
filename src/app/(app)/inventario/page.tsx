import Link from "next/link";
import { existenciasPorCantidad } from "@/lib/inventario/consultas";
import { Cifra, Tarjeta, Titulo, Vacio, fmt } from "@/components/ui";
import { Icono } from "@/components/iconos";
import { TablaExistencias, type FilaExistencia } from "./tabla-existencias";

export default async function Inventario() {
  const filas = await existenciasPorCantidad();
  const datos: FilaExistencia[] = filas.map((f) => ({
    id: f.articulo.id,
    codigo: f.articulo.codigo,
    nombre: f.articulo.nombre,
    categoria: f.articulo.categoria.nombre,
    unidad: f.articulo.unidad,
    enBodega: f.enBodega,
    total: f.total,
    minimo: f.articulo.stockMinimo === null ? null : Number(f.articulo.stockMinimo),
    bajoMinimo: f.bajoMinimo,
    ubicaciones: f.ubicaciones.map((u) => ({ nombre: u.nombre, cantidad: u.cantidad })),
  }));
  const conStock = datos.filter((d) => d.total > 0);
  const enBodega = datos.reduce((n, d) => n + d.enBodega, 0);
  const total = datos.reduce((n, d) => n + d.total, 0);
  const bajo = datos.filter((d) => d.bajoMinimo).length;

  return (
    <>
      <Titulo
        sub="Tubería, insumos, herramienta manual y repuestos (control por cantidad). Las existencias solo cambian con movimientos. Toque un artículo para ver dónde está, su kárdex y su QR."
        acciones={
          <Link
            href="/etiquetas"
            className="inline-flex items-center gap-2 rounded-lg border border-borde-fuerte bg-superficie px-3 py-2 text-sm font-medium hover:bg-lienzo"
          >
            <Icono nombre="qr" className="h-4 w-4" />
            Etiquetas QR
          </Link>
        }
      >
        Existencias
      </Titulo>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Cifra etiqueta="Artículos con existencia" valor={fmt(conStock.length)} detalle={`de ${fmt(datos.length)} en catálogo`} />
        <Cifra etiqueta="Unidades en bodega" valor={fmt(enBodega)} />
        <Cifra etiqueta="Unidades en campo" valor={fmt(total - enBodega)} />
        <Cifra etiqueta="Bajo el mínimo" valor={<span className={bajo ? "text-red-700" : ""}>{fmt(bajo)}</span>} detalle={bajo ? "Revise y compre" : "Todo en orden"} />
      </div>
      <Tarjeta>{datos.length === 0 ? <Vacio>No hay artículos por cantidad</Vacio> : <TablaExistencias filas={datos} />}</Tarjeta>
    </>
  );
}
