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

- **En producción (2026-12-08)**: `https://inventario.nexoterra.co`.
  - NAS «MARIyJOHN» (UGOS Pro), proyecto Docker `inventario-gti` en la carpeta compartida `docker/inventario-gti` (contenedores db, app, respaldo, tunel). Acceso remoto a la NAS: UGREENlink o Tailscale (`nas-mariyjohn`).
  - Puerto local **3081** (el 3080 lo usa SunVolt en la misma NAS).
  - Túnel de Cloudflare `inventario-gti` (Networking → Tunnels) con la ruta `inventario.nexoterra.co` → `http://app:3000`.
  - Usuarios iniciales: Octavio Ospina (SUPERVISOR), Felipe Madrid (DIRECTOR), Jorge Triana (CONSULTA), John Benavides (ADMIN). Las contraseñas temporales solo salen en el registro del primer arranque; si el contenedor se recrea se pierden. Para generar una nueva: Docker → Contenedor → `inventario-gti-app-1` → Terminal → `npm run -s usuarios:restablecer -- correo@dominio`.
  - Los cambios en el compose se aplican en Docker → Proyecto → `inventario-gti` → Configuración de Compose → editar → «Redistribuya» (Parar/Iniciar no recrea los contenedores). UGOS usa su propia copia `docker-compose.yaml` en la carpeta del proyecto.
  - Para actualizar: copiar el código nuevo a la carpeta (con finales de línea LF, p. ej. `git -c core.autocrlf=false archive`), sin tocar `.env` ni `datos/`, y en Docker → Proyecto → `inventario-gti` reconstruir.

## Pendiente
1. Cargar los PDF de los equipos (`npm run importar:documentos -- <carpeta>` o desde cada hoja de vida).
2. **Ícono en alta resolución**: el original (`public/marca/icono.png`) mide 143×143 y los íconos de 512 se ven algo suaves. Si llega el logo en vector o ≥512 px, reemplazarlo y correr `scripts/generar-iconos.ps1` y `lanzador/compilar.ps1`.
3. Opcional: firmar `InventarioGTI.exe` (sin firma, SmartScreen puede advertir la primera vez que se abre).
4. Repartir el lanzador (`lanzador/dist/`) en los equipos de la oficina.
5. Preguntas abiertas: `docs/02-preguntas-abiertas.md`.
