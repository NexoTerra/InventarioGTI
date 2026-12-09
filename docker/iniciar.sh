#!/bin/sh
set -e
mkdir -p /datos/archivos /datos/config

# Clave de sesiones: si no se definió, se genera una vez y se guarda en el volumen.
if [ -z "$AUTH_SECRET" ]; then
  if [ ! -s /datos/config/auth_secret ]; then
    node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))" > /datos/config/auth_secret
  fi
  AUTH_SECRET="$(cat /datos/config/auth_secret)"
  export AUTH_SECRET
fi

npx prisma migrate deploy
npm run db:seed
exec npm run start
