# CEPEM Website

React frontend (Vite, served by nginx) with a simple Python backend (FastAPI).

## CI/CD

- `main` → production website, deployed through the CEPEM repository's
  `Deploy CEPEM website` workflow (production approval required).
- `development` → staging website, deployed automatically after the image
  build.
- Images are built and scanned in GitHub Actions and pulled from GHCR as
  `ghcr.io/olda-hal/cepem-website-{frontend,backend}:sha-<commit>`.
- The CEPEM repository owns the Ansible/nginx/server configuration. See
  [../CEPEM/docs/CI-CD.md](../CEPEM/docs/CI-CD.md).

Required repository settings in GitHub:

- Secrets: `CEPEM_DISPATCH_TOKEN` — fine-grained PAT with **Actions: write** on
  `Olda-Hal/CEPEM` (the website workflow dispatches the deploy workflow there).
- Variables: `PROD_WEB_DOMAIN`, `STAGING_WEB_DOMAIN`.

Until these variables exist, the `Build, scan and push images` job stops with
an explicit “variable is not set” error; the frontend/backend/compose checks
already pass. The `Deploy CEPEM website` workflow must exist on CEPEM's `main`
branch before the first website pipeline run.

## Compose files

- `docker-compose.yml` — local development/build.
- `docker-compose.prod.yml` — pull-only production stack on `cepem_network`.
- `docker-compose.staging.yml` — pull-only staging stack on
  `cepem_staging_network`.

## Prerequisites

- Node.js 20+
- Docker + Docker Compose

## Environment Configuration

All runtime configuration is centralized in `.env` (root of the project).

Main variables:

- `APP_HOST` - public host where the app is deployed.
- `FRONTEND_PORT` - host port mapped to frontend container.
- `BACKEND_PORT` - host port mapped to backend container.
- `CORS_ALLOW_ORIGINS` - comma separated CORS origins for backend.
- `CORS_ALLOW_METHODS` - allowed CORS methods.
- `CORS_ALLOW_HEADERS` - allowed CORS headers.
- `CORS_ALLOW_CREDENTIALS` - whether credentials are allowed in CORS.
- `VITE_API_BASE_URL` - backend URL baked into the frontend bundle (build time).
- `DATABASE_API_BASE_URL` - CEPEM DatabaseAPI base URL used by this backend.
- `DATABASE_API_SERVICE_KEY` - must equal CEPEM's `PUBLIC_SERVICE_KEY` (the
  scoped key that may only call `/api/public/*`); sent as `X-Service-Key`.
  This value stays in the backend container only.
- `CEPEM_NETWORK` - name of the shared Docker network (default `cepem_network`).

If needed, start from `.env.example` values and adjust them in `.env`.

## Connecting to CEPEM DatabaseAPI

The public website talks only to DatabaseAPI's `/api/public/*` routes. Those
routes still require the shared service key, so the FastAPI backend must send
`DATABASE_API_SERVICE_KEY`; the browser never sees it.

### Docker next to CEPEM

1. Start CEPEM first (`docker compose up -d` in the CEPEM repository). Its
   `cepem_network` is now an external network and `database-api` listens on it
   as `http://database-api:5001`.
2. Set `DATABASE_API_SERVICE_KEY` in this project's `.env` to CEPEM's
   `PUBLIC_SERVICE_KEY` value (not the gateway's `SERVICE_AUTH_KEY`).
3. Run `docker compose up --build` here. The backend joins `cepem_network`, so
   `DATABASE_API_BASE_URL=http://database-api:5001` works without host ports.

CEPEM publishes DatabaseAPI only on `127.0.0.1:5001`, so
`host.docker.internal:5001` does **not** work from a bridged container.

### FastAPI on the host

Set `DATABASE_API_BASE_URL=http://localhost:5001` and export the same
`DATABASE_API_SERVICE_KEY`, then run `uvicorn app.main:app --reload`.


## Run Locally Without Docker

Frontend only:

1. Install dependencies:
   `npm install`
2. Start frontend dev server:
   `npm run dev`
3. Open:
   `http://localhost:3000`

Backend only:

1. Go to backend folder:
   `cd backend`
2. Create virtual environment (optional):
   `python -m venv .venv && source .venv/bin/activate`
3. Install dependencies:
   `pip install -r requirements.txt`
4. Start backend:
   `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`
5. Open docs:
   `http://localhost:8000/docs`

## Run Full Stack In Docker

From project root:

1. Build and start all services:
   `docker compose up --build`
2. Frontend URL:
   `http://localhost:<FRONTEND_PORT>`
3. Backend URL:
   `http://localhost:<BACKEND_PORT>`
4. Backend health check:
   `http://localhost:<BACKEND_PORT>/health`

Stop services:

`docker compose down`

## Useful npm Scripts

- `npm run docker:up` - Build and start Docker services.
- `npm run docker:down` - Stop Docker services.
- `npm run docker:logs` - Stream Docker logs.
