# NexoCredit

NexoCredit is a commercial-credit management platform for small businesses. It helps merchants record credit sales, track customer obligations, collect payments, and give customers a read-only view of their own account.

> Portfolio project. The repository is prepared for Vercel, but no production URL or deployment is claimed.

## Features

- Multiple business establishments with role-based access for platform administrators, store administrators, and customers.
- Customer records, credit terms, product catalog, credit limits, and available-credit checks.
- Credit sales with installment schedules or end-of-month obligations.
- Rate conversion, compensatory and moratory interest calculations, and payment allocation.
- Current-account statements, account cuts, collections, reports, and customer self-service portal.
- Profile settings, notifications, and responsive dashboards.

## Technology

- **Web:** Astro SSR, React, TypeScript, Tailwind CSS, and Supabase SSR clients.
- **Data and identity:** Supabase PostgreSQL, Auth, Storage, and row-level security (RLS).
- **Financial service:** Python 3.12, FastAPI, and `Decimal` arithmetic.
- **Deployment target:** two Vercel projects from this monorepo: `apps/web` and `apps/api`.

## Architecture

The Astro server renders the web application and calls the private financial API server-to-server. Supabase stores application data and identity. The financial API performs calculations and does not own or persist business records.

```mermaid
flowchart LR
  Browser --> Web[Astro SSR / React]
  Web -->|session cookies and scoped queries| Supabase[(Supabase Auth / Postgres / Storage)]
  Web -->|x-internal-token| API[FastAPI financial service]
```

See [the architecture diagram](docs/diagrams/arquitectura.mmd), [the data model](docs/diagrams/modelo-entidad-relacion.mmd), and [technical documentation](docs/INDEX.md).

## Financial engine

The calculation service supports nominal/effective rate conversion, French installment schedules, total grace periods, end-of-month credit, moratory interest, and full-payment allocation. Monetary calculations use Python `Decimal`. Implemented assumptions and known limits are documented in [the financial engine notes](docs/FINANCIAL_ENGINE.md); calculations should be reviewed against the business terms and applicable policy before operational use.

## Security and tenant isolation

- Server-side authorization and database RLS enforce access boundaries; UI visibility is not treated as authorization.
- Store data is scoped by establishment membership. Customer access is scoped to the linked customer record.
- Supabase secret keys and the internal financial API token are server-only. Only the Supabase publishable key and project URL use `PUBLIC_*` variables.
- The API exposes `/health`; calculation routes require `x-internal-token`.
- Real `.env` files, build output, and local dependencies are excluded from this repository. Use `.env.example` as a template and never commit local values.

## Local development

Prerequisites: Node.js 24.x, Python 3.12, and a Supabase project with the required schema and policies.

1. Copy the environment templates:

   ```powershell
   Copy-Item apps/web/.env.example apps/web/.env
   Copy-Item apps/api/.env.example apps/api/.env
   ```

2. Set local Supabase values in `apps/web/.env`. Set one random `FINANCIAL_API_TOKEN` for the API process and the same value in the web environment file. Keep both files private.

3. Start the financial service in a PowerShell terminal:

   ```powershell
   $env:FINANCIAL_API_TOKEN = "<same-local-token-as-apps-web-env>"
   Set-Location apps/api
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

4. Start the web application in a second terminal:

   ```powershell
   Set-Location apps/web
   npm ci
   npm run dev
   ```

The web template defaults to `http://localhost:4321` and the API template to `http://127.0.0.1:8000`. Replace template values locally before using authenticated or financial features. The API process reads `FINANCIAL_API_TOKEN` from its environment.

## Tests and validation

- Web tests: `cd apps/web && npm test`.
- API tests: `cd apps/api && python -m pytest`.
- Focused deployment preparation validated both the Node standalone and Vercel Astro builds, seven web tests for admin SSR/auth routing, and one API test for health/token protection. The actual deployed API health check remains pending deployment.
- `npm audit --omit=dev` reported no production dependency vulnerabilities at preparation time. The complete dependency tree still has four moderate advisories in development tooling.

## Screenshot

The screenshot uses synthetic demo data and contains no production URL.

![NexoCredit customer portal demo](docs/evidence/016.5-customer-portal-2026-11-27.png)

## AI assistance disclosure

One student developed the source code. ChatGPT and Codex were used as AI assistance for planning, implementation support, and documentation. They are tools, not project authors or owners.

## Project status

The application and Vercel build configuration are prepared locally. No GitHub remote, production deployment, or production URL is configured. Production authentication redirects and deployed API health still require verification after deployment.
