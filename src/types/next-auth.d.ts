import "next-auth";

declare module "next-auth" {
  interface User {
    usuarioId?: string;
    rol?: string;
    debeCambiarClave?: boolean;
    versionSesion?: number;
  }
  interface Session {
    user: {
      usuarioId: string;
      rol: string;
      debeCambiarClave: boolean;
      versionSesion: number;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}
