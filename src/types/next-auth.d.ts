import "next-auth";

declare module "next-auth" {
  interface User {
    usuarioId?: string;
    rol?: string;
  }
  interface Session {
    user: { usuarioId: string; rol: string; name?: string | null; email?: string | null; image?: string | null };
  }
}
