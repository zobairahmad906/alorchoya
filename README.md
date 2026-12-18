# Atelier Store starter

A Docker-based e-commerce starter: Next.js storefront, Django REST API, PostgreSQL, and MinIO for product media.

## Run it

1. Copy the environment template: `Copy-Item .env.example .env`
2. Start everything: `docker compose up --build`
3. Open the shop at http://localhost:3000, API at http://localhost:8000/api/products/, and MinIO Console at http://localhost:9001.

## First data and images

In another terminal, create an admin account: `docker compose exec backend python manage.py createsuperuser`. Then sign in at http://localhost:8000/admin/, add categories and products, and upload product images inline on each product. Images are stored in the `product-images` MinIO bucket; Docker creates it automatically and exposes public read URLs at `localhost:9000`.

For a basic seed, use Django shell:

`docker compose exec backend python manage.py shell -c "from shop.models import Category,Product; c,_=Category.objects.get_or_create(name='Home',slug='home'); Product.objects.get_or_create(name='Linen Throw',slug='linen-throw',category=c,defaults={'price':'69.00','stock':12,'description':'A soft, everyday layer.'})"`

## API

- `GET /api/categories/`
- `GET /api/products/` (optional `?category=slug`)
- `GET /api/products/<slug>/`
- `POST /api/orders/` with customer fields and `items: [{"product_id": 1, "quantity": 1}]`
- `GET /api/carts/<uuid>/` and `POST /api/carts/<uuid>/items/` for an optional server cart; the storefront deliberately uses local storage for instant guest-cart behavior.

Cart state stays in the browser's local storage. Orders are persisted in PostgreSQL and appear in Django admin.

## SEO

The storefront generates `/robots.txt` and a live `/sitemap.xml` containing active product pages and their category pages. Product pages include canonical and social metadata plus `Product`/`Offer` JSON-LD with price in BDT, stock availability, and approved review totals when present. The site also publishes `Organization` and `WebSite` JSON-LD.

After the production domain is live, add `nukhbashop.com` in Google Search Console and submit `https://nukhbashop.com/sitemap.xml`. Keep product names, descriptions, prices, stock, and image alt text accurate in Django Admin.

## Cloudflare Tunnel

This project includes an Nginx reverse proxy and `cloudflared` service. In Cloudflare Zero Trust, add these published application hostnames and point each to `http://nginx:80`:

- `nukhbashop.com` and `www.nukhbashop.com` → storefront
- `api.nukhbashop.com` → Django API, with `/product-images/` proxied to MinIO object storage
- `minio.nukhbashop.com` → MinIO Console

Copy the remotely-managed tunnel token into `CLOUDFLARE_TUNNEL_TOKEN` in `.env`, then run `docker compose up --build -d`. Keep that token private. Cloudflare must be authoritative DNS for the domain. The MinIO Console login uses the configured MinIO root credentials.

## Operations

Apply migrations and create standard staff roles:

`docker compose exec backend python manage.py setup_staff_groups`

Create a database backup in the mounted `backups/` directory:

`docker compose exec backend python manage.py backup_store`

The backend health endpoint checks both the application and database:

`/api/health/`

## VPS deployment with GitHub Actions

Production uses separate, immutable backend and storefront images from GitHub Container Registry (GHCR). A push to `main` builds and publishes both `linux/amd64` and `linux/arm64` variants. When the VPS SSH secrets are configured, the same workflow copies the Compose/Nginx deployment files to the VPS, runs database migrations, ensures the MinIO bucket exists, and starts the new release. The production stack has no public database or MinIO ports; Cloudflare Tunnel reaches Nginx inside the Compose network.

Follow [`deploy/README.md`](deploy/README.md) for first-time VPS setup, the required GitHub secrets, tunnel routing, data migration, and backups. Use `.env.production.example` as the private VPS environment template. Never put its filled copy, SSH private key, Django key, database password, MinIO password, or tunnel token in Git.
