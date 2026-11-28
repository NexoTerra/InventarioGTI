# InventarioGTI

Inventario, seguimiento de equipos y gestión documental para perforación diamantina — Geotech Ingeniería.

- Diseño: [`docs/01-estructura.md`](docs/01-estructura.md)
- Preguntas abiertas: [`docs/02-preguntas-abiertas.md`](docs/02-preguntas-abiertas.md)
- Ingreso y usuarios: [`docs/03-ingreso-y-usuarios.md`](docs/03-ingreso-y-usuarios.md)
- Publicar para pruebas: [`docs/04-despliegue-railway.md`](docs/04-despliegue-railway.md)

## Desarrollo

Requiere Node 22 y PostgreSQL 16.

```bash
cp .env.example .env        # ajustar DATABASE_URL
npm install
npm run db:migrate          # crea tablas y el trigger de la regla de oro
npm run db:seed             # catálogo y flota con hojas de vida (usuarios: USUARIOS_INICIALES)
npm run importar:documentos -- <carpeta>   # adjunta los PDF de los equipos (--simular para revisar)
npm test                    # pruebas (usa la base inventario_gti_test, o TEST_DATABASE_URL)
npm run dev
```
