# Hotel Offer Orchestrator

A TypeScript service that queries two hotel suppliers in parallel through Temporal, selects the cheapest offer for each hotel, and caches the resulting offers in Redis. The repository includes runnable supplier mocks, an HTTP API, a Temporal worker, and local infrastructure for the complete stack.

## Architecture

```mermaid
flowchart LR
  Client[HTTP client] --> API[Express API]
  API --> HC[Hotel controller]
  HC --> HS[Hotel service]
  HS --> Repo[Redis hotel repository]
  HS --> Agg[Temporal hotel aggregator]
  Agg --> TS[Temporal server]
  TS --> Worker[Temporal worker]
  Worker --> A[Supplier A mock]
  Worker --> B[Supplier B mock]
  Worker --> Select[Offer selector]
  Select --> TS
  Repo --> Redis[(Redis)]
  TS --> PG[(PostgreSQL)]
```

Supplier HTTP calls live in Temporal activities so I/O failures can be retried independently and recorded in workflow history. The workflow runs the supplier activities concurrently and applies the deterministic selector to the results. Redis stores each selected hotel as a hash and maintains a sorted set by price, allowing price-range queries to run in Redis with `ZRANGEBYSCORE`.

## Folder structure

```text
src/
  config/       Validated environment configuration
  controllers/  HTTP request validation and response mapping
  domain/       Hotel types and pure offer selection
  infrastructure/ Redis connection
  mocks/        Static supplier data
  repositories/ Redis and mock data repository implementations
  routes/       API and mock supplier routes
  services/     Hotel orchestration and health checks
  temporal/     Activities, workflow, worker, and client aggregator
  utils/        Logger and application errors
tests/           Unit and API integration tests
postman/         Postman collection and environment
```

## Prerequisites

- Docker Engine/Desktop with Docker Compose v2, or Node.js 20.3+ and npm for local development.
- No external Temporal or Redis installation is needed when using Compose.

## Run the complete stack with Docker

From the project root, run:

```sh
docker compose up --build
```

Compose starts Redis, PostgreSQL, Temporal, the Temporal UI, the API, and the worker on one network. The API and worker retry Temporal connections with capped exponential backoff. The API is available at `http://localhost:3000`; the Temporal UI is at `http://localhost:8080`.

To run in the background:

```sh
docker compose up --build -d
docker compose ps
```

Stop the stack with `docker compose down`. Add `-v` only when you also want to remove the persisted Temporal PostgreSQL data.

## Run locally without Docker

Start Redis and a Temporal server first. For a quick Temporal development server, install and run the Temporal CLI separately. Then:

```sh
cp .env.example .env
npm ci
npm run build
npm start
```

In a second terminal, start the worker:

```sh
npm run start:worker
```

For source watch mode, use `npm run dev` and `npm run dev:worker` in separate terminals. The default `.env.example` addresses assume local Redis and Temporal services.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | API listen port |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection URL |
| `TEMPORAL_ADDRESS` | `localhost:7233` | Temporal frontend address |
| `TEMPORAL_TASK_QUEUE` | `hotel-offer-queue` | Queue polled by the worker |
| `SUPPLIER_BASE_URL` | `http://localhost:3000` | Base URL used by supplier activities |
| `CACHE_TTL_SECONDS` | `300` | Redis offer cache lifetime |
| `SUPPLIER_A_DOWN` | `false` | Makes supplier A mock return HTTP 503 when `true` |
| `SUPPLIER_B_DOWN` | `false` | Makes supplier B mock return HTTP 503 when `true` |
| `POSTGRES_PASSWORD` | `temporal-dev-password` | Local Compose PostgreSQL password; change for shared environments |

Compose overrides the service addresses to use the Compose network (`redis`, `temporal`, and `api`). The example PostgreSQL password is for local development only.

## API

### Get hotel offers

```sh
curl "http://localhost:3000/api/hotels?city=delhi"
curl "http://localhost:3000/api/hotels?city=delhi&minPrice=7000&maxPrice=9000"
curl "http://localhost:3000/api/hotels?city=jaipur"
```

Successful responses are arrays shaped like:

```json
[
  {
    "name": "Holtin",
    "price": 7200,
    "supplier": "Supplier A",
    "commissionPct": 12
  }
]
```

Hotel names are deduplicated case-insensitively. The lower priced offer wins; when prices tie, Supplier A wins. Unknown cities return `[]`. Missing cities, invalid numeric prices, negative bounds, or a minimum above the maximum return HTTP 400 with `{ "error", "details" }`.

### Health

```sh
curl "http://localhost:3000/health"
```

The endpoint checks the supplier mock endpoints, Redis, and Temporal and reports status and latency for each. It returns HTTP 200 when all checks are up and HTTP 503 otherwise.

### Supplier mock endpoints

```sh
curl "http://localhost:3000/supplierA/hotels?city=delhi"
curl "http://localhost:3000/supplierB/hotels?city=delhi"
```

To simulate an outage, set `SUPPLIER_B_DOWN=true` in the environment and restart the API (`docker compose up -d --force-recreate api worker`). The supplier B endpoint then returns HTTP 503; the Temporal workflow still returns Supplier A offers. Set it back to `false` and recreate the services to restore it.

## Tests and quality checks

```sh
npm test
npm run build
npm run lint
```

The unit suite covers Redis price filtering, service cache behavior, and deterministic offer selection. API integration tests use Supertest with mocked repository, aggregator, and health dependencies.

## Postman

Import `postman/hotel-offer-orchestrator.postman_collection.json` and `postman/hotel-offer-orchestrator.postman_environment.json`. Select the environment and run the collection. The `Supplier Down` folder explains the outage toggle and includes a request that expects Supplier B to return HTTP 503.

## Design decisions

- **Activities contain supplier I/O:** Temporal can retry each supplier independently and persist activity outcomes. The workflow itself stays deterministic and only combines activity results.
- **Sorted set for price:** Redis `ZRANGEBYSCORE` filters on the server and returns offers in ascending price order without loading every cached hotel into the API process.
- **Hashes for offer records:** Each hotel hash stores the exact fields needed by the API response, while the sorted set contains references to those hashes.
- **Dependency injection at the API boundary:** `createApp` accepts its controller and logger, and `HealthService` accepts checkers, keeping route behavior straightforward to integration-test.
