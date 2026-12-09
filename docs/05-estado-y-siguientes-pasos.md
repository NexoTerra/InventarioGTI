# Estado del proyecto y siguientes pasos (para continuar en otra sesión)

Rama de trabajo: `claude/beautiful-curie-aqkwoy`. Diseño y decisiones: `docs/01-estructura.md` (§9).

## Hecho
- Inventario con kárdex, regla de oro (2 brocas/zapatas/escariadores por línea y equipo, validada también en la base de datos), despachos, despacho directo con link y fotos para el perforador, bajas y chatarra.
- Hojas de vida GTI-EXP-EQU (RAMROD, JOY, XY-1B, PETTY, trípode HIEARNS), mantenimientos, plan anual imprimible, documentos con vencimiento, importador de PDF.
- Ingreso con correo y contraseña (sin Microsoft). Roles: SUPERVISOR, ADMIN, DIRECTOR, CONSULTA.
- Identidad visual Geotech.
- Despliegue en NAS UGREEN DXP2800: `Dockerfile`, `docker-compose.yml` (PostgreSQL, app, respaldo diario, túnel Cloudflare), `.env.nas.example`.
- **Manifiesto PWA** (`src/app/manifest.ts`): instalable desde Edge/Chrome/celular. Íconos 192/512, «maskable» 512 y apple-touch-icon en `public/marca/`, generados con `scripts/generar-iconos.ps1`. `/manifest.webmanifest` queda fuera del inicio de sesión (`src/middleware.ts`).
- **Lanzador `InventarioGTI.exe`** (`lanzador/`): abre la URL en ventana propia de Edge (o Chrome) con `--app` y perfil aparte en `%LOCALAPPDATA%\InventarioGTI\perfil-<navegador>`; si no hay ninguno, usa el navegador predeterminado. URL y navegador en `InventarioGTI.ini` (junto al .exe). Ícono Geotech en `lanzador/InventarioGTI.ico`.
  - Se hizo en C# en lugar de Go: compila con el `csc.exe` que ya trae Windows, sin instalar nada.
  - Compilar: `powershell -ExecutionPolicy Bypass -File lanzador/compilar.ps1` → `lanzador/dist/` (`InventarioGTI.exe` + `InventarioGTI.ini`; `dist` no se versiona). Para repartirlo, copiar ambos archivos a cada equipo y crear un acceso directo.

## Pendiente
1. **Cloudflare**: crear el túnel `inventario-gti` (Zero Trust → Tunnels), ruta pública `inventario.nexoterra.co` → `http://app:3000`, y copiar su token a `TUNEL_TOKEN` en el `.env` de la NAS.
2. **Montaje en la NAS**: copiar la carpeta del proyecto a la NAS, crear `.env` desde `.env.nas.example`, UGOS Pro → Docker → Proyecto → crear con `docker-compose.yml`. Las contraseñas temporales iniciales salen en el registro del contenedor `app`.
3. Cargar los PDF de los equipos (`npm run importar:documentos -- <carpeta>` o desde cada hoja de vida).
4. **Ícono en alta resolución**: el original (`public/marca/icono.png`) mide 143×143 y los íconos de 512 se ven algo suaves. Si llega el logo en vector o ≥512 px, reemplazarlo y correr `scripts/generar-iconos.ps1` y `lanzador/compilar.ps1`.
5. Opcional: firmar `InventarioGTI.exe` (sin firma, SmartScreen puede advertir la primera vez que se abre).
6. Preguntas abiertas: `docs/02-preguntas-abiertas.md`.
