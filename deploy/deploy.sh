#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/nukhbashop}"
IMAGE_PREFIX="${1:?Usage: deploy.sh <ghcr-image-prefix> <image-tag>}"
IMAGE_TAG="${2:?Usage: deploy.sh <ghcr-image-prefix> <image-tag>}"
COMPOSE_FILE="$APP_DIR/docker-compose.prod.yml"
ENV_FILE="$APP_DIR/.env.production"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE. Create it from .env.production.example first." >&2
  exit 1
fi

cd "$APP_DIR"
export GHCR_IMAGE_PREFIX="$IMAGE_PREFIX" IMAGE_TAG
mkdir -p "$APP_DIR/backups"

compose=(docker compose --project-name nukhbashop --env-file "$ENV_FILE" -f "$COMPOSE_FILE")
"${compose[@]}" config --quiet
"${compose[@]}" pull db minio backend frontend nginx cloudflared
"${compose[@]}" up -d --wait db minio
"${compose[@]}" run --rm backend python manage.py migrate --noinput
"${compose[@]}" run --rm backend python manage.py ensure_bucket
"${compose[@]}" up -d --wait --remove-orphans

curl --fail --silent --show-error --retry 12 --retry-delay 5 \
  "http://127.0.0.1:${LOCAL_HTTP_PORT:-8080}/api/health/" >/dev/null
if command -v crontab >/dev/null 2>&1; then
  cron_entry='15 2 * * * /opt/nukhbashop/deploy/backup-postgres.sh >> /opt/nukhbashop/backups/backup.log 2>&1'
  current_crontab="$(crontab -l 2>/dev/null | grep -F -v '/deploy/backup-postgres.sh' || true)"
  { printf '%s\n' "$current_crontab"; printf '%s\n' "$cron_entry"; } | crontab -
else
  echo "Warning: crontab is unavailable; schedule deploy/backup-postgres.sh daily on this VPS."
fi
echo "Deployment $IMAGE_TAG is running and the API health endpoint responded successfully."
"${compose[@]}" ps
