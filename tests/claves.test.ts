import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { asignarClaveTemporal, cambiarClave, generarClaveTemporal, MAX_INTENTOS, verificarIngreso } from "@/lib/claves";
import { limpiarDB } from "./helpers";

let id: string;
beforeEach(async () => {
  await limpiarDB();
  id = (await prisma.usuario.create({ data: { nombre: "Sup", email: "sup@gti.test", rol: "SUPERVISOR" } })).id;
});

describe("Ingreso con contraseña", () => {
  it("la clave temporal sirve una vez para entrar y obliga a cambiarla", async () => {
    const temporal = await asignarClaveTemporal(id);
    expect(temporal).toMatch(/^[A-Za-z2-9]{12}$/);
    const r = await verificarIngreso("  SUP@gti.test ", temporal);
    expect(r).toMatchObject({ ok: true, usuario: { debeCambiarClave: true } });
    const u = await prisma.usuario.findUniqueOrThrow({ where: { id } });
    expect(u.claveHash).not.toContain(temporal);
  });

  it("rechaza correos inexistentes, usuarios inactivos y claves erradas", async () => {
    const temporal = await asignarClaveTemporal(id);
    expect(await verificarIngreso("nadie@gti.test", temporal)).toEqual({ ok: false, motivo: "credenciales" });
    expect(await verificarIngreso("sup@gti.test", "otra-clave-1")).toEqual({ ok: false, motivo: "credenciales" });
    await prisma.usuario.update({ where: { id }, data: { activo: false } });
    expect(await verificarIngreso("sup@gti.test", temporal)).toEqual({ ok: false, motivo: "credenciales" });
  });

  it(`bloquea 15 minutos tras ${MAX_INTENTOS} intentos fallidos, aun con la clave correcta`, async () => {
    const temporal = await asignarClaveTemporal(id);
    const t0 = new Date("2026-11-28T10:00:00Z");
    for (let i = 1; i < MAX_INTENTOS; i++) expect((await verificarIngreso("sup@gti.test", "mala", t0)).ok).toBe(false);
    expect(await verificarIngreso("sup@gti.test", "mala", t0)).toEqual({ ok: false, motivo: "bloqueado" });
    expect(await verificarIngreso("sup@gti.test", temporal, new Date("2026-11-28T10:10:00Z"))).toEqual({ ok: false, motivo: "bloqueado" });
    expect((await verificarIngreso("sup@gti.test", temporal, new Date("2026-11-28T10:16:00Z"))).ok).toBe(true);
  });

  it("cambiar la clave exige la actual, una clave segura y cierra las demás sesiones", async () => {
    const temporal = await asignarClaveTemporal(id);
    const antes = (await prisma.usuario.findUniqueOrThrow({ where: { id } })).versionSesion;
    await expect(cambiarClave(id, "equivocada", "NuevaClave2026")).rejects.toThrow(/actual no es correcta/);
    await expect(cambiarClave(id, temporal, "corta1")).rejects.toThrow(/10 caracteres/);
    await expect(cambiarClave(id, temporal, "soloLetrasLargas")).rejects.toThrow(/letras y números/);
    const v = await cambiarClave(id, temporal, "NuevaClave2026");
    expect(v).toBe(antes + 1);
    expect(await verificarIngreso("sup@gti.test", temporal)).toMatchObject({ ok: false });
    expect(await verificarIngreso("sup@gti.test", "NuevaClave2026")).toMatchObject({ ok: true, usuario: { debeCambiarClave: false } });
  });

  it("genera claves distintas con mayúsculas, minúsculas y números", () => {
    const claves = new Set(Array.from({ length: 50 }, generarClaveTemporal));
    expect(claves.size).toBe(50);
    for (const c of claves) {
      expect(c).toMatch(/[a-z]/);
      expect(c).toMatch(/[A-Z]/);
      expect(c).toMatch(/\d/);
    }
  });
});
