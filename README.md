# NexoCredit

NexoCredit is a commercial-credit management platform for small businesses. It helps merchants record credit sales, track customer obligations, collect payments, and give customers a read-only view of their own account.

> Portfolio project deployed on Vercel. Production URLs are listed below; no claim of comprehensive security certification is made.

## Live demo

- **Web application:** [nexocredit.vercel.app](https://nexocredit.vercel.app)
- **Financial API:** [nexo-credit-api.vercel.app](https://nexo-credit-api.vercel.app)

The web app includes authenticated areas; credentials are not published in this repository.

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
- **Deployment:** two Vercel projects from this monorepo: `apps/web` and `apps/api`.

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
- D01 preparation validated the Node standalone and Vercel Astro builds, seven web tests for admin SSR/auth routing, and one API test for health/token protection. D06 manual production validation covered the landing page, login/logout, Super Admin, Store Admin, sales A/B, and a financial simulation through FastAPI. A separate production `/health` check is not recorded here.
- At D01 preparation time, `npm audit --omit=dev` reported no production dependency vulnerabilities; the full dependency tree reported four moderate advisories in development tooling. This historical result is not a current dependency audit.

## Screenshot

The screenshot uses synthetic demo data and is separate from the live production site.

![NexoCredit customer portal demo](docs/evidence/016.5-customer-portal-2026-11-27.png)

## AI assistance disclosure

One student developed the source code. ChatGPT and Codex were used as AI assistance for planning, implementation support, and documentation. They are tools, not project authors or owners.

## Project status

The application is deployed at the URLs above. The project owner manually confirmed the production flows listed under Tests and validation, including the Customer portal balance of PEN 1,003.66 and its 7 December 2026 due date. This was a focused manual smoke check, not a full regression, tenant-isolation review, or security certification. Database pgTAP coverage, exhaustive role/RLS checks, recovery and invitation email flows, and a separate production health-endpoint check are not claimed as completed by D06.
