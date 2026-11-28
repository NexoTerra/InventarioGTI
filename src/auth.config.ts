/** Configuración de autenticación apta para el middleware (sin acceso a base de datos). */
import type { NextAuthConfig } from "next-auth";

/** Rutas públicas: el link del perforador no requiere usuario. */
export const RUTAS_PUBLICAS = [/^\/confirmar\//, /^\/ingresar$/, /^\/api\/auth\//];

export const authConfig = {
  pages: { signIn: "/ingresar" },
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      if (RUTAS_PUBLICAS.some((r) => r.test(request.nextUrl.pathname))) return true;
      return !!auth?.user?.usuarioId;
    },
    jwt({ token, user }) {
      if (user) {
        token.usuarioId = user.usuarioId;
        token.rol = user.rol;
      }
      return token;
    },
    session({ session, token }) {
      session.user.usuarioId = token.usuarioId as string;
      session.user.rol = token.rol as string;
      return session;
    },
  },
} satisfies NextAuthConfig;
