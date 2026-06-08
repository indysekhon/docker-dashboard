<div align="center">

# Real-Time Infrastructure Monitoring Dashboard

**A full-stack observability platform — built end-to-end across application code, containers, orchestration, infrastructure-as-code, and CI/CD — and deployed to AWS.**

[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-multi--stage-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![Kubernetes](https://img.shields.io/badge/Kubernetes-1.30-326CE5?logo=kubernetes&logoColor=white)](https://kubernetes.io/)
[![Terraform](https://img.shields.io/badge/Terraform-1.5-7B42BC?logo=terraform&logoColor=white)](https://www.terraform.io/)
[![AWS](https://img.shields.io/badge/AWS-ECS%20Fargate%20%2B%20RDS%20%2B%20ALB-FF9900?logo=amazonaws&logoColor=white)](https://aws.amazon.com/)
[![GitHub Actions](https://img.shields.io/badge/CI%2FCD-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)](https://github.com/features/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](#license)

</div>

---

## Live on AWS

![Deployed dashboard running on AWS ECS Fargate behind an Application Load Balancer](docs/aws-dashboard.png)

> Real deployment — note the AWS ALB URL in the address bar and the **Live** WebSocket pill. Pushed via GitHub Actions to ECR, rolled out to ECS Fargate, talking to RDS Postgres in private subnets. *Not currently hosted to stay within free-tier budget — full `terraform apply` reproduces this stack in ~10 minutes (instructions below).*

---

## What this project demonstrates

| Capability | Where it shows up |
| --- | --- |
| **Full-stack TypeScript** (strict, zero `any`) | [`backend/`](backend/) + [`frontend/`](frontend/) |
| **Real-time data over WebSockets** with auto-reconnect & exponential backoff | [`useMetricsStream.ts`](frontend/src/hooks/useMetricsStream.ts), [`server.ts`](backend/src/server.ts) |
| **Multi-stage Docker images**, non-root, `tini` PID 1, healthchecks | [`backend/Dockerfile`](backend/Dockerfile), [`frontend/Dockerfile`](frontend/Dockerfile) |
| **Kubernetes manifests** with resource limits, liveness/readiness probes, StatefulSet for Postgres | [`k8s/`](k8s/) |
| **Production-grade Terraform** — VPC, ALB w/ path-based routing, ECS Fargate, RDS, ECR, IAM, Secrets Manager | [`terraform/`](terraform/) |
| **Cost-aware infrastructure** — single toggle to skip NAT Gateway for demo deploys | [`terraform/variables.tf`](terraform/variables.tf) |
| **CI/CD pipeline** — lint → typecheck → build → push to ECR → roll ECS | [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) |
| **Operational hygiene** — graceful shutdown, structured logging, error boundaries, separate liveness vs readiness probes | throughout |

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[React + Recharts<br/>dark dashboard]
    end

    subgraph Backend["Backend — Node 20 + Express + ws"]
        API[REST<br/>/api/metrics/*]
        WS["WebSocket /ws<br/>live broadcast"]
        COLL[Metrics Collector<br/>systeminformation, 5s tick]
    end

    DB[(PostgreSQL 16)]

    UI -- "GET /api/metrics/history" --> API
    UI <-. "live snapshots" .-> WS
    COLL -- "INSERT metric" --> DB
    API -- "SELECT history" --> DB
    COLL -- "broadcast" --> WS
```

**Deployment topology — AWS (provisioned by Terraform):**

```
              Internet
                 │
                 ▼
       ┌──────────────────┐
       │  Application LB  │  ← path-based routing
       │  (public subnets)│     /api/*, /ws, /health* → backend TG
       └────────┬─────────┘     /             → frontend TG
                │
   ┌────────────┴────────────┐
   ▼                         ▼
ECS Fargate              ECS Fargate
 frontend                  backend
 (nginx + React)           (Node + ws)
                              │
                              ▼
                       RDS PostgreSQL 16
                       (private subnets)
```

Image flow: developer pushes to `main` → GitHub Actions runs lint + typecheck → builds & pushes both images to ECR → renders new ECS task definitions with the fresh image digest → rolls each service with `wait-for-service-stability`.

---

## Tech stack

| Layer | Stack |
| --- | --- |
| **Frontend** | React 18, TypeScript strict, Recharts, custom dark theme, WebSocket hook with reconnect & stale detection, ErrorBoundary, responsive grid |
| **Backend** | Node.js 20, Express, `ws`, `pg`, `systeminformation`, TypeScript strict, structured JSON logging, graceful shutdown, retry-on-boot DB init |
| **Database** | PostgreSQL 16 — schema bootstrapped at startup, indexed time-series table |
| **Containers** | Multi-stage Alpine builds, non-root user, `tini` PID 1, container-level healthchecks |
| **Local orchestration** | Docker Compose with healthcheck-gated `depends_on` |
| **Production orchestration** | ECS Fargate (AWS), Kubernetes manifests (k8s/) |
| **Infrastructure-as-Code** | Terraform 1.5 + AWS provider 5.x — VPC, ALB, ECS, RDS, ECR, IAM, Secrets Manager, CloudWatch |
| **CI/CD** | GitHub Actions — separate `lint` / `build-and-push` / `deploy` jobs, BuildKit cache, blocking deploys on failure |

---

## Quick start — local

Spins the full stack up on your machine in two commands.

```bash
cp .env.example .env
docker compose up --build
```

Then open **http://localhost:3000**. CPU/memory/disk/HTTP charts populate within seconds.

![Dashboard running locally via Docker Compose](docs/docker-dashboard.png)

Shut down + remove the database volume:

```bash
docker compose down -v
```

---

## Deploy to AWS

The Terraform module is **cost-optimized by default** for free-tier demos: no NAT Gateway, 1 task per service, 1-day CloudWatch retention. Flip `cost_optimized = false` for an HA production layout (private subnets + NAT, multi-replica).

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
terraform apply              # ~8 min, RDS is the slow step
```

Build & push images to the freshly-created ECR repos, then roll the services:

```powershell
$REGION  = "us-east-1"
$ACCOUNT = (aws sts get-caller-identity --query Account --output text)
$BE      = (terraform output -raw ecr_backend_repository_url)
$FE      = (terraform output -raw ecr_frontend_repository_url)
$ALB     = (terraform output -raw alb_dns_name)
$CLUSTER = (terraform output -raw ecs_cluster_name)

aws ecr get-login-password --region $REGION | docker login --password-stdin --username AWS "$ACCOUNT.dkr.ecr.$REGION.amazonaws.com"

docker build -t "${BE}:latest" ../backend
docker push  "${BE}:latest"

docker build --build-arg "REACT_APP_API_URL=http://$ALB" -t "${FE}:latest" ../frontend
docker push  "${FE}:latest"

aws ecs update-service --cluster $CLUSTER --service (terraform output -raw backend_service_name)  --force-new-deployment
aws ecs update-service --cluster $CLUSTER --service (terraform output -raw frontend_service_name) --force-new-deployment
```

Dashboard is live at `http://$(terraform output -raw alb_dns_name)` within ~3 minutes.

**Tear down** when done:

```bash
terraform destroy
```

### Expected cost (cost-optimized mode)

| Resource | Cost | Notes |
| --- | --- | --- |
| ALB | $0 | 750 hrs/mo free tier for 12 mo |
| RDS `db.t3.micro` | $0 | 750 hrs/mo free tier for 12 mo |
| ECS Fargate (1 task each) | ~$0.025/hr | Not in free tier |
| ECR storage | ~$0 | Trivial for small images |
| Secrets Manager (1 secret) | $0.40/mo prorated | <$0.01 per demo |
| **Total for a 1-hour demo** | **~$0.05** | |

---

## CI/CD pipeline

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) — triggers on push to `main`, with PRs running lint/typecheck only.

| Job | What it does |
| --- | --- |
| **lint-and-typecheck** | Install deps → `tsc --noEmit` (backend + frontend) → ESLint → build |
| **build-and-push** | Configure AWS creds → ECR login → BuildKit with GHA cache → push backend + frontend tagged with commit SHA *and* `latest` |
| **deploy** | Render new task definitions with the freshly-built image → roll ECS services → wait for stability |

Required GitHub secrets:

| Secret | Purpose |
| --- | --- |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | IAM user with ECR push + ECS update permissions |
| `AWS_REGION` | e.g. `us-east-1` |
| `REACT_APP_API_URL` | Public ALB URL — baked into the React build |

---

## Key implementation details

### Backend
- **Snapshot every 5s** via [`systeminformation`](https://www.npmjs.com/package/systeminformation) — CPU load, active memory ratio, primary-filesystem usage, process uptime, cumulative request count.
- **WebSocket broadcast** to all connected clients on every snapshot, plus a keepalive ping every 30s to survive idle proxies.
- **Retry-on-boot DB init** — Postgres often isn't ready when the backend container starts in Compose / k8s; the schema bootstrap retries 10× with backoff before giving up.
- **Liveness vs readiness** — `/health/live` returns 200 as long as the process is up; `/health/ready` actually pings the DB. Kubernetes and ALB use the right probe.
- **Graceful shutdown** on `SIGTERM`/`SIGINT` — stop the collector, terminate WS clients, drain HTTP, close the pg pool, then exit.

### Frontend
- **Custom `useMetricsStream` hook** that seeds history via REST so charts are populated immediately, then upgrades to live WS broadcast. Exponential-backoff reconnect with stale-detection so the connection pill flips Live → Stale → Reconnecting accurately.
- **Severity color coding** — green <60%, yellow 60–80%, red >80% — applied per-card.
- **HTTP requests chart** plots per-interval *delta* of the cumulative counter, so the line reflects actual activity instead of a monotonically rising number.
- **ErrorBoundary** isolates render crashes from the rest of the UI.

### Terraform
- **`cost_optimized` toggle** ([variables.tf](terraform/variables.tf)) — when true, skips the NAT Gateway (~$32/mo) and runs ECS tasks in public subnets with their own public IPs. Off-by-default would be safer, on-by-default is more honest about what most portfolio reviewers will actually deploy.
- **Path-based routing on the ALB** — single listener, two rules: `/api/*`, `/ws`, `/health*` go to the backend target group; everything else to the frontend.
- **Generated RDS password** stored in Secrets Manager, injected into the task definition via the `secrets` block (never an env var). Execution role has a tightly-scoped `secretsmanager:GetSecretValue` policy on that one ARN.
- **Security groups** form an explicit graph: internet → ALB → frontend/backend → RDS. No 0.0.0.0/0 ingress past the ALB.

---

## API reference

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Aggregate health — DB ping + uptime |
| `GET` | `/health/live` | Liveness probe (process up) |
| `GET` | `/health/ready` | Readiness probe (DB reachable) |
| `GET` | `/api/metrics/current` | Latest in-memory snapshot |
| `GET` | `/api/metrics/history?limit=60` | Chronological history (1–1000) |
| `WS` | `/ws` | Push channel — `{type:'metric', payload}` |

---

## Project structure

```
monitoring-dashboard/
├── docker-compose.yml
├── .env.example
├── .github/workflows/deploy.yml      # CI/CD pipeline
├── backend/                          # Node 20 + Express + ws + Postgres
│   ├── Dockerfile                    # multi-stage, non-root, tini
│   └── src/
│       ├── server.ts                 # bootstrap, WS, graceful shutdown
│       ├── routes/                   # metrics + health
│       ├── services/                 # metricsCollector + database
│       └── types/
├── frontend/                         # React 18 + TS + Recharts (dark theme)
│   ├── Dockerfile                    # multi-stage, nginx production stage
│   ├── nginx.conf
│   └── src/
│       ├── components/               # Dashboard, MetricCard, *Chart, ErrorBoundary
│       ├── hooks/useMetricsStream.ts # WS + REST seed + reconnect logic
│       └── services/api.ts
├── k8s/                              # Namespace, ConfigMap, Secret,
│                                     # Deployments, StatefulSet, Services
└── terraform/                        # VPC, ECS Fargate, ALB, RDS,
                                       # ECR, IAM, Secrets Manager
```

---

## Environment variables

| Variable | Where | Default | Description |
| --- | --- | --- | --- |
| `PORT` | backend | `3001` | HTTP/WS listen port |
| `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USER` / `DB_PASSWORD` | backend | — | Postgres connection — password injected from Secrets Manager in prod |
| `DB_SSL` | backend | `false` | Set `true` for RDS (which enforces SSL) |
| `COLLECTION_INTERVAL_MS` | backend | `5000` | Snapshot cadence |
| `HISTORY_LIMIT` | backend | `60` | Default rows from `/api/metrics/history` |
| `REACT_APP_API_URL` | frontend | `http://localhost:3001` | API base — also used to derive the WS URL |

---

## License

MIT — see [LICENSE](LICENSE).
