# InventarioGTI — imagen para la NAS (UGOS Pro / Docker)
FROM node:22-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates tzdata \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    STORAGE_DIR=/datos/archivos \
    TZ=America/Bogota

EXPOSE 3000
# Aplica migraciones, hace la carga inicial (solo si la base está vacía) y arranca.
CMD ["sh", "docker/iniciar.sh"]
