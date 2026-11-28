import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { actualizarFicha, documentosPorVencer, subirDocumento } from "@/lib/inventario/hoja-de-vida";
import { despachar } from "@/lib/inventario/movimientos";
import { comprarBrocas, escenario, foto, limpiarDB } from "./helpers";

let e: Awaited<ReturnType<typeof escenario>>;
beforeEach(async () => {
  await limpiarDB();
  e = await escenario();
});

const pdf = { nombre: "poliza.pdf", mime: "application/pdf", contenido: Buffer.from("%PDF-1.4") };

describe("Hoja de vida", () => {
  it("actualiza la ficha, ignora campos ajenos al tipo y recalcula la completitud", async () => {
    const r = await actualizarFicha({
      usuarioId: e.supervisor.id,
      itemId: e.tal01.id,
      nombre: "JOY RAMROD",
      datos: {
        marca: { valor: "JOY", confianza: "CONOCIDO" },
        serialMotor: { valor: "08803243", confianza: "CONOCIDO" },
        pesoKg: { valor: 3500, confianza: "ESTIMADO" },
        campoInventado: { valor: "x", confianza: "CONOCIDO" },
      },
    });
    expect(r.nombre).toBe("JOY RAMROD");
    expect(r.marca).toBe("JOY");
    expect(r.datosTecnicos).not.toHaveProperty("campoInventado");
    expect(r.completitudPct).toBe(Math.round((2.5 / 16) * 100)); // 16 campos en la ficha de taladro
  });

  it("el administrador de plataforma edita fichas; el director no", async () => {
    const admin = await prisma.usuario.create({ data: { nombre: "Admin", email: "adm@gti.test", rol: "ADMIN" } });
    await actualizarFicha({ usuarioId: admin.id, itemId: e.tal01.id, datos: { color: { valor: "Amarillo", confianza: "CONOCIDO" } } });
    await expect(actualizarFicha({ usuarioId: e.director.id, itemId: e.tal01.id, datos: {} })).rejects.toMatchObject({ codigo: "SIN_PERMISO" });
  });

  it("no deja quitar una línea al taladro si tiene herramienta de esa línea", async () => {
    const [b] = await comprarBrocas(e, e.brocaHQ.id, 1);
    await despachar({ usuarioId: e.supervisor.id, origenId: e.bodega.id, destinoId: e.ubTal02.id, lineas: [{ itemId: b.id }] });
    await expect(
      actualizarFicha({ usuarioId: e.supervisor.id, itemId: e.tal02.id, lineasHabilitadas: ["NQ"], datos: {} }),
    ).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
    await actualizarFicha({ usuarioId: e.supervisor.id, itemId: e.tal02.id, lineasHabilitadas: ["AW", "NQ", "HQ"], datos: {} });
  });
});

describe("Documentos y vencimientos", () => {
  it("avisa los documentos vencidos y por vencer; una versión nueva reemplaza la anterior", async () => {
    const hoy = new Date("2026-11-28");
    await subirDocumento({
      usuarioId: e.supervisor.id,
      archivo: pdf,
      tipo: "POLIZA",
      titulo: "Póliza todo riesgo",
      numero: "030000756552",
      fechaEmision: new Date("2025-06-19"),
      fechaVencimiento: new Date("2026-06-19"),
      itemId: e.tal01.id,
    });
    await subirDocumento({ usuarioId: e.supervisor.id, archivo: foto(), tipo: "CERTIFICADO", titulo: "Certificado", fechaVencimiento: new Date("2026-12-10"), itemId: e.tal01.id });
    await subirDocumento({ usuarioId: e.supervisor.id, archivo: foto(), tipo: "CERTIFICADO", titulo: "Lejano", fechaVencimiento: new Date("2027-12-10"), itemId: e.tal01.id });

    let alertas = await documentosPorVencer(30, hoy);
    expect(alertas.map((a) => [a.documento.titulo, a.vencido])).toEqual([
      ["Póliza todo riesgo", true],
      ["Certificado", false],
    ]);

    const v2 = await subirDocumento({
      usuarioId: e.supervisor.id,
      archivo: pdf,
      tipo: "POLIZA",
      titulo: "Póliza todo riesgo",
      fechaEmision: new Date("2026-06-19"),
      fechaVencimiento: new Date("2027-06-19"),
      itemId: e.tal01.id,
    });
    expect(v2.version).toBe(2);
    alertas = await documentosPorVencer(30, hoy);
    expect(alertas.map((a) => a.documento.titulo)).toEqual(["Certificado"]);
  });

  it("rechaza vencimiento anterior a la emisión", async () => {
    await expect(
      subirDocumento({ usuarioId: e.supervisor.id, archivo: pdf, tipo: "POLIZA", titulo: "X", fechaEmision: new Date("2026-02-01"), fechaVencimiento: new Date("2026-01-01") }),
    ).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
  });
});
