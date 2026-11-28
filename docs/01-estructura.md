# InventarioGTI — Estructura (v0.2)

Aplicativo web de inventario, seguimiento de equipos y gestión documental para la operación de
perforación diamantina de Geotech Ingeniería.

> Estado: v0.2, ajustada con las respuestas del 28-nov-2026 (ver §9). Las decisiones marcadas con ❓ están pendientes de confirmar con el usuario
> (ver `docs/02-preguntas-abiertas.md`).

---

## 1. Principios de diseño

1. **El stock nunca se edita a mano.** Todo cambio de existencias nace de un *movimiento*
   (entrada, salida, traslado, asignación, devolución, baja, ajuste). El saldo se calcula del
   kárdex. Así las cargas y descargas son siempre automáticas y auditables.
2. **Cada cosa se controla según su naturaleza** (ver §2): no es lo mismo un taladro que un saco
   de bentonita.
3. **La regla de oro se valida en el servidor y en la base de datos**, no solo en la pantalla:
   un taladro nunca puede quedar con más de 2 brocas ni más de 2 zapatas.
4. **Información incompleta es aceptable, pero visible.** Los taladros viejos tendrán campos
   "desconocidos"; el sistema lo permite, lo marca y mide qué tan completa está cada hoja de vida.
5. **Trazabilidad total:** quién, cuándo, desde dónde, hacia dónde, por qué y con qué soporte
   (documento/foto/firma).

---

## 2. Clasificación de lo que se controla

| Tipo de control | Qué incluye | Cómo se rastrea |
|---|---|---|
| **A. Activo mayor serializado** | Taladros diamantina, trípodes, motobombas, plantas eléctricas, equipos manuales (ej. perforadoras portátiles) | Uno a uno, código interno GTI, hoja de vida, ubicación, estado, horómetro, mantenimiento, documentos |
| **B. Herramienta de corte serializada** | Brocas, zapatas (y ❓ escariadores / reaming shells) | Uno a uno (serial propio o asignado), diámetro (BQ/NQ/HQ/PQ…), estado de desgaste, taladro asignado, metros perforados. **Sujeto a la regla de oro** |
| **C. Herramienta manual** | Llaves de tubo, prensas, llaves de cadena, mazos, etc. | ❓ Por cantidad, o serializada si es de valor (se puede decidir por artículo) |
| **D. Tubería y accesorios de sarta** | Varillas/tubería de perforación, casing, barriles, cabezas, adaptadores | ❓ Por cantidad por diámetro y longitud (ej. "Tubería NQ 3 m"), con opción a lote |
| **E. Insumos consumibles a granel** | Polímeros, bentonita, aditivos, grasa, aceites, combustibles ❓ | Por cantidad con unidad de medida (saco, kg, galón, litro), lote y vencimiento, stock mínimo |
| **F. Repuestos** | Repuestos de taladros y motobombas | Por cantidad, se consumen en órdenes de mantenimiento |

Cada **Artículo** del catálogo tiene un *tipo de control* que define qué campos y reglas aplican.

---

## 3. Ubicaciones

Todo ítem siempre está en **una** ubicación. Tipos de ubicación:

- **Bodega** (principal, auxiliares)
- **Proyecto / frente de obra** (cliente, municipio, coordenadas ❓)
- **Taladro** (un taladro funciona también como "ubicación": las brocas, zapatas y tubería
  asignadas quedan "dentro" de él)
- **Taller / mantenimiento externo**
- **Tránsito** (despachado pero no recibido)
- **Baja** (ubicación virtual de lo dado de baja)

---

## 4. Módulos

1. **Catálogo** — categorías, artículos, unidades de medida, diámetros, proveedores.
2. **Activos (hoja de vida)** — taladros, trípodes, motobombas, equipos manuales:
   datos técnicos (con marca de *desconocido/estimado*), fotos (incluida la placa), estado,
   ubicación, horómetro, historial de movimientos, mantenimientos y documentos.
   Indicador de **% de completitud de la ficha**.
3. **Inventario y kárdex** — existencias por artículo/ubicación/lote, kárdex, alertas de stock mínimo.
4. **Movimientos** — documento con encabezado + líneas:
   - Entrada por compra (carga stock, adjunta factura)
   - Salida / despacho a proyecto
   - Traslado entre ubicaciones (con estado *en tránsito* y confirmación de recibido ❓)
   - Devolución de proyecto a bodega
   - **Asignación a taladro / Reemplazo** (brocas y zapatas — regla de oro)
   - Consumo (insumos usados en un proyecto/pozo)
   - Baja (con motivo, acta y foto)
   - Ajuste por conteo físico (requiere aprobación)
5. **Taladros: control de sarta y herramienta de corte** — vista por taladro de qué brocas,
   zapatas y tubería tiene; registro de metros perforados ❓.
6. **Mantenimiento** — planes preventivos (por horas, fecha o metros), órdenes de trabajo,
   repuestos consumidos (descargan inventario), historial.
7. **Gestión documental** — fichas técnicas, planes de mantenimiento, manuales, facturas,
   certificados, pólizas, actas de baja, fotos. Vinculables a activo, artículo, movimiento o
   proveedor. Versionado y **alertas de vencimiento**.
8. **Reportes** — stock por ubicación, kárdex, consumo por proyecto, rendimiento de brocas
   (m/broca), costo por metro ❓, activos sin documentación, vencimientos.
9. **Usuarios y roles** — ver §7.
10. **Auditoría** — bitácora inmutable de toda acción.

---

## 5. Regla de oro: brocas y zapatas por taladro

**Regla:** en todo momento, por cada taladro:
`brocas_asignadas ≤ 2` y `zapatas_asignadas ≤ 2`.

**Flujo de asignación:**

```
Usuario asigna herramienta H (broca o zapata) al taladro T
 └─ ¿T tiene < 2 del mismo tipo?
      ├─ Sí → Asignación directa. H pasa de Bodega → T.
      └─ No → Se exige REEMPLAZO en la misma operación:
               - Seleccionar cuál herramienta vieja V sale de T
               - Registrar estado de V (desgastada / dañada), metros, foto
               - V pasa de T → Baja (o → Bodega "pendiente de baja" ❓)
               - H pasa de Bodega → T
               Todo en UNA transacción: o pasa completo o no pasa nada.
```

**Dónde se valida:**
- Interfaz: no deja confirmar sin elegir la herramienta a retirar.
- Servidor: la operación de reemplazo es atómica.
- Base de datos: restricción/trigger que rechaza cualquier escritura que deje >2.

**Compra de brocas/zapatas:** entran a bodega sin restricción (puede haber stock de reserva).
La regla aplica solo a lo que está **asignado a un taladro**.

---

## 6. Modelo de datos (borrador)

```mermaid
erDiagram
    CATEGORIA ||--o{ ARTICULO : agrupa
    ARTICULO ||--o{ ITEM_SERIALIZADO : "instancias (tipos A,B,C*)"
    ARTICULO ||--o{ SALDO : "existencias (tipos C,D,E,F)"
    UBICACION ||--o{ SALDO : contiene
    UBICACION ||--o{ ITEM_SERIALIZADO : "está en"
    ITEM_SERIALIZADO ||--o| UBICACION : "taladro = ubicación"
    MOVIMIENTO ||--|{ MOVIMIENTO_LINEA : tiene
    MOVIMIENTO_LINEA }o--|| ARTICULO : mueve
    MOVIMIENTO_LINEA }o--o| ITEM_SERIALIZADO : "mueve (si serializado)"
    MOVIMIENTO }o--|| UBICACION : origen
    MOVIMIENTO }o--|| UBICACION : destino
    ITEM_SERIALIZADO ||--o{ MANTENIMIENTO : recibe
    MANTENIMIENTO ||--o{ MOVIMIENTO : "consume repuestos"
    DOCUMENTO }o--o{ ITEM_SERIALIZADO : soporta
    DOCUMENTO }o--o{ MOVIMIENTO : soporta
    DOCUMENTO }o--o{ ARTICULO : soporta
    PROVEEDOR ||--o{ MOVIMIENTO : "entradas por compra"
    PROYECTO ||--o{ UBICACION : "frente de obra"
    USUARIO ||--o{ MOVIMIENTO : registra
```

**Tablas principales:**

- `categoria` (id, nombre, tipo_control)
- `articulo` (id, codigo, nombre, categoria_id, tipo_control, unidad_medida, diametro, longitud,
  stock_minimo, costo_referencia, activo)
- `item_serializado` (id, articulo_id, codigo_interno, serial_fabricante, marca, modelo, anio,
  estado, ubicacion_id, horometro, metros_acumulados, datos_tecnicos JSON con marca
  *conocido/estimado/desconocido*, completitud_pct, fecha_ingreso, costo)
- `ubicacion` (id, tipo, nombre, proyecto_id, item_taladro_id, activa)
- `proyecto` (id, codigo, nombre, cliente, municipio, fecha_inicio, fecha_fin, estado)
- `saldo` (articulo_id, ubicacion_id, lote, cantidad) — **derivado** del kárdex
- `movimiento` (id, consecutivo, tipo, fecha, origen_id, destino_id, proyecto_id, proveedor_id,
  usuario_id, estado [borrador/confirmado/anulado], observaciones)
- `movimiento_linea` (id, movimiento_id, articulo_id, item_serializado_id, lote, cantidad,
  costo_unitario, item_retirado_id [para reemplazos])
- `plan_mantenimiento`, `orden_mantenimiento`, `lectura_horometro`
- `documento` (id, tipo, titulo, archivo_url, version, fecha_emision, fecha_vencimiento,
  entidad_tipo, entidad_id, subido_por)
- `proveedor`, `usuario`, `rol`, `auditoria`

---

## 7. Roles (propuesta)

| Rol | Puede |
|---|---|
| Administrador | Todo, incluida configuración y usuarios |
| Almacenista / Logística | Entradas, salidas, traslados, asignaciones, documentos |
| Jefe de proyecto / Supervisor | Solicitar material, confirmar recibido, reportar consumos y metros, solicitar reemplazos |
| Mantenimiento | Órdenes de trabajo, horómetros, consumo de repuestos |
| Gerencia / Auditor | Solo consulta y reportes |

---

## 8. Stack tecnológico (❓ pendiente)

Propuesta inicial (a confirmar):
- **Frontend + backend:** Next.js (TypeScript), interfaz responsive para usar en celular en campo.
- **Base de datos:** PostgreSQL (transacciones y restricciones para la regla de oro).
- **Archivos:** almacenamiento tipo S3 (ej. Cloudflare R2) para documentos y fotos.
- **Códigos QR** impresos para cada activo y herramienta, escaneables desde el celular.

---

## 9. Decisiones confirmadas (v0.2)

| Tema | Decisión |
|---|---|
| Regla de oro | Máx. **2 por tipo (broca, zapata, escariador) y por línea** en cada taladro. Cada taladro tiene sus *líneas habilitadas*; solo uno trabaja dos líneas (NQ y HQ). |
| Herramienta retirada | Se da de baja → queda como **chatarra pendiente de venta**. Si se retira en campo, queda marcada como *no recibida en bodega* hasta que llegue; solo se puede vender cuando está en bodega. |
| Flota | 4 taladros diamantina, 3 trípodes, 6 motobombas. Normalmente 1 taladro activo. Hasta 20 proyectos simultáneos. |
| Horómetro | No tienen. El mantenimiento se planea **por fecha** o **al terminar cada proyecto**. |
| Metros perforados | Se llevan en Excel; no entran al sistema por ahora (posible importación futura). |
| Tubería | Por **cantidad de tubos por línea** (no tubo por tubo). |
| Uso | Se opera **desde bodega**. Sin modo sin conexión. |
| Despacho directo proveedor → campo | El supervisor lo registra y el sistema genera un **link de un solo uso (7 días)** para que el perforador, sin usuario, registre los seriales recibidos y qué herramienta vieja entrega. Las existencias se mueven solo cuando confirma. |
| Despachos | **Solo el supervisor despacha.** Cada despacho genera un **correo al director** (bandeja de salida `Notificacion`; el proveedor de correo se escoge en el despliegue). |
| Hosting | Se decide después del desarrollo. |
| Carga inicial | Pendiente: listas de despacho por verificar. |
| Seriales | Brocas y zapatas: **serial de fábrica obligatorio** y único por artículo. Escariadores: sin serial (solo código interno `ESC-NQ-0001`). |
| Administración | El **supervisor es también almacenista y administrador**: es el único rol que registra movimientos (entradas, despachos, traslados, devoluciones, bajas, ajustes, mantenimientos). Roles: SUPERVISOR, DIRECTOR (consulta + correo de despachos), CONSULTA. |
| Inicio de sesión | **Correo y contraseña** (sin registrar la app en Microsoft). Contraseña temporal al crear o restablecer, cambio obligatorio, bloqueo tras 5 intentos. Ver `03-ingreso-y-usuarios.md`. |
| Administrador de plataforma | Rol **ADMIN**: usuarios, proyectos, bodegas, hojas de vida, mantenimientos y documentos. **No registra movimientos de inventario** (eso es solo del supervisor). |
| Línea AW | Perforación a **percusión**; la tienen **todos los taladros**. NQ y HQ son de rotación. La regla de oro aplica por línea, también en AW. |
| Serial de taladros | Los taladros **no tienen serial propio**; se registra el **serial del motor** en la ficha. |
| Pólizas | Pendiente definir si son por equipo o generales. Los documentos con vencimiento generan alerta 30 días antes. |
| Flota con hoja de vida | TAL-01 JOY RAMROD (GTI-EXP-EQU-001), TAL-02 JOY (EQU-002), TAL-03 XY-1B (EQU-003), TAL-04 PETTY (solo ficha técnica), TRI-01 trípode HIEARNS HR186FS (EQU-006). 71 mantenimientos históricos cargados. |
| Trípodes | Son **equipos de perforación a percusión** (línea AW): ubicación propia, regla de oro y la misma ficha GTI-EXP-EQU que los taladros. |
| Plan anual | Cronograma GTI de 11 actividades para todos los taladros, incluido el RAMROD (5 para trípode), imprimible: mensual, trimestral (mar/jun/sep/dic), semestral (jun/dic), anual (dic). La «última ejecución» inicial se estimó del historial; se actualiza al registrar un mantenimiento y marcar la actividad cumplida. |
| Líneas | Los taladros perforan normalmente NQ (más AW a percusión); HQ se habilita en la ficha cuando se vaya a perforar en HQ. |
| Identidad visual | Guía de marca Geotech (IKO): lienzo gris claro #F3F7F9, acento verde #29AA5D (oscurecido a #1E8549 en botones por contraste AA), texto azul noche #010E2A, lima #81DB2E solo en la línea de marca. Títulos en Quicksand (cercana a «biysk»), texto en Nirmala UI. |
| Carga de documentos | `npm run importar:documentos -- <carpeta>` clasifica los PDF por nombre (`GTI-<TIPO> <EQUIPO>.pdf`) y los adjunta a la hoja de vida; no duplica. Los PDF no se guardan en el repositorio. |
| Hoja de vida | Formato propio **GTI-EXP-EQU-001**: datos generales, características técnicas, registro fotográfico, mantenimientos programados (horas y/o meses; alertas por meses porque no hay horómetro) y realizados (fecha, preventivo/correctivo, descripción, lugar, insumo). JOY RAMROD cargado con sus 29 mantenimientos. |
| Valorización | **Solo cantidades** (los campos de costo quedan opcionales y no se usan). |
| Correo de despachos | Un solo director. |
| Fotos en despacho directo | El link del perforador exige **foto de lo recibido** y **foto de cada herramienta entregada** para baja. |
| Traslados | **Solo el supervisor.** |
| Stock mínimo | Insumos y repuestos (aditivos, grasas, aceites, cemento, bentonita, polímeros…) alertan cuando en bodega quedan **2 unidades o menos** (ajustable por artículo). |

## 10. Implementación actual

- `prisma/schema.prisma` — modelo de datos.
- `prisma/migrations/*_init/migration.sql` — incluye el trigger `validar_regla_de_oro` (bloquea la fila
  del taladro para que dos despachos simultáneos no superen el límite) y el CHECK de saldo no negativo.
- `src/lib/inventario/movimientos.ts` — servicios: entrada, despacho, traslado, devolución, consumo,
  baja, recepción y venta de chatarra, despacho directo con link.
- `tests/` — pruebas contra PostgreSQL real.
