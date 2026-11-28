# Publicar para pruebas en Railway (gratis 30 días)

Railway da una prueba de **30 días con US$5 de crédito, sin tarjeta**. Alcanza para probar la aplicación.
Al terminar, se pasa al plan Hobby (US$5/mes) sin perder los datos.

## 1. Crear la cuenta y el proyecto (≈10 minutos)

1. Entrar a <https://railway.com> → **Login with GitHub** (con la cuenta que tiene acceso a `nexoterra/InventarioGTI`).
   Si Railway pide verificar la prueba, entrar a <https://railway.com/verify>.
2. **New Project → Deploy from GitHub repo** → `nexoterra/InventarioGTI` → rama `claude/beautiful-curie-aqkwoy`.
3. En el proyecto: **+ Create → Database → PostgreSQL**.
4. En el servicio de la app → **Settings**:
   - **Volumes → Add volume**, montado en `/data` (aquí se guardan los PDF y fotos).
   - **Networking → Generate domain** (queda algo como `inventariogti-production.up.railway.app`).
5. En el servicio de la app → **Variables** (botón *Raw Editor*):

```
DATABASE_URL=${{Postgres.DATABASE_URL}}
AUTH_SECRET=<texto aleatorio largo, p. ej. generado en https://generate-secret.vercel.app/32>
AUTH_TRUST_HOST=true
APP_URL=https://<el dominio generado o el subdominio>
STORAGE_DIR=/data/storage
USUARIOS_INICIALES=correo:SUPERVISOR:Nombre;correo:DIRECTOR:Nombre;correo:ADMIN:Nombre
TZ=America/Bogota
```

6. **Deploy**. Antes de arrancar, Railway aplica las migraciones y hace la carga inicial
   (catálogo, flota y hojas de vida). La carga inicial solo corre si la base está vacía.

## 2. Primer ingreso

En **Deployments → (último) → Deploy logs** aparece la tabla «Usuarios iniciales» con la
**contraseña temporal** de cada usuario. Cada uno debe cambiarla en su primer ingreso.
Si se pierde: en la app, *Administración → Restablecer contraseña*, o desde la terminal de Railway
`npm run usuarios:restablecer -- correo@empresa.com`.

## 3. Subdominio propio (opcional)

En **Settings → Networking → Custom domain** escribir, por ejemplo, `inventario.nexoterra.co`.
Railway muestra un registro **CNAME** (y a veces un TXT de verificación) que se crea en Cloudflare
(DNS → Add record, con la nube en gris *DNS only* hasta que Railway emita el certificado).
Después actualizar la variable `APP_URL`.

## 4. Documentos de los equipos

Los PDF se suben desde cada hoja de vida (*Cargar documento o foto*). Para cargar una carpeta completa,
desde la terminal de Railway: `npm run importar:documentos -- <carpeta>`.
