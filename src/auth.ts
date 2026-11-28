/**
 * Inicio de sesión con correo y contraseña (sin depender de Microsoft ni de otro proveedor).
 * Solo entran usuarios registrados y activos en la tabla Usuario.
 */
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { verificarIngreso } from "@/lib/claves";

class CuentaBloqueada extends CredentialsSignin {
  code = "bloqueado";
}

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      id: "clave",
      name: "Correo y contraseña",
      credentials: { email: { label: "Correo" }, clave: { label: "Contraseña", type: "password" } },
      async authorize(c) {
        const r = await verificarIngreso(String(c?.email ?? ""), String(c?.clave ?? ""));
        if (!r.ok) {
          if (r.motivo === "bloqueado") throw new CuentaBloqueada();
          return null;
        }
        const u = r.usuario;
        return { id: u.id, email: u.email, name: u.nombre, usuarioId: u.id, rol: u.rol, debeCambiarClave: u.debeCambiarClave, versionSesion: u.versionSesion };
      },
    }),
  ],
});
