# ARCHITECTURE.md — Quoted

## 1. Backend decision (AGENTS.md §9)

**[Fact]** AGENTS.md §9 says architecture follows product requirements; do not assume a backend; do not assume a language; evaluate frontend-only / provider-based / serverless / dedicated / hybrid.

**Decision: a backend is required.** Not because "it's a web app," but because of concrete requirements:

| Requirement (§9 "When a Backend Is Actually Necessary") | Why |
|---|---|
| Secrets / private credentials protected | The agent's Hedera signing key, x402 payment key, ENS writer key, LLM key must never reach the browser. |
| Privileged operations in a trusted environment | The agent signs SaucerSwap V2 transactions, HCS messages, HTS transfers, Scheduled Transactions, ENS records. |
| Server-side authorization / business rules | Mandate limits, risk engine, kill switch, capital caps are enforced server-side, not only in UI. |
| Persistent user-specific data | Mandates, decisions, P&L, fills, mandate fee receipts, ENS linkage. |
| Background jobs / scheduled operations | The market-making loop runs 24/7, independent of a user being online; mandate renewal. |
| Webhooks / event processing | SaucerSwap swap events, Hedera Mirror Node events, incoming payments/fees. |
| Rate limiting / caching | SaucerSwap REST + Mirror Node + LLM rate limits; cached market data. |
| Multi-provider orchestration | Hedera SDK + SaucerSwap + x402 facilitator + ENS + LLM. |

**Runtime / language: TypeScript / Node.js.** Best fit for web + agent + shared types; mature Hedera SDK (`@hiero-ledger/sdk`), viem (EVM + ENS), and x402 ecosystem; single language across frontend, worker, shared. 

**Why alternatives are weaker:**
- **Rust:** strong, but slower to ship a 72h product; Hedera/ENS/x402 ecosystem is TS-first. Not required.
- **Python:** good for quant, but a web + TS + React product is cleaner in TS; no need for the ML ecosystem. Not required.
- **Go:** good network service, but weaker shared types with a TS frontend. Not required.
- **Frontend-only:** cannot protect secrets or run a 24/7 privileged loop. **Rejected.**
- **Serverless only (Vercel functions + cron):** no reliable long-running 24/7 loop, no persistent in-process state, cron granularity; would need a separate scheduler anyway. **Rejected.**
- **Managed backend (Supabase/etc.) alone:** cannot hold/sign keys for privileged on-chain ops or run a custom worker. We use managed Postgres (Supabase) + a small custom worker. 
- **Single monolith:** chosen to reduce ops; frontend and worker are separate processes sharing a DB and package.

**Operational & security tradeoffs:** two deploys (web + worker); secrets only in server env; worker holds hot key (small budget, separate account, kill switch); DB must be backed up; RPC/facilitator are external dependencies. 

**Requirement that justifies the backend:** privileged on-chain signing + 24/7 privileged operation + persistent mandate state + secrets. 

**Architecture recommended: hybrid** — managed web + managed Postgres + a small custom always-on worker, using existing Hedera/SaucerSwap/ENS providers. 

## 2. Components and boundaries

```
                         Quoted
                            │
   Issuer (browser) ──────► apps/web (Next.js, React, TS)
        │  connect wallet, create mandate, view market room, pause/kill
        │  no secrets; reads public on-chain + read-only API + reads app DB via server routes
        ▼
   apps/web server routes ──► Postgres (Supabase)   (read/write app state; no keys returned)
                                  ▲
                                  │ reads/writes
                                  ▼
   apps/agent (Node/TS worker) ── the "desk"
        │  ticks on a schedule; reads SaucerSwap REST + Mirror Node + on-chain; runs risk engine;
        │  signs + submits SaucerSwap V2 txs, HTS transfers, HCS messages, Scheduled Transactions;
        │  pays x402 data; optional LLM context; writes P&L + decisions; registers ENS records
        ▼
   External providers: Hedera (mainnet/testnet JSON-RPC + Mirror Node), SaucerSwap V2 + REST,
                       x402 facilitator, ENS (Ethereum RPC; read + scoped write), LLM API
```

**Boundaries:**
- `apps/web` never holds private keys; never signs on-chain operations for the agent; issuer signs their own wallet actions (connect, allowance approval, mandate fee, kill switch) directly to Hedera.
- `apps/agent` holds only the **agent** key (small budget, separate account, no issuer funds beyond explicitly granted bounded allowances); executes only actions permitted by a mandate + risk limits.
- `packages/shared` holds pure types + pure risk/pricing functions used by both; no secrets; no I/O.
- No direct issuer→agent money path bypassing bounded allowances; no agent path to withdraw issuer funds except returning them on kill.

## 3. Data flow

1. Issuer connects Hedera wallet (frontend). 
2. Issuer creates mandate: picks HTS token + pool, budget, max inventory, target spread, start/stop, kill; signs allowance approvals + mandate fee; app stores mandate; agent records mandate on ENS subname (if permitted). 
3. `apps/agent` ticks: reads pool state + prices + flow + (paid) volatility/flow data via x402; runs deterministic risk engine; optional LLM context; decides `quoted/skipped` + `widen/maintain/narrow`, `rebalance`, `widen`, `reduce`, `pause`, `exit`; executes on SaucerSwap V2; logs decision to HCS + DB; updates P&L. 
4. `apps/web` reads DB + on-chain to render the market room; issuer can pause/kill (server route → agent honors; issuer can also revoke on-chain). 
5. Proof: HashScan links, HCS topic, ENS records, P&L ledger; public read-only page. 

## 4. Stack with pinned major versions

> Versions are majors to pin at kick-off; exact patch chosen in `T01`. Nothing is installed before kick-off.

| Layer | Choice | Major |
|---|---|---|
| Package manager | pnpm | 10 |
| Language | TypeScript | 5 |
| Runtime | Node.js | 22 |
| Web | Next.js (App Router) | 15 |
| UI | React | 19 |
| Styling | Tailwind CSS + hand-built design system (no generic shadcn identity) | 4 |
| Shared logic | `packages/shared` (pure TS) | — |
| DB | Postgres via Supabase | Postgres 16 |
| ORM/driver | choose `postgres` driver or Drizzle at kick-off; pin | — |
| Hedera SDK | `@hiero-ledger/sdk` | 4 |
| EVM / ENS | `viem` | 2 |
| x402 | `@x402/hedera` + facilitator client (Hedera exact scheme) | 2 |
| LLM | provider-agnostic HTTP / `@ai-sdk` (optional); pin at kick-off | — |
| Contracts | **none custom for MVP**; use SaucerSwap canonical contracts + HTS | — |
| Testing | Vitest + Testing Library + Playwright (smoke) | 3 / 16 / 1 |
| Lint/format | ESLint + Prettier | 9 / 3 |

**No Solidity for MVP.** MVP uses canonical SaucerSwap V2 `NonfungiblePositionManager` + `SwapRouter`, HTS tokens, HCS, Scheduled Transactions. A custom vault contract is a **future** hardening step, not MVP. **[Judgement]** This reduces risk in 72h; scoped allowances are bounded.

## 5. Repository layout (created after kick-off)

```
quoted/
├─ apps/
│  ├─ web/                 # Next.js App Router; server routes; UI; no agent key
│  │  ├─ app/              # routes: /, /room/[id], /proof, /how
│  │  ├─ components/       # hand-built UI; not a generic component pile
│  │  └─ lib/              # read-only data access; server route helpers
│  └─ agent/               # always-on Node/TS worker; holds agent key; ticks; signs
│     ├─ src/
│     │  ├─ risk/          # pure risk engine (also in shared); no LLM authority
│     │  ├─ venues/        # SaucerSwap V2 adapter; Hedera adapter
│     │  ├─ data/          # SaucerSwap REST + Mirror Node + x402 data client
│     │  ├─ identity/      # HCS + ERC-8004/HCS-14 + ENS
│     │  └─ loop/          # tick scheduler; kill switch; reconciliation
│     └─ package.json
├─ packages/
│  └─ shared/              # types, pure functions, unit tests
├─ docs/                   # diagrams; README links
├─ build/                  # this planning package (submitted)
├─ .env.example
├─ pnpm-workspace.yaml
└─ README.md
```

**[Judgement]** Monorepo vs single app: a pnpm workspace is slightly more setup but cleanly separates `apps/agent` (secrets, always-on) from `apps/web`. If kick-off time forces simplification, a single app + `agent/` folder is acceptable **only if** secrets never reach the browser; do not change this without stopping. 

## 6. Module responsibilities

| Module | Owns |
|---|---|
| `apps/web` | issuer UX; wallet connection; mandate creation; market room; pause/kill; proof display; no keys |
| `apps/agent/loop` | scheduling; idempotency; reconciliation; kill; safe retries; no double-submission |
| `apps/agent/risk` | mandate enforcement; inventory caps; slippage; stop; risk posture (normal/defensive/paused); no LLM veto |
| `apps/agent/venues` | SaucerSwap V2 mint/increase/decrease/collect/swap; quote; HTS association; WHBAR; HBAR; retries |
| `apps/agent/data` | SaucerSwap REST; Mirror Node; price/flow/volatility; x402 paid calls; caching; staleness detection |
| `apps/agent/identity` | HCS messages; ERC-8004/HCS-14; ENSIP-25/26 read + scoped write; P&L ledger; HashScan links |
| `apps/agent/llm` | optional context + explanation; structured output; never signs; never overrides risk limits |
| `packages/shared` | types; pure pricing/risk functions; event shapes; tests |
| Postgres | mandates; decisions; fills; P&L; receipts; idempotency keys; issuer links |
| Hedera / SaucerSwap / ENS / x402 / LLM | external; provider risk; graceful degradation |

## 7. Environment variable names (no values; `.env.example` ships names only)

**Secrets (server-only, never committed, never logged):**
`HEDERA_AGENT_PRIVATE_KEY`, `HEDERA_AGENT_ACCOUNT_ID`, `HEDERA_OPERATOR_PRIVATE_KEY`, `HEDERA_OPERATOR_ACCOUNT_ID`, `X402_PAYMENT_KEY`, `X402_DATA_API_KEY`, `ENS_AGENT_WRITER_KEY`, `LLM_API_KEY`, `DATABASE_URL`, `DATABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`.

**Non-secret config:**
`HEDERA_NETWORK` (`testnet`|`mainnet`), `HEDERA_JSON_RPC_URL`, `HEDERA_MIRROR_NODE_URL`, `HEDERA_HASHSCAN_URL`, `HEDERA_LEDGER_ID`, `SAUCERSWAP_API_URL`, `SAUCERSWAP_TESTNET_API_URL`, `SAUCERSWAP_V2_FACTORY`, `SAUCERSWAP_V2_POSITION_MANAGER`, `SAUCERSWAP_V2_SWAP_ROUTER`, `SAUCERSWAP_V2_QUOTER`, `SAUCERSWAP_V2_LP_NFT`, `X402_FACILITATOR_URL`, `X402_NETWORK`, `X402_ASSET`, `X402_PAY_TO`, `X402_DATA_API_URL`, `X402_MAX_SPEND_PER_TICK`, `HCS_TOPIC_ID`, `ERC8004_REGISTRY`, `HCS14_...`, `ENS_RPC_URL`, `ENS_NAME`, `ENS_RESOLVER`, `ENS_CHAIN`, `LLM_BASE_URL`, `LLM_MODEL`, `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_HEDERA_NETWORK`, `NEXT_PUBLIC_ENS_NAME`.

**Safe to expose to browser (`NEXT_PUBLIC_*` only):** app URL, network name, ENS name, HCS topic id, public contract ids. **Never** `NEXT_PUBLIC_*` keys.

## 8. Deploy target

- **apps/web:** Vercel (Next.js), production + preview. Live from day one; deploy early.
- **apps/agent:** Fly.io (small always-on machine, persistent; secrets in `fly secrets`; separate app). 
- **DB:** Supabase Postgres (free tier sufficient for 72h; backups).
- **CI:** none required for 72h; `pnpm check` + tests before commit; deploy via platform. 

**[Judgement]** Chosen for simplicity + reliability + low cost + separation of secrets from browser. No Kubernetes; no custom VPS. 

## 9. Failure handling & observability (summary)

Graceful degradation; explicit states; no silent fallback; reconciliation from on-chain truth; kill switch; no action if data stale; structured logs without secrets; HCS + DB audit. Full list in `DECISIONS.md` + `DESIGN.md` failure states + `TASKS.md`. 

## 10. Security boundaries (summary)

Browser never sees agent key; issuer signs own actions; bounded allowances; no custom contract in MVP; no LLM signing; no arbitrary recipient; no draining; slippage + inventory + per-tx + daily caps; input validation; no secrets in logs/repo; x402 verification; provider failover; no MEV assumption (Hedera fair ordering + slippage). Full review task in `TASKS.md`. AGENTS.md §16.
