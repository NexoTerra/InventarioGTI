# Inicio de sesión con Microsoft 365

La aplicación usa la cuenta Microsoft de cada persona. **Solo entran los correos registrados**
en *Administración → Usuarios* (y activos). El link del perforador (`/confirmar/...`) no requiere sesión.

## Registro de la aplicación (una sola vez, lo hace el administrador de Microsoft 365)

1. Entrar a <https://entra.microsoft.com> → *Aplicaciones* → *Registros de aplicaciones* → *Nuevo registro*.
2. Nombre: `InventarioGTI`. Tipos de cuenta: **Solo las cuentas de este directorio organizativo**.
3. URI de redirección (Web): `https://<dominio-de-la-app>/api/auth/callback/microsoft-entra-id`
   (en desarrollo: `http://localhost:3000/api/auth/callback/microsoft-entra-id`).
4. Copiar el **Id. de aplicación (cliente)** y el **Id. de directorio (inquilino)**.
5. *Certificados y secretos* → *Nuevo secreto de cliente* → copiar el **valor**.

## Variables de entorno del servidor

```
AUTH_SECRET="<generado con: npx auth secret>"
AUTH_MICROSOFT_ENTRA_ID_ID="<Id. de aplicación (cliente)>"
AUTH_MICROSOFT_ENTRA_ID_SECRET="<valor del secreto>"
AUTH_MICROSOFT_ENTRA_ID_ISSUER="https://login.microsoftonline.com/<Id. de directorio>/v2.0/"
```

El secreto de cliente vence (por defecto 6–24 meses): hay que renovarlo antes de su fecha.

## Desarrollo local

Con `AUTH_DEV_LOGIN="1"` y `npm run dev` aparece un ingreso sin Microsoft con un correo registrado.
Nunca funciona en producción (`NODE_ENV=production`).
