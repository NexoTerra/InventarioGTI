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
  - Para actualizar: copiar el código nuevo a la carpeta (con finales de línea LF, p. ej. `git archive HEAD`), sin tocar `.env`, `docker-compose.yaml` ni la carpeta `datos/` de la raíz (ojo: `robocopy /XD datos` también salta `prisma/datos`; cópiela aparte). Luego, en la Configuración de Compose, **cambiar la etiqueta de la imagen** de la app (`image: inventario-gti:AAAAMMDD`) y «Redistribuya»: si la etiqueta no cambia, UGOS reutiliza la imagen vieja y no reconstruye. Las migraciones se aplican solas al arrancar.

- **Salidas grupales por taladro (2026-12-08)**: las 9 actas en papel (G-28 a G-41: RAMROD, XY-1B, JOY, PETTY y trípode 1) están transcritas en `prisma/datos/salidas-2026/*.json`. Cada acta se verificó contra su total impreso.
  - Carga: `npm run -s inventario:cargar-salidas` (en la Terminal del contenedor de la app). Es idempotente: las actas ya cargadas se saltan. `-- --revisar` solo valida.
  - Cada acta queda como: ajuste en bodega (inventario previo) → despacho de la dotación a la ubicación del taladro (con número de salida, quien recibe y retorno estimado) → despacho del equipo a la obra. La bodega no cambia y no se envían correos al director.
  - Se crearon las obras 26-086, 26-087 y 26-056 con nombre provisional («Obra 26-0xx»): completar nombre y cliente en Administración. XY-1B no tiene obra en el acta y quedó en bodega.
  - Brocas, zapatas y escariadores de las actas se crearon sin serial («serial por verificar»): verificarlo cuando vuelvan a bodega. JOY, XY-1B y PETTY quedaron con la línea HQ habilitada porque sus actas les asignan zapata HQ.
  - Las motobombas de las actas no tienen número interno: se asignaron MOT-01 a MOT-04 en orden. Si no corresponden, corregir con un traslado.
  - Vista por equipo en `/taladros/<id>`: dotación por categoría con buscador, unidades serializadas, historial de salidas y lista de chequeo imprimible con firmas.

- **Mayúsculas, QR, lector y guía (2026-12-09, imagen `inventario-gti:20261209`)**:
  - Todo lo del inventario se guarda en MAYÚSCULAS (extensión de Prisma en `src/lib/mayusculas.ts` + `src/lib/db.ts`; la migración `20261209090000_inventario_en_mayusculas` pasó los datos existentes). Los formularios lo muestran en mayúscula mientras se escribe; correos y nombres de usuario no cambian.
  - Códigos: movimientos `MOV-000123`, unidades por `codigoInterno`, artículos por `codigo`. El QR abre `https://inventario.nexoterra.co/q/<CÓDIGO>`; el código de barras (Code 128) lleva solo el código.
  - Remisión imprimible con QR en `/movimientos/<id>` (se ofrece al guardar entradas y despachos). Fichas con QR en `/articulos/<id>` y `/unidades/<id>`. Etiquetas 62 × 40 mm en `/etiquetas` (por ubicación, categoría o código).
  - Pistola lectora: USB en modo teclado (HID), sufijo Enter, Code 128 + QR, distribución «Español/Latinoamérica». Funciona en cualquier pantalla (detecta ráfagas de teclas) y en la caja de búsqueda (tecla `/`).
  - Guía de uso en `/guia` con la lista viva «Pendientes por verificar» (`src/lib/inventario/verificacion.ts`).
  - Si el build en la NAS falla con «An error occurred in `next/font`», es la descarga de la fuente de Google: volver a «Redistribuya» (para habilitar el botón basta un espacio en un comentario del compose).
## Pendiente
1. Cargar los PDF de los equipos (`npm run importar:documentos -- <carpeta>` o desde cada hoja de vida).
2. **Ícono en alta resolución**: el original (`public/marca/icono.png`) mide 143×143 y los íconos de 512 se ven algo suaves. Si llega el logo en vector o ≥512 px, reemplazarlo y correr `scripts/generar-iconos.ps1` y `lanzador/compilar.ps1`.
3. Opcional: firmar `InventarioGTI.exe` (sin firma, SmartScreen puede advertir la primera vez que se abre).
4. Repartir el lanzador (`lanzador/dist/`) en los equipos de la oficina.
5. Revisar la lista «Pendientes por verificar» de /guia (obras provisionales, seriales de brocas/zapatas/escariadores, motobombas, fichas incompletas, stock mínimo de insumos).
6. Comprar/configurar la pistola lectora y una impresora de etiquetas (o usar hoja adhesiva carta).
7. Preguntas abiertas: `docs/02-preguntas-abiertas.md`.
