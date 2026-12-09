import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

export default NextAuth(authConfig).auth;

export const config = {
  // Todo requiere sesión excepto archivos estáticos (las rutas públicas se definen en auth.config).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|manifest.webmanifest|marca/).*)"],
};
