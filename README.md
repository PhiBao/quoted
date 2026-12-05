# Quoted

**The market maker for tokens too small to deserve one.**

A live **Hedera testnet** market desk: the agent reads a policy from its ENSv2 name, quotes a bid/ask from on-chain reserves, checks inventory against a 20 HBAR desk budget, and either holds, adds liquidity, or rebalances with a real SaucerSwap V1 transaction. Every decision is written to Hedera Consensus Service. The core flow runs for real; nothing is faked.

- **Live app:** https://quoted-desk.fly.dev
- **Market room:** https://quoted-desk.fly.dev/room
- **Proof:** https://quoted-desk.fly.dev/proof
- **Agent:** https://hashscan.io/testnet/account/0.0.11729038
- **HCS ledger:** https://hashscan.io/testnet/topic/0.0.11745298
- **ENS:** https://sepolia.app.ens.domains/quoted-desk.eth
- **Repo:** https://github.com/PhiBao/quoted

## Try it in 60 seconds

1. Open the **market room**: https://quoted-desk.fly.dev/room
2. Read the live bid/ask, spread, inventory skew, LP value, and the ENS `desk-policy`.
3. Click **Run agent tick**. The agent re-reads ENS + the SaucerSwap pair, then holds, adds liquidity, or rebalances. A hold is a decision; an action produces a real transaction.
4. Open **Proof** and verify the HCS message, agent account, and ENS records without trusting the UI.

## Product

### What it is

Quoted is an autonomous market desk for a long-tail HTS pair. It does not ask a human to place quotes. Its rules live in an ENSv2 text record, its prices come from live pool reserves, its inventory is capped by a 20 HBAR desk budget, and its decisions are ordered on HCS.

### Who it is for

The initial user is a **small HTS token issuer** with a real product but under ~$250k of pool liquidity and no human market maker. The current build is an **operator console** for that desk; issuer onboarding and custody are not built yet.

### Problem

A small HTS token often has a wide spread or no bid. Investors cannot exit without moving the price. The current workarounds are to seed a pool and hope, run mercenary liquidity mining, or pay a human market maker $5k–$10k/month with opaque terms.

### Value proposition

A verifiable two-sided desk at a size human firms ignore: a public quote, a bounded inventory, a real liquidity position, and a decision ledger anyone can read. The operator can stop it with one kill switch.

### Why now

Hedera's tokenization wave (tokenized stocks and RWAs), SaucerSwap V1/V2, and ENSv2's agent-identity model make a small, self-describing desk possible. ENSv2 name resolution and text records are live on Sepolia; the agent reads its policy from that name at runtime.

### Key insight

**The agent's operating rules should live in its name, not in a dashboard.** `quoted-desk.eth` carries `desk-policy`; any client can resolve it. The desk is discoverable, configurable, and auditable before it touches a market.

## Experience

**Primary workflow:** open the room → read the quote and policy → run a tick or leave auto on → watch the decision and transaction → kill if needed.

**Activation moment:** the quote is live, the inventory skew is visible against a budget, and clicking a tick produces either a reasoned hold or a real SaucerSwap transaction with an HCS receipt.

**Important interactions:** Run agent tick; Toggle auto; Kill switch; verify proof; open the ENS name.

**Differentiation:** most agent demos are a chat or a paid API. This one has a live two-sided quote, an inventory rule, a real DEX action, and an ENS-published policy.

## How the agent decides

![Quoted decision loop: read ENS policy and pool, quote, check inventory, act on SaucerSwap, write HCS](docs/diagrams/decision-loop.svg)

*Figure 1 — The loop is deterministic. ENS supplies the desk policy; SaucerSwap supplies the market; HCS records the result. No LLM is on the signing path.*

- **Read:** `desk-policy` from ENSv2 + pair reserves from SaucerSwap V1.
- **Quote:** mid from reserves; spread `150 bps + 2 × volatility`, capped at 450 bps; sizes from balances.
- **Decide:** hold / add liquidity / buy sauce / sell sauce. Inventory skew is measured against the 20 HBAR desk budget.
- **Act:** wrap HBAR → WHBAR, approve, wait for each receipt, swap or add liquidity on SaucerSwap V1.
- **Prove:** write `{kind, posture, note, tx, at}` to HCS; show it as plain text, not raw JSON.

## Innovation

This is not “AI + a database.” The novel part is the **policy-bearing identity**:

- The agent's budget, max LP and spread policy are stored on **ENSv2** and read at runtime.
- The quote is computed from **live on-chain reserves**, not a cached chart.
- The action is a **real SaucerSwap transaction** on Hedera testnet, signed by a separate agent key.
- The decision is **ordered on HCS** and can be checked without the app.
- The quote is **indicative** and labelled as such; there are no hidden fills.

What was previously manual — reading a pool, sizing inventory, rebalancing, and keeping a decision log — is one loop with a public identity and a public record.

## Architecture

![Quoted architecture: browser, server-held agent key, Hedera testnet, ENSv2 policy](docs/diagrams/architecture.svg)

*Figure 2 — The browser has no keys. The Fly server holds the agent key. ENS is read at runtime; Hedera settles and records.*

- **Runtime:** one Fly.io app, Node 22 + TypeScript, server-rendered HTML + JSON. `min_machines_running = 0`; cold start is accepted.
- **Hedera:** `@hiero-ledger/sdk` for HCS; `viem` for Hedera EVM (SaucerSwap V1), account and token balances.
- **ENS:** Sepolia ENSv2 registry + a minimal custom resolver; the name resolves through the Universal Resolver and the official ENS App.
- **No database:** `.runtime.json` holds operator state; HCS and on-chain state are the durable record.
- **No financial contract:** the only Solidity is an owner-only ENS text resolver. No vault, no custody, no token.

**Backend decision (AGENTS.md §9):** a backend is required for the agent private key, 24/7 privileged signing, mandate/policy enforcement and a server-side loop. TypeScript on Fly is the simplest fit; a frontend-only or serverless-only design cannot hold the key or run the loop reliably.

### Repository layout

```
src/server.ts        HTTP app, market room, proof, API, decision loop
src/strategy.ts      pure quote / inventory / action rules
src/agent.ts         Hedera + SaucerSwap execution, HCS, balances
src/*.test.ts        strategy tests
contracts/           minimal ENS resolver (owner-only text records)
docs/diagrams/       architecture + decision loop
docs/planning/       pre-kickoff plan (disclosure; implementation notes inside)
public/styles.css    design system
```

## Hackathon relevance

### Selected track and partner prizes

- **Hedera — Smartest DeFi Agent.** A clear decision and a real DeFi action on Hedera testnet: live quote → inventory decision → SaucerSwap swap/liquidity. Testnet is explicitly allowed by the track.
- **ENS — Best Integration of AI Agents with ENSv2.** `quoted-desk.eth` is registered on Sepolia, resolves through the Universal Resolver, and its `desk-policy` is read by the agent at runtime.
- **Not applied:** Most Profitable Agent (no external revenue), Uniswap (not used), Tachi (not used). Two partner prizes; the event allows three.

### Sponsor integration map

| Sponsor | Necessary job | Exact files / lines |
|---|---|---|
| **Hedera** | Agent account, HCS decision ledger, HTS balances, SaucerSwap V1 execution, real testnet economics | `src/agent.ts:57` (HCS submit); `src/agent.ts:74` (market state); `src/agent.ts:102` (add liquidity); `src/agent.ts:122` (buy); `src/agent.ts:136` (sell); `src/server.ts:67` (tick) |
| **ENS** | Portable agent identity, policy, discovery, reputation surface | `src/server.ts:32` (`readPolicy`); `src/server.ts:138` (`/api/ens`); `src/server.ts:145` (policy in status); `contracts/src/QuotedResolver.sol:12` (setText) |

### How it addresses the judging criteria

| Criterion | What the build shows |
|---|---|
| **Technicality** | Real Hedera account, HCS, HTS tokens, SaucerSwap V1, receipt-safe execution, ENSv2 resolution + runtime policy, tests. |
| **Originality** | A long-tail HTS market desk whose rules live in its ENS name; not another x402 data API or generic marketplace. |
| **Practicality** | Works end to end on testnet for an operator today. **Honest gap:** no issuer onboarding, no external revenue. |
| **Usability** | One room: quote, policy, inventory, P&L, decisions, kill. No wallet needed to inspect. |
| **WOW** | Resolve the name, read the policy, click a tick, watch a real SaucerSwap action and its HCS receipt. |

## Provenance

- Built fresh on **December 5, 2026** for ETHGlobal Agentic Markets (Classic track). No pre-existing project code or assets were reused.
- **AI-assisted.** The planning package is in `docs/planning/`; the root README describes what actually shipped, including the divergences from that plan.
- Libraries used: `@hiero-ledger/sdk`, `viem`, `dotenv`, `tsx`, TypeScript, Foundry (for the small resolver).
- No secrets are in git history. `.env` is gitignored and excluded from Docker; `.env.example` lists names only.

## Running

```bash
pnpm install
cp .env.example .env    # fill names; never commit
pnpm check              # TypeScript
pnpm test               # strategy unit tests
pnpm start              # http://localhost:3000
pnpm smoke              # against the live app (BASE=... to override)
```

Required env names: `HEDERA_AGENT_ACCOUNT_ID`, `HEDERA_AGENT_PRIVATE_KEY`, `HCS_TOPIC_ID`, `HEDERA_JSON_RPC_URL`, `HEDERA_MIRROR_NODE_URL`, `ENS_NAME`, `ENS_REGISTRY`, `ENS_RESOLVER`, `ENS_RPC_URL`, `START_HBAR`.

Deploy: `fly deploy -a quoted-desk --ha=false`. `fly.toml` sets `min_machines_running = 0` and auto-stop.

## Demo

1. **Room** — live quote, ENS policy, inventory, LP value, test P&L, decision log.
2. **Run agent tick** — a real decision. It may hold; that is honest. A hold is not an action.
3. **Proof** — HCS topic, agent account, ENS name, records.
4. **ENS** — open the name in the official ENS App and read `desk-policy`.
5. **Kill** — the operator can stop new actions; the HCS log records it.

No video is produced in this repository. The event video is a separate founder decision.

## Verification

| Claim | Status | Evidence |
|---|---|---|
| Agent account + key | **Real** | `0.0.11729038` on Hedera testnet, ECDSA |
| HCS decision ledger | **Real** | topic `0.0.11745298`; boot + add-liquidity message |
| SaucerSwap V1 swap / liquidity | **Real** | latest action tx `0xba89a3172361d4374c545df965e598b6c34d4fbfadab6dc00e3de63ad48d9b5e` |
| Live quote / spread / inventory | **Real read/computed** | `/api/quote`, `/api/status` |
| Decision loop | **Real** | `/api/tick`, auto every 5 min, HCS |
| Kill switch | **Real (testnet)** | `/api/kill`, HCS |
| ENSv2 name | **Real (Sepolia)** | `quoted-desk.eth`, owner + resolver on-chain |
| ENSv2 records | **Real (Sepolia)** | `agent-context`, `agent-endpoint[https]`, `url`, `description`, `desk-policy` |
| ENS at runtime | **Real** | `readPolicy` in `src/server.ts:32` |
| Test P&L | **Derived, testnet** | inventory value vs a 1010 HBAR start; not revenue |
| Issuer funds / external revenue | **Not built** | labelled |
| Mocked / simulated | **None** | no fake fill, no fake revenue, no fake HCS |

## Security and reliability

See `docs/SECURITY.md`.

- **Key isolation:** the browser never receives the agent key; only the Fly server signs.
- **Bounded actions:** a 20 HBAR desk budget, max 6 HBAR LP target, 2-minute action cooldown, kill switch, fixed code paths.
- **Receipt safety:** every wrap/approve/swap waits for a receipt before the next step; prevents the nonce race that caused an earlier failed swap.
- **ENS write model:** the resolver is owner-only; the name owner is a separate EVM key. This is not a standard ENSv2 PermissionedResolver/EAC; that is a known limitation.
- **Public endpoints:** `/api/tick`, `/api/auto` and `/api/kill` are public on this testnet demo. `/api/tick` can spend the test balance; do not use with real funds.
- **Failure handling:** RPC, ENS, pool or receipt failures return explicit errors; the UI does not claim success. If ENS is unreachable, the agent falls back to default policy.
- **Not protected yet:** no issuer custody, no on-chain revoke, no authentication, no financial contract audit.

## Limitations and roadmap

- **Testnet only.** Mainnet is not required by the Hedera/ENS tracks; it is bonus only and is not used.
- **No external revenue / issuer.** The Most Profitable track is not claimed.
- **No standard ENSv2 PermissionedResolver/EAC.** The name resolves and records work; ENSIP-25/28/31 are not implemented.
- **SaucerSwap V1 only.** No V2 concentrated range or order book; the quote is indicative.
- **Test P&L, not business P&L.** It values inventory vs 1010 HBAR; no revenue recognition.
- **No video.** Founder decision.

Next: issuer mandate + custody, external counterparty fee, ENSIP-25/28/31, standard PermissionedResolver, and a real business P&L.
