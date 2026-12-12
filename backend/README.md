# Backend (Go API + Admin)

Go service for the portfolio: public JSON API consumed by the Next.js
frontend, the contact endpoint, and the `/super-admin` CMS panel.
Production database is PostgreSQL (Neon); media uploads go to Cloudinary
when configured.

## Run locally

From this directory, with PostgreSQL reachable:

```powershell
$env:DATABASE_URL = 'postgres://user:pass@host:5432/neondb?sslmode=require'
$env:MIGRATION_PATH = 'file://../database/migrations'
go run ./cmd/portfolio
```

The server listens on `APP_PORT` (default `8080`). Configuration is read
from environment variables (see the env table in the top-level README);
a local `.env` next to the working directory is also picked up.

## Build & start (production)

```bash
go build -o portfolio ./cmd/portfolio
APP_PORT=$PORT ./portfolio
```

> The start port must come from `APP_PORT`. Platforms such as Render
> inject `$PORT`; the binary does not read `PORT` directly.

## Render deployment

- Service type: Web Service, runtime Go
- Root Directory: `backend`
- Build Command: `go build -o portfolio ./cmd/portfolio`
- Start Command: `APP_PORT=$PORT ./portfolio`
- Health Check Path: `/healthz` (`/readyz` also reports DB readiness)
- `MIGRATION_PATH=file://../database/migrations` resolves to the
  `database/migrations` folder at the repository root, which is part of
  the checkout.
- Required env: `DATABASE_URL`, `MIGRATION_PATH`, `SITE_URL`,
  `REVALIDATE_URL`, `REVALIDATE_TOKEN`, `ADMIN_USERNAME`,
  `ADMIN_PASSWORD`, and the `CLOUDINARY_*` variables (see top-level
  README). Never commit secret values.

Auto-deploy triggers on commits that touch this `backend/` directory
(other paths, e.g. `frontend/` or `.github/`, do not redeploy the
backend). The service source must be connected via the Git Provider
(GitHub) with this repository selected — a plain public-repository
source receives no push events and only deploys manually. When the
source is changed in the dashboard, re-check the runtime: Render may
re-detect it (e.g. to Docker), so set the runtime back to Go with the
build/start commands above.
