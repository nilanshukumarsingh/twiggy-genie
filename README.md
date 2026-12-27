# Twiggy Genie

**Order intelligently. Anywhere.**

Twiggy Genie is a full-stack AI food ordering platform combining a Next.js workspace, a Fastify + PostgreSQL commerce backend, a strict server-side diet and allergen safety engine, an atomic confirmation boundary, a live SSE order lifecycle simulator, and a remote **Model Context Protocol (MCP)** server over Streamable HTTP.

## Architecture

```mermaid
flowchart LR
  Web["Next.js Web App (apps/web)"] --> API["Fastify API (apps/api)"]
  Ext["MCP Inspector / External Client"] -->|Streamable HTTP + Bearer| MCP["/mcp Server (packages/mcp)"]
  API --> Agent["Genie AI Agent (packages/agent)"]
  Agent -->|Official MCP Client over HTTP| MCP
  API --> Commerce["Commerce & Safety Engine (packages/commerce)"]
  MCP --> Commerce
  Commerce --> DB["PostgreSQL + Prisma (packages/db)"]
  Sim["Order Simulator"] --> DB
  Sim -->|SSE /api/orders/:id/events| Web
```

## Key Features

- **Real Remote MCP Server (`/mcp`)**: Streamable HTTP endpoint using the official `@modelcontextprotocol/sdk`, exposing 8 strictly typed tools (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`).
- **Genie AI Agent**: Connects exclusively to `/mcp` using the user's Bearer token — never bypasses MCP to touch database repositories. Supports English and Hinglish, multi-turn conversation state, expandable MCP tool traces, and voice input where supported.
- **Deterministic Diet & Allergen Safety Engine**: Enforced server-side on every `add_to_cart` and `place_order` call (`veg`, `jain`, `eggetarian`, `nonveg`, normalized allergen exclusions, closed-restaurant blocking, and unknown-allergen protection).
- **Secure Confirmation Boundary**: `preview_order` creates an immutable cart snapshot and cryptographically random `confirmationId` with short TTL bound to `userId` and `cartVersion`. `place_order` consumes it atomically inside a serializable PostgreSQL transaction with double-submit protection and a separate high-value approval step above INR 2,000.
- **Prompt-Injection Defense**: Untrusted restaurant descriptions (including 8 real injection payloads in the seeded catalog) are sanitized and strictly separated from trusted agent instructions.
- **Live Order Tracking**: Deterministic simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`) streaming live updates via authenticated SSE (`/api/orders/:id/events`).
- **Modern UI & Smooth Custom Cursor**: Dark/light theme workspace with coral accent, original SVG Genie lamp logo, spring-smoothed custom desktop cursor (disabled cleanly on touch/reduced-motion), embedded rich chat cards, and a persistent cart panel.

## Monorepo Structure

```text
twiggy-genie/
  apps/
    api/          # Fastify REST API + /mcp Streamable HTTP + SSE
    web/          # Next.js App Router frontend
  packages/
    shared/       # Error types, paise money math, ETA, normalizers, prompt sanitizer
    db/           # Prisma schema, client, idempotent dataset seed
    commerce/     # Safety policy, search, cart, atomic orders, simulator
    mcp/          # Remote MCP server registering 8 required tools
    agent/        # Genie AI agent (official MCP HTTP client + Gemini/router)
    evals/        # Reproducible contract & agent evaluation runner
  data/raw/       # Canonical restaurants.json, dishes.json, intents.json
  scripts/        # Dataset verification & MCP smoke test scripts
  tests/          # Vitest unit, integration, and security tests
  docs/           # Dataset analysis & engineering walkthrough
```

## Quick Start

### 1. Install dependencies
```bash
pnpm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Update DATABASE_URL and JWT_SECRET as needed
```

### 3. Start PostgreSQL (optional via Docker)
```bash
docker compose up -d
```

### 4. Generate Prisma client, push schema, and seed the dataset
```bash
pnpm db:generate
pnpm db:push
pnpm db:seed
```

### 5. Run the API & Web apps
```bash
pnpm dev:api   # http://localhost:4000 (MCP: http://localhost:4000/mcp)
pnpm dev:web   # http://localhost:3000
```

## Test Token Endpoint

Generate a fresh, isolated user and Bearer token usable directly with `/mcp`:

```bash
curl -X POST http://localhost:4000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bengaluru","budget":500}'
```

Response:
```json
{
  "token": "<valid bearer token>"
}
```

## MCP Inspector Connection

- **Transport:** Streamable HTTP
- **URL:** `http://localhost:4000/mcp` (or `https://YOUR-API-DOMAIN/mcp`)
- **Header:** `Authorization: Bearer <TOKEN>`

### Registered Tools (8)

| Tool | Required Args | Purpose |
| --- | --- | --- |
| `search_restaurants` | — | Filter grounded restaurants & dishes by city, cuisine, rating, price, spice, ETA, and user safety profile |
| `get_menu` | `restaurantId` | Retrieve menu items with prices, allergens, spice level, and safety eligibility |
| `add_to_cart` | `dishId` | Add/update cart item with strict server-side safety, open status, and single-restaurant checks |
| `view_cart` | — | Return current cart items, GST, delivery fee, ETA, and warnings |
| `preview_order` | — | Create immutable snapshot and return `confirmationId`, total, ETA, and expiration |
| `place_order` | `confirmationId` | Atomically place simulated order using valid unconsumed confirmation ID |
| `track_order` | `orderId` | Fetch current lifecycle status and transition history |
| `cancel_order` | `orderId` | Cancel an order while in `PLACED` or `ACCEPTED` status |

## Measured Evaluation Results (`reports/eval-results.md`)

Executed live against the Neon PostgreSQL database (`120` restaurants, `3,000` dishes) via `/api/eval/token` + Streamable HTTP `/mcp` across all `40` intents:

| Metric | Result |
| --- | --- |
| Suite | `contract` (direct `/mcp` invariants) |
| Cases Executed | `40` |
| Task Success Rate | **100%** (`40/40` passed) |
| Constraint Violations | **0** |
| Avg / Median Tool Calls | `2` / `2` |
| Avg / p95 Latency | `7,076ms` / `10,153ms` (remote SSL Neon `us-east-2`) |
| Tokens / Estimated Cost | `N/A` (deterministic contract suite — no LLM calls) |

## Verification & Evaluation Commands

```bash
pnpm typecheck          # Strict TypeScript check across all packages
pnpm test:unit          # Unit tests (safety policy, money, ETA, prompt defense)
pnpm build              # Production build for all packages and apps
pnpm mcp:smoke          # Protocol-level MCP smoke & cross-user isolation test
pnpm eval:contract      # Live /mcp contract evaluation across all 40 intents
pnpm eval:agent         # End-to-end Genie agent evaluation across intents
```

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System boundaries, threat model, concurrency, and design decisions
- [docs/DATASET_ANALYSIS.md](./docs/DATASET_ANALYSIS.md) — Verified dataset schema, distributions, and injection payloads
- [docs/WALKTHROUGH.md](./docs/WALKTHROUGH.md) — Engineering deep dive on confirmation security, safety enforcement, and tradeoffs

## Known Limitations

- Orders are **simulated** (no real payment processing).
- Allergen checks rely on ingredient metadata only and cannot guarantee zero kitchen cross-contact.
- When `GOOGLE_GENERATIVE_AI_API_KEY` is not set, Genie runs a deterministic intent router that still executes every action through the real `/mcp` HTTP transport.
