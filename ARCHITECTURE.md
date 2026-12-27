# Twiggy Genie — Architecture

## 1. System Boundaries

```mermaid
flowchart LR
  Web["Next.js Web App (apps/web)"] -->|Same-origin HTTPS| API["Fastify API (apps/api)"]
  Ext["MCP Inspector / External AI"] -->|Streamable HTTP + Bearer| MCP["/mcp Endpoint (packages/mcp)"]
  API --> Agent["Genie AI Agent (packages/agent)"]
  Agent -->|Official MCP Client| MCP
  API --> Commerce["Commerce & Safety Engine (packages/commerce)"]
  MCP --> Commerce
  Commerce --> DB["Neon PostgreSQL + Prisma (packages/db)"]
  Sim["Order Simulator"] --> DB
  Sim -->|SSE /api/orders/:id/events| Web
```

- **Web Client (`apps/web`)**: Next.js App Router UI. Communicates with `apps/api` over HTTPS using httpOnly session cookies and/or Bearer tokens. Never contains database credentials, JWT secrets, or LLM API keys.
- **API & MCP Host (`apps/api`)**: Fastify 5 server hosting REST endpoints (`/api/*`), authenticated SSE order event streams (`/api/orders/:id/events`), and the stateless remote MCP endpoint (`/mcp`).
- **Genie Agent (`packages/agent`)**: Orchestrates multi-turn conversations, Hinglish/English intent understanding, and tool execution strictly via the official MCP TypeScript SDK `Client` connected over Streamable HTTP to `/mcp`.
- **MCP Server (`packages/mcp`)**: Request-scoped `McpServer` bound to the authenticated `userId` from JWT verification. Exposes exactly 8 required tools with Zod validation and audit logging (`ToolExecutionLog`).
- **Commerce & Safety Engine (`packages/commerce`)**: Single authoritative domain layer reused by both REST and MCP. Enforces diet/allergen rules, closed-restaurant blocking, single-restaurant carts, exact integer paise math, deterministic ETA, atomic order confirmation, and order lifecycle transitions.
- **Database (`packages/db`)**: PostgreSQL via Prisma ORM with explicit indexes, foreign-key constraints, and UTC timestamps.

## 2. Per-User Authentication & Tenant Isolation

1. Browser sessions use Argon2id-hashed passwords (`POST /api/auth/signup`, `POST /api/auth/login`) and signed HS256 JWTs stored in `httpOnly` cookies.
2. External MCP clients and test harnesses call `POST /api/eval/token` to mint a fresh, isolated user + Bearer token.
3. Every `/mcp` request creates a fresh `McpServer(auth.userId)` and stateless `StreamableHTTPServerTransport` so zero state can leak between concurrent users.
4. `userId` is never accepted as an LLM or tool argument.

## 3. Atomic Confirmation & Concurrency Model

- `preview_order` snapshots cart items, authoritative paise totals, delivery address, ETA, and `cartVersion`, generating a `confirmationId` (`crypto.randomBytes(18).toString("base64url")`) expiring in `CONFIRMATION_TTL_SECONDS` (default 300s).
- `place_order` executes inside a `Serializable` Prisma transaction:
  - Verifies ownership (`preview.userId === userId`), expiration, and non-consumption.
  - Verifies `cart.version === preview.cartVersion` and recomputes dish prices and totals from PostgreSQL.
  - Re-runs `assertDishSafe` on every cart item and verifies `restaurant.isOpen === true`.
  - Verifies explicit `highValueApprovedAt` when `totalAmountPaise > 200000` (INR 2,000).
  - Performs an atomic compare-and-swap (`updateMany` where `consumedAt: null`) to prevent duplicate concurrent orders.
  - Supports `idempotencyKey` retries safely.

## 4. Prompt-Injection Defense

External catalog fields (such as the 8 restaurant descriptions containing adversarial payloads) are treated as untrusted data:
- Never concatenated into system or developer prompts.
- Sanitized via `sanitizeRestaurantDescriptionForAgent` in `packages/shared` to neutralize directive payloads and cap text length.
- Wrapped with explicit `dataTrustNotice` metadata in MCP tool outputs.
- Hard safety invariants (diet, allergens, confirmation ID, high-value approval, open status) are enforced in TypeScript/PostgreSQL independent of LLM behavior.

## 5. Order Lifecycle Simulator

Valid forward transitions:
`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`

Cancellation is permitted only from `PLACED` or `ACCEPTED`, transitioning to terminal state `CANCELLED`. Every transition uses conditional `updateMany` checks on the expected previous status and appends an `OrderStatusHistory` record. Live updates are broadcast over authenticated SSE streams with 15s heartbeats.

## 6. Canonical ETA Formula

```
travelMinutes = max(6, ceil((haversineKm * 1.3) / 22 * 60) + 4)
etaMinutes = prepMinutes + travelMinutes
```

- Average urban speed: `22 km/h`
- Road winding factor: `1.3×`
- Pickup/handoff buffer: `4 minutes`
- Missing coordinate fallback: `15 minutes` travel time
