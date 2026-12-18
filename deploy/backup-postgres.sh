#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/nukhbashop}"
ENV_FILE="$APP_DIR/.env.production"
COMPOSE_FILE="$APP_DIR/docker-compose.prod.yml"
BACKUP_DIR="$APP_DIR/backups"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR/postgres" "$BACKUP_DIR/product-images"
chmod 700 "$BACKUP_DIR" "$BACKUP_DIR/postgres" "$BACKUP_DIR/product-images"

db_file="$BACKUP_DIR/postgres/store-$STAMP.sql.gz"
db_temporary="$db_file.tmp"
media_dir="$BACKUP_DIR/product-images/$STAMP"
trap 'rm -f "$db_temporary"' EXIT

docker compose --project-name nukhbashop --env-file "$ENV_FILE" -f "$COMPOSE_FILE" \
  exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  | gzip -c > "$db_temporary"
mv "$db_temporary" "$db_file"

mkdir -p "$media_dir"
docker run --rm --network nukhbashop_internal --env-file "$ENV_FILE" \
  -v "$media_dir:/backup" --entrypoint /bin/sh minio/mc:latest -ec \
  'mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null && mc mirror "local/${MINIO_BUCKET:-product-images}" /backup'

find "$BACKUP_DIR/postgres" -type f -name 'store-*.sql.gz' -mtime +14 -delete
find "$BACKUP_DIR/product-images" -mindepth 1 -maxdepth 1 -type d -mtime +14 -delete
echo "Database and product media backups created for $STAMP."
