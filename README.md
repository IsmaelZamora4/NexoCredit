<div align="center">
  <img src="apps/web/public/brand/nexocredit-horizontal-light.svg#gh-light-mode-only" width="222" alt="NexoCredit logo" />
  <img src="apps/web/public/brand/nexocredit-horizontal-dark.svg#gh-dark-mode-only" width="222" alt="NexoCredit logo" />
</div>

<div align="center">
  <img src="docs/assets/nexocredit-banner.svg" width="100%" alt="NexoCredit — commercial credit, clearly managed" />
</div>

<p align="center">
  <a href="https://nexocredit.vercel.app"><strong>Live Demo</strong></a>
  · <a href="docs/FINANCIAL_ENGINE.md">Financial Engine</a>
  · <a href="docs/DATABASE.md">Database Design</a>
  · <a href="docs/SHOWCASE.md">Full Screenshot Gallery</a>
</p>

<div align="center">
  <img src="docs/assets/technology-badges.svg" width="100%" alt="Astro 7.4.13, React 19.3.1, TypeScript 6.0.3, Python 3.12, FastAPI 0.123.0, Tailwind CSS 4.3.5, shadcn/ui 4.23.0, Supabase, PostgreSQL, and Vercel" />
</div>

> **Portfolio project** · Full-stack, multi-tenant fintech platform for commercial credit management. The screenshots use synthetic demonstration data. Production validation was a focused manual smoke check, not a comprehensive security certification or full regression.

## Contents

- [Project overview](#project-overview)
- [Problem and solution](#problem-and-solution)
- [Application showcase](#application-showcase)
- [Core features](#core-features)
- [User roles](#user-roles)
- [System architecture](#system-architecture)
- [Technology stack](#technology-stack)
- [Financial engine](#financial-engine)
- [Data model](#data-model)
- [Security and tenant isolation](#security-and-tenant-isolation)
- [User experience](#user-experience)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Testing and validation](#testing-and-validation)
- [Deployment](#deployment)
- [Documentation](#documentation)
- [Author and AI assistance](#author-and-ai-assistance)
- [Project status](#project-status)

## Project overview

NexoCredit helps small businesses in Peru manage customer credit sales and current accounts in one workspace. Store teams can maintain customer terms, record financed sales, review obligations, and register eligible collections. Customers receive a read-only portal for their own purchases, installments, payments, and statements.

The product combines an Astro-rendered web application, interactive React and TypeScript interfaces, a separate Python financial engine, and Supabase-backed identity and data storage.

## Problem and solution

When commercial credit is tracked across notebooks and spreadsheets, balances, due dates, and payment allocations can become difficult to reconcile. NexoCredit brings those records together: agreed terms are captured with the customer, each sale stores its terms and calculation snapshots, and the resulting obligations remain visible in accounts and reports.

The platform supports two credit workflows—installments and end-of-month obligations—while keeping the customer portal limited to the linked customer record. Its calculations use explicit, documented conventions; they are not a substitute for reviewing the terms agreed with a customer.

## Application showcase

The public landing page introduces the product and its workspace preview. The preview uses fictional figures and is illustrative.

![NexoCredit landing page and product preview](docs/assets/screenshots/1-landing-hero.png)

| Merchant dashboard | Customer portal |
| --- | --- |
| ![Store dashboard with synthetic portfolio data](docs/assets/screenshots/6-store-dashboard.png) | ![Customer portal with synthetic credit data](docs/assets/screenshots/15-customer-dashboard.png) |
| **Credit simulation** | **Analytics and reports** |
| ![Credit sale preparation screen](docs/assets/screenshots/10-financial-simulation.png) | ![Store analytics and report exports](docs/assets/screenshots/14-analytics-reports.png) |

See the [complete gallery](docs/SHOWCASE.md) for the remaining safe screenshots.

## Core features

- Multi-establishment workspaces with separate store and platform administration.
- Customer records with agreed credit limits, rates, cutoff dates, payment dates, and installment limits.
- Product and service catalogs with cash and credit prices.
- Credit sales by installments or end-of-month payment.
- Financial previews, equivalent rates, grace-period calculations, and saved amortization schedules.
- Current-account balances, obligations, account statements, and cutoff snapshots.
- Full-obligation collection flow with late-interest calculation and payment allocation.
- Establishment reports and CSV exports for sales, customers, balances, obligations, collections, schedules, and projections.
- Customer self-service portal, notifications, and account profile settings.
- Dark and light themes, plus responsive layouts.

## User roles

| Role | Responsibilities | Access boundary |
| --- | --- | --- |
| **Super Admin** | Manage establishments and store-administrator memberships; view platform-level aggregate counts. | Platform administration; aggregate indicators do not expose store customer or sales details. |
| **Store Admin** | Manage one authorized establishment’s customers, catalog, sales, obligations, collections, and reports. | Active membership and establishment-scoped data access. |
| **Customer** | Review the linked account’s credit terms, purchases, installments, payments, and statements. | Read-only access to the linked customer record; no store administration or financial mutations. |

## System architecture

The browser communicates with the Astro SSR web application. Astro validates the authenticated session, performs scoped Supabase requests, and calls the financial API server-to-server. The calculation service returns results; business records are stored through the web application’s authorized database flow.

```mermaid
flowchart LR
  Person[Store Admin or Customer] --> Browser[Browser]
  Browser -->|HTTPS, session cookies| Web[Vercel Web · Astro SSR]
  subgraph WebRuntime[Server-side web runtime]
    Web -->|Authenticated SSR requests| Auth[Supabase Auth]
    Web -->|Session-scoped queries and RLS| DB[(Supabase PostgreSQL)]
    Web -->|Authorized RPC and transactional writes| DB
    Web -->|Calculation request · internal token| API[Vercel API · FastAPI]
    Web -->|Temporary signed URL| Storage[Private Supabase Storage]
  end
  Browser -->|Authorized image download| Storage
  API -->|Calculation result| Web
```

The Astro application uses React islands for interactive screens. The FastAPI service handles financial calculations and does not own business persistence. See [database and authorization notes](docs/DATABASE.md) and [deployment details](docs/DEPLOYMENT.md).

## Technology stack

| Area | Technologies |
| --- | --- |
| Web frontend | Astro **7.4.13**, React **19.3.1**, TypeScript **6.0.3**, Tailwind CSS **4.3.5**, shadcn/ui **4.23.0** (CLI and copied components) |
| Backend and API | Python **3.12**, FastAPI **0.123.0**, Pydantic |
| Financial computation | Python `Decimal`, explicit 30/360 date basis, `ROUND_HALF_UP` monetary rounding |
| Database | Supabase PostgreSQL with tenant-scoped policies and transactions |
| Authentication | Supabase Auth with Astro SSR cookies |
| File storage | Private Supabase Storage buckets and temporary signed URLs |
| Testing | Vitest, Pytest, and prepared PostgreSQL pgTAP suites |
| Hosting | Vercel for the web app and financial API; Supabase for Auth, PostgreSQL, and Storage |

The web and API dependency versions are pinned in [`apps/web/package.json`](apps/web/package.json) and [`apps/api/requirements.txt`](apps/api/requirements.txt). Supabase, PostgreSQL, and Vercel service versions are managed by those providers and are not stated here.

## Financial engine

The API centralizes conversions and credit calculations. Its implemented conventions include:

- Annual nominal rates with a declared capitalization frequency and effective rates with a declared period.
- Equivalent effective annual and monthly rates.
- US/NASD 30/360 day counting, with commercial dates interpreted in `America/Lima`.
- French amortization for installment sales, including total initial grace interest capitalized before the schedule.
- End-of-month financing and moratory interest on overdue principal plus compensatory interest.
- Full-obligation settlement allocated in the order **moratory interest → compensatory interest → principal**. Partial or excess settlement amounts are rejected.
- Python `Decimal` arithmetic and `ROUND_HALF_UP` rounding to cents for persisted amounts.

### Persisted synthetic demonstration cases

These figures are from the owner-confirmed demonstration sales and their saved schedules. They are synthetic reference cases, not independently certified financial results.

| Case | Demonstration result |
| --- | --- |
| Installments with total grace period | PEN 1,000.00 principal; PEN 3.47 grace interest capitalized; three payments of PEN 340.86, PEN 340.86, and PEN 340.85; total scheduled payments PEN 1,022.57. |
| End-of-month sale | PEN 1,000.00 principal; PEN 3.66 compensatory interest; PEN 1,003.66 due on 7 December 2026. The nominal annual rate is 12%, equivalent to approximately 12.682503% effective annually. |

![Persisted installment sale and amortization schedule](docs/assets/screenshots/11-amortization-schedule.png)

The financial test suite also contains controlled mathematical cases for rate conversion, moratory interest, allocation order, and rejection of partial or excess payments. Those tests are distinct from the two persisted demonstration sales. Moratory interest and collections were not demonstrated as live production operations because the demonstration obligation had not yet reached its due date. Full assumptions and limitations are in [Financial Engine](docs/FINANCIAL_ENGINE.md).

## Data model

The simplified diagram highlights identity, tenant, and credit-operation relationships. It is not a complete schema listing.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  AUTH_USERS ||--o{ PLATFORM_ROLES : assigned
  AUTH_USERS ||--o{ STORE_MEMBERSHIPS : joins
  STORES ||--o{ STORE_MEMBERSHIPS : contains
  STORES ||--o{ CUSTOMERS : registers
  STORES ||--o{ CATALOG_ITEMS : offers
  STORES ||--o{ CREDIT_SALES : scopes
  CUSTOMERS ||--o{ CREDIT_SALES : makes
  CREDIT_SALES ||--|{ CREDIT_SALE_ITEMS : snapshots
  CREDIT_SALES ||--|{ CREDIT_OBLIGATIONS : generates
  STORES ||--o{ CREDIT_OBLIGATIONS : scopes
  CUSTOMERS ||--o{ CREDIT_OBLIGATIONS : owes
  CUSTOMERS ||--o{ ACCOUNT_CUTS : receives
  CREDIT_PAYMENTS ||--|{ CREDIT_PAYMENT_ALLOCATIONS : allocates
  CREDIT_OBLIGATIONS ||--o| CREDIT_PAYMENT_ALLOCATIONS : settles
  AUTH_USERS ||--o| CUSTOMER_AUTH_LINKS : links
  CUSTOMERS ||--o| CUSTOMER_AUTH_LINKS : linked_to
```

The full entity-relationship diagram is available at [`docs/diagrams/modelo-entidad-relacion.mmd`](docs/diagrams/modelo-entidad-relacion.mmd); implementation notes are in [Database Design](docs/DATABASE.md).

## Security and tenant isolation

- Astro SSR verifies the Supabase user on the server; client-side visibility is not an authorization boundary.
- Store access is determined by active membership. Customer access is tied to the linked customer record.
- PostgreSQL row-level security (RLS), scoped queries, server-side authorization, and constrained RPCs enforce data boundaries.
- `SUPABASE_SECRET_KEY` and `FINANCIAL_API_TOKEN` are server-only. The API calculation routes require the internal token; the public health route reports service status and ruleset version.
- Private storage access uses authorized policies and short-lived signed URLs.
- Financial writes use server-revalidated inputs and database transactions; repeated sale/payment requests are protected with idempotency keys where implemented.

These are documented application controls, not a comprehensive security audit, certification, or proof that every authorization edge case has been tested. See [database and authorization notes](docs/DATABASE.md) and [deployment limitations](docs/DEPLOYMENT.md).

## User experience

The application has dark and light themes and responsive public and authenticated interfaces. The gallery includes one light-mode screenshot and one mobile browser capture. The mobile image was captured with browser developer tools open; it illustrates a narrow viewport, not an exhaustive responsive validation result.

| Light mode | Mobile viewport |
| --- | --- |
| ![NexoCredit in light mode](docs/assets/screenshots/19-light-mode.png) | ![Customer workspace at a mobile viewport](docs/assets/screenshots/20-mobile-responsive.png) |

## Project structure

```text
apps/
  web/                 Astro SSR application, React islands, and TypeScript modules
  api/                 FastAPI financial calculation service
supabase/
  migrations/          Versioned database schema and policy changes
docs/
  assets/              Brand, technology badges, and public screenshots
  diagrams/            Mermaid architecture, ER, and workflow diagrams
  *.md                 Product, architecture, financial, database, and deployment notes
```

## Getting started

### Prerequisites

- Node.js **24.x** (the web package requires Node.js `>=22.23.4`).
- Python **3.12**.
- A Supabase project with the application schema and policies already configured.

### 1. Clone and configure

```powershell
git clone https://github.com/IsmaelZamora4/NexoCredit.git
Set-Location NexoCredit
Copy-Item apps/web/.env.example apps/web/.env
```

Fill the local templates with your own Supabase project settings and a shared random API token. Never commit the resulting `.env` files. Configuration details are listed below and in [deployment documentation](docs/DEPLOYMENT.md).

### 2. Start the financial API

```powershell
Set-Location apps/api
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:FINANCIAL_API_TOKEN = "<same-local-token-as-apps-web-env>"
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 3. Start the web application

In a second terminal:

```powershell
Set-Location apps/web
npm ci
npm run dev
```

Astro serves the local web app at `http://localhost:4321`; the API listens at `http://127.0.0.1:8000`. The web `.env` must point to that API origin and use the same internal token as the API process. The API reads its token from the process environment; `apps/api/.env.example` documents its variable name. Authenticated features require the configured Supabase schema and policies.

## Environment variables

Use placeholders only. Public-prefixed values are intentionally available to the browser; secrets are server-side only.

| Variable | Web | API | Purpose and exposure |
| --- | :---: | :---: | --- |
| `PUBLIC_SUPABASE_URL` | Yes | No | Supabase project URL; public configuration. |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | No | Supabase publishable key; browser-visible by design. |
| `PUBLIC_APP_URL` | Yes | No | Web origin used for allowed authentication redirects. |
| `SUPABASE_SECRET_KEY` | Yes | No | Optional server-only key for authorized administrative Auth operations; never expose to the browser. |
| `FINANCIAL_API_URL` | Yes | No | Financial API origin, called by Astro SSR. |
| `FINANCIAL_API_TOKEN` | Yes | Yes | Shared server-only secret; API validates it in `x-internal-token`. |

Do not use real values in documentation, source code, issues, or screenshots. The `.env.example` files contain blank or placeholder values.

## Testing and validation

- The repository includes Vitest suites for web modules, Pytest cases for financial calculations, and PostgreSQL pgTAP suites.
- The latest results recorded in the project documentation are **68/68 Vitest** and **18/18 Pytest**. They are prior results, not runs performed for this README update.
- Nine pgTAP suites with 195 planned assertions remain prepared but unexecuted in the recorded project state.
- The D06 production smoke check was manually confirmed for the public landing page, login/logout, Super Admin, Store Admin, demonstration sales A/B, a FastAPI financial simulation, and the Customer portal. It did not cover every role, route, tenant boundary, or recovery flow.
- Production health endpoints and comprehensive RLS/authorization behavior were not independently rechecked as part of D06.

No application tests, builds, database checks, or security audits were run for this documentation-only update.

## Deployment

The owner confirmed the production deployment and manually validated the flows listed above.

- **Web:** [nexocredit.vercel.app](https://nexocredit.vercel.app)
- **Financial API:** [nexo-credit-api.vercel.app](https://nexo-credit-api.vercel.app)
- **Source:** [github.com/IsmaelZamora4/NexoCredit](https://github.com/IsmaelZamora4/NexoCredit)

Vercel hosts the Astro SSR web app and the FastAPI service as separate projects; Supabase provides Auth, PostgreSQL, and Storage. Deployment setup and known verification limits are in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Documentation

- [Database and authorization](docs/DATABASE.md)
- [Financial engine conventions](docs/FINANCIAL_ENGINE.md)
- [Deployment and validation limits](docs/DEPLOYMENT.md)
- [Integration test matrix](docs/INTEGRATION_TEST_MATRIX.md)
- [Architecture diagram](docs/diagrams/arquitectura.mmd)
- [Entity-relationship diagram](docs/diagrams/modelo-entidad-relacion.mmd)
- [Full application screenshot gallery](docs/SHOWCASE.md)

A standalone, portfolio-oriented user guide is planned for a later documentation stage.

## Author and AI assistance

Developed by **[Ismael Zamora](https://www.linkedin.com/in/ismael-zamora/)**. Find more projects on [GitHub](https://github.com/IsmaelZamora4/). OpenAI Codex and ChatGPT were used as AI-assisted tools for planning, implementation support, and documentation. They are not project authors or owners.

## Project status

NexoCredit is deployed and available through the live demo. D06 covered a focused set of manually confirmed production flows. The test evidence and outstanding checks above remain explicitly bounded; no security certification, exhaustive responsive validation, or complete production regression is claimed.
