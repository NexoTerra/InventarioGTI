# Estado del proyecto y siguientes pasos (para continuar en otra sesión)

Rama de trabajo: `claude/beautiful-curie-aqkwoy`. Diseño y decisiones: `docs/01-estructura.md` (§9).

## Hecho
- Inventario con kárdex, regla de oro (2 brocas/zapatas/escariadores por línea y equipo, validada también en la base de datos), despachos, despacho directo con link y fotos para el perforador, bajas y chatarra.
- Hojas de vida GTI-EXP-EQU (RAMROD, JOY, XY-1B, PETTY, trípode HIEARNS), mantenimientos, plan anual imprimible, documentos con vencimiento, importador de PDF.
- Ingreso con correo y contraseña (sin Microsoft). Roles: SUPERVISOR, ADMIN, DIRECTOR, CONSULTA.
- Identidad visual Geotech.
- Despliegue en NAS UGREEN DXP2800: `Dockerfile`, `docker-compose.yml` (PostgreSQL, app, respaldo diario, túnel Cloudflare), `.env.nas.example`.

## Pendiente
1. **Lanzador `InventarioGTI.exe`** (Windows): abrir `https://inventario.nexoterra.co` en ventana propia (Edge/Chrome `--app`, perfil propio), con ícono de Geotech. Propuesta: programa en Go compilado con `GOOS=windows`, ícono con go-winres; URL configurable en `InventarioGTI.ini`.
2. **Manifiesto PWA** (`src/app/manifest.ts`) con íconos 192/512.
3. **Cloudflare**: crear el túnel `inventario-gti` (Zero Trust → Tunnels), ruta pública `inventario.nexoterra.co` → `http://app:3000`, y copiar su token a `TUNEL_TOKEN` en el `.env` de la NAS.
4. **Montaje en la NAS**: copiar la carpeta del proyecto a la NAS, crear `.env` desde `.env.nas.example`, UGOS Pro → Docker → Proyecto → crear con `docker-compose.yml`. Las contraseñas temporales iniciales salen en el registro del contenedor `app`.
5. Cargar los PDF de los equipos (`npm run importar:documentos -- <carpeta>` o desde cada hoja de vida).
6. Preguntas abiertas: `docs/02-preguntas-abiertas.md`.
