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
      const ruta = request.nextUrl.pathname;
      if (RUTAS_PUBLICAS.some((r) => r.test(ruta))) return true;
      if (!auth?.user?.usuarioId) return false;
      // Con clave temporal solo puede ir a cambiarla.
      if (auth.user.debeCambiarClave && ruta !== "/cambiar-clave") {
        return Response.redirect(new URL("/cambiar-clave", request.nextUrl));
      }
      return true;
    },
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.usuarioId = user.usuarioId;
        token.rol = user.rol;
        token.debeCambiarClave = user.debeCambiarClave;
        token.versionSesion = user.versionSesion;
      }
      if (trigger === "update" && session?.versionSesion !== undefined) {
        token.debeCambiarClave = false;
        token.versionSesion = session.versionSesion;
      }
      return token;
    },
    session({ session, token }) {
      session.user.usuarioId = token.usuarioId as string;
      session.user.rol = token.rol as string;
      session.user.debeCambiarClave = !!token.debeCambiarClave;
      session.user.versionSesion = Number(token.versionSesion ?? 0);
      return session;
    },
  },
} satisfies NextAuthConfig;
