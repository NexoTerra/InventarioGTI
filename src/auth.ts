/**
 * Inicio de sesión con Microsoft (Entra ID / Microsoft 365).
 * Solo entran los correos registrados y activos en la tabla Usuario.
 */
import NextAuth, { type User } from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import Credentials from "next-auth/providers/credentials";
import type { Provider } from "next-auth/providers";
import { authConfig } from "./auth.config";
import { prisma } from "@/lib/db";

/** Ingreso sin Microsoft solo para desarrollo local (AUTH_DEV_LOGIN=1). Nunca en producción. */
export const loginDesarrollo = process.env.AUTH_DEV_LOGIN === "1" && process.env.NODE_ENV !== "production";

async function usuarioAutorizado(email: string | null | undefined) {
  if (!email) return null;
  return prisma.usuario.findFirst({ where: { email: email.trim().toLowerCase(), activo: true } });
}

const providers: Provider[] = [
  MicrosoftEntraID({
    clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
    clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
    issuer: process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER,
  }),
];

if (loginDesarrollo) {
  providers.push(
    Credentials({
      id: "desarrollo",
      name: "Desarrollo",
      credentials: { email: { label: "Correo" } },
      async authorize(c) {
        const u = await usuarioAutorizado(String(c?.email ?? ""));
        return u ? { id: u.id, email: u.email, name: u.nombre } : null;
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, profile }) {
      const email = user.email ?? (profile?.preferred_username as string | undefined);
      const u = await usuarioAutorizado(email);
      if (!u) return "/ingresar?error=NoAutorizado";
      const datos = user as User;
      datos.usuarioId = u.id;
      datos.rol = u.rol;
      datos.name = u.nombre;
      return true;
    },
  },
});
