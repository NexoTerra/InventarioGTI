#!/bin/sh
# Respaldo diario de la base de datos a la carpeta de respaldos de la NAS (se conservan 30 días).
set -e
while true; do
  archivo="/respaldos/inventario-$(date +%Y%m%d-%H%M).dump"
  if pg_dump -h db -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f "$archivo"; then
    echo "Respaldo creado: $archivo"
    find /respaldos -name 'inventario-*.dump' -mtime +30 -delete
  else
    echo "ERROR: no se pudo crear el respaldo" >&2
    rm -f "$archivo"
  fi
  sleep 86400
done
