import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { enMayuscula } from "@/lib/mayusculas";
import { codigoDesdeLectura, codigoMovimiento, consecutivoDeCodigo } from "@/lib/codigos";
import { resolverCodigo } from "@/lib/inventario/busqueda";
import { escenario, limpiarDB } from "./helpers";

beforeEach(limpiarDB);

describe("Todo el inventario en MAYÚSCULAS", () => {
  it("convierte los campos del inventario, también en escrituras anidadas, y no toca correos", () => {
    expect(enMayuscula("Articulo", { nombre: "llave de tubo 36\"", codigo: "hm-1", stockMinimo: 2 })).toEqual({ nombre: 'LLAVE DE TUBO 36"', codigo: "HM-1", stockMinimo: 2 });
    expect(enMayuscula("Movimiento", { observaciones: "entrega en obra", lineas: { create: [{ observacion: "con daño" }] } })).toEqual({
      observaciones: "ENTREGA EN OBRA",
      lineas: { create: [{ observacion: "CON DAÑO" }] },
    });
    expect(enMayuscula("Item", { datosTecnicos: { motor: { valor: "hidráulico", confianza: "CONOCIDO" } } })).toEqual({
      datosTecnicos: { motor: { valor: "HIDRÁULICO", confianza: "CONOCIDO" } },
    });
    expect(enMayuscula("Usuario", { email: "ana@gti.test" })).toEqual({ email: "ana@gti.test" });
  });

  it("lo que se guarda en la base queda en mayúsculas aunque se escriba en minúsculas", async () => {
    await escenario();
    const p = await prisma.proveedor.create({ data: { nombre: "ferretería el tornillo" } });
    expect(p.nombre).toBe("FERRETERÍA EL TORNILLO");
    const act = await prisma.proveedor.update({ where: { id: p.id }, data: { contacto: { set: "josé pérez" } } });
    expect(act.contacto).toBe("JOSÉ PÉREZ");
  });
});

describe("Códigos QR y pistola lectora", () => {
  it("entiende el enlace del QR, el código solo y el de movimiento", () => {
    expect(codigoDesdeLectura("https://inventario.nexoterra.co/q/BRO-NQ-0001")).toBe("BRO-NQ-0001");
    expect(codigoDesdeLectura("  bro-nq-0001 ")).toBe("BRO-NQ-0001");
    expect(codigoDesdeLectura("BRO'NQ'0001")).toBe("BRO-NQ-0001"); // pistola con distribución de teclado distinta
    expect(codigoMovimiento(12)).toBe("MOV-000012");
    expect(consecutivoDeCodigo("mov-000012")).toBe(12);
    expect(consecutivoDeCodigo("BRO-NQ-0001")).toBeNull();
  });

  it("resuelve cada código a su pantalla", async () => {
    const e = await escenario();
    expect(await resolverCodigo(e.bentonita.codigo.toLowerCase())).toBe(`/articulos/${e.bentonita.id}`);
    expect(await resolverCodigo(`https://x/q/${e.tal01.codigoInterno}`)).toBe(`/equipos/${e.tal01.id}`);
    expect(await resolverCodigo("NO-EXISTE-123")).toBeNull();
  });
});
