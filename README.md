# Budget Buddy — Web App

[![CI](https://github.com/budget-buddy-org/budget-buddy-web-app/actions/workflows/ci.yml/badge.svg)](https://github.com/budget-buddy-org/budget-buddy-web-app/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/budget-buddy-org/budget-buddy-web-app)](https://github.com/budget-buddy-org/budget-buddy-web-app/releases)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=budget-buddy-org_budget-buddy-web-app&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=budget-buddy-org_budget-buddy-web-app)

React 19 frontend for the Budget Buddy personal finance app. Features transaction and category management, a monthly spending dashboard with expenses by category, and real-time feedback with a global notification system.

## Prerequisites

- Node.js 24.15+ (use `.node-version` to match CI and the Dockerfile default)
- pnpm 12.18+ (use the `packageManager` pin in `package.json`)
- A running [budget-buddy-api](../budget-buddy-api/) instance on port 8080
- GitHub Packages read access for `@budget-buddy-org/budget-buddy-contracts`

## Setup

```bash
# One-time: add your GitHub token to ~/.npmrc
echo "//npm.pkg.github.com/:_authToken=ghp_<your-token>" >> ~/.npmrc

pnpm install
cp .env.example .env.local   # set OIDC vars and remove any old VITE_API_URL override
pnpm dev                      # http://localhost:5173
```

Required OIDC environment variables:

- `VITE_OIDC_ISSUER` — OIDC issuer URL
- `VITE_OIDC_CLIENT_ID` — frontend SPA client ID
- `VITE_OIDC_SCOPES` — (optional) space-separated **extra** scopes appended to the OIDC protocol defaults (`openid profile email offline_access`). Use this only when the issuer requires extra scopes for the API audience.
- `VITE_FARO_URL` — optional Grafana Cloud Faro collector URL. Docker keeps the upstream in nginx and exposes only `/faro` to the browser. Use the full SDK URL ending in `/collect/<app-key>`. Leave unset or empty to disable. Production builds report Web Vitals and error source labels only, with anonymous session, browser, OS, origin and release metadata. Never put API credentials here.
- `VITE_OIDC_USER_MANAGEMENT_URL` — (optional) URL for the identity provider's user management page (e.g. Account Center or Console).

## Commands

```bash
pnpm dev          # Vite dev server
pnpm build        # type-check + production build
pnpm lint         # ESLint + Biome lint
pnpm format       # Biome auto-format
pnpm test         # Vitest (run once)
pnpm test:watch   # Vitest (watch mode)
pnpm test:a11y    # Run accessibility tests
pnpm test:coverage # HTML coverage report in coverage/
pnpm type-check   # tsc --noEmit
pnpm preview      # Preview production build locally
```

## Stack

- **Vite** + **React 19** + **TypeScript 7** (strict). Build and type-check use the `typescript7` alias. Keep `typescript` at 6 for `typescript-eslint` until it supports the new compiler API.
- **TanStack Router v1** — file-based routing
- **TanStack Query v5** — server state, caching, mutations
- **react-oidc-context** — OIDC authentication
- **Zustand v5** — theme and appearance preferences
- **shadcn/ui** (Radix UI + Tailwind v4)
- **ESLint** + **Biome** — lint + format
- **Vitest** + **Testing Library** — unit tests

## Docker

Multi-stage build: `base` → `deps` (pnpm install with BuildKit secret + pnpm store cache) → `builder` (Vite build) → `production` (nginx:1.29-alpine).

Runtime configuration is injected via `docker-entrypoint.sh` from environment variables using `envsubst`.

```bash
# Build image — GITHUB_TOKEN passed as a BuildKit secret (never stored in any layer)
docker build \
  --secret id=github_token,env=GITHUB_TOKEN \
  -t budget-buddy-web-app .
```

`VITE_API_URL`, `VITE_OIDC_ISSUER`, `VITE_OIDC_CLIENT_ID`, and `VITE_OIDC_USER_MANAGEMENT_URL` are injected into the container at runtime — no need to rebuild the image when these values change.

The shared `application` profile creates GitHub releases from commits on `main`. The release tag sets the production image version. Run CI manually with `dry-run-release` enabled to preview the next release. Manual Publish runs build signed candidates by default.

Vite proxies `/v1/` and `/actuator/health` to localhost:8080. Docker deployments need a reverse proxy serving both paths at the web origin.

## Deployment

Deploy the web image behind the shared nginx proxy using the [deployment repository](https://github.com/budget-buddy-org/budget-buddy-deployment). Set `VITE_API_URL` to the public web origin without a trailing slash. Cloudflare Pages is retired.

## Architecture notes

See [CLAUDE.md](./CLAUDE.md) for detailed guidance on the project structure, auth flow, adding features, and conventions.

The app consumes `@budget-buddy-org/budget-buddy-contracts` for typed API clients and model types. Currency amounts are stored as **minor units** (`1299` = €12.99).
