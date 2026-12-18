# Production VPS setup

## 1. Prepare the server

Use a Linux VPS with Docker Engine, the Docker Compose v2 plugin, `curl`, and `gzip`. Allow outbound HTTPS and SSH. Do not expose PostgreSQL or MinIO ports to the public internet. SSH should use a dedicated deploy user with Docker access and passwordless `sudo` for creating `/opt/nukhbashop` on the first deployment.

The production reverse proxy listens on `127.0.0.1:8080` on the VPS and is also reachable by `cloudflared` on the private Compose network. The VPS does not need inbound web ports when Cloudflare Tunnel is used.

## 2. Create production configuration

On the VPS, create `/opt/nukhbashop/.env.production` from the repository's `.env.production.example`. Fill in unique, randomly generated values for the database password, Django secret key, MinIO username/password, and the production Cloudflare Tunnel token. Keep the OAuth values only if Google sign-in is enabled. Set the correct Messenger page URL. Then run:

```sh
sudo chown -R "$USER":"$USER" /opt/nukhbashop
chmod 600 /opt/nukhbashop/.env.production
mkdir -p /opt/nukhbashop/backups
```

The deployment workflow deliberately never copies this file. It stays on the VPS.

## 3. Configure GHCR access

The workflow publishes `ghcr.io/zobairahmad906/alorchoya/backend:<commit>` and `.../frontend:<commit>`. Either make both GHCR packages public, or log Docker in to `ghcr.io` on the VPS with a GitHub token that has `read:packages`. Store that login only in the VPS Docker credential store. The GitHub Actions workflow uses its short-lived `GITHUB_TOKEN` to publish; it does not need a long-lived GHCR token secret.

## 4. Configure Cloudflare Tunnel

Use the production tunnel token for the `nukhbashop` remotely managed tunnel in `.env.production`. Its published hostname routes must point to `http://nginx:80` for:

- `nukhbashop.com` and `www.nukhbashop.com` (storefront)
- `api.nukhbashop.com` (Django API plus MinIO product-image objects at `/product-images/`)
- `minio.nukhbashop.com` (MinIO Console)

Cloudflare DNS must contain the tunnel-managed records for all four hostnames. The laptop's connector should be stopped after VPS cutover so it does not keep serving a second, potentially stale copy of the application.

## 5. Add GitHub Actions secrets

In the GitHub repository settings, add these Actions secrets:

| Secret | Value |
| --- | --- |
| `VPS_HOST` | VPS IP address or SSH hostname |
| `VPS_USER` | Deploy user with Docker access and the required passwordless `sudo` |
| `VPS_SSH_PRIVATE_KEY` | Private half of the deploy user's SSH key |
| `VPS_SSH_KNOWN_HOSTS` | Pre-verified SSH host-key line(s) for the VPS |
| `VPS_PORT` | Optional; defaults to `22` |

Verify the VPS SSH host-key fingerprint using the VPS provider console before saving `VPS_SSH_KNOWN_HOSTS`. The workflow enforces strict host-key checking. Do not use an unverified `ssh-keyscan` result as trusted proof of identity.

The workflow runs on every push to `main` and can also be started with `workflow_dispatch`. With the VPS secrets absent, it only publishes images and reports that deployment is not configured. Once secrets and the VPS `.env.production` are ready, start the workflow manually or push a new commit to deploy.

## 6. Migrate existing shop data before cutover

Do not point customers at the empty VPS database if the current Docker setup has live products/orders. Before first cutover:

1. Take a PostgreSQL dump from the current stack and copy it securely to the VPS.
2. Mirror the current `product-images` MinIO bucket to the VPS MinIO bucket, preserving object keys.
3. Stop customer writes briefly, take a final database dump and media sync, then restore them to the VPS.
4. Run the deployment workflow and confirm products, orders, and representative image URLs work through `https://api.nukhbashop.com/product-images/...`.
5. Stop the laptop's application and old tunnel connector after the VPS is confirmed live.

The automated workflow runs migrations for a new/empty database; it does not copy local database rows or MinIO objects. Keep the source stack and its data until the VPS content is verified. The two stores must use the same MinIO bucket name and object paths for image references in the database to remain valid.

## 7. Backups and checks

The workflow deploys the Compose file and scripts. After a healthy deployment, it registers a daily 02:15 cron job for `/opt/nukhbashop/deploy/backup-postgres.sh` (server local time). The script produces compressed PostgreSQL dumps and timestamped product-image copies under `/opt/nukhbashop/backups/`, pruning local copies older than 14 days. Keep an encrypted copy off the VPS; local backups alone do not protect against VPS or disk loss.

Useful commands on the VPS:

```sh
cd /opt/nukhbashop
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.prod.yml logs --tail=100 backend frontend nginx cloudflared
```

The deployment script checks `http://127.0.0.1:8080/api/health/` after the containers become healthy. For rollback, redeploy a previous commit SHA as `IMAGE_TAG`; database schema rollback may need a separate forward migration if the newer release changed the schema.
