# Quoted

**The market maker for tokens too small to deserve one.**

A live **Hedera testnet** desk: an agent account that quotes from on-chain reserves, manages a SaucerSwap V1 liquidity position, rebalances inventory within a budget, writes every decision to HCS, and can be killed. No fake fills, no fake revenue.

- **Live app:** https://quoted-desk.fly.dev
- **Proof:** https://quoted-desk.fly.dev/proof
- **Market room:** https://quoted-desk.fly.dev/room
- **Repo:** https://github.com/PhiBao/quoted

## Try it in 60 seconds

1. Open the **market room**: https://quoted-desk.fly.dev/room
2. Click **Run agent tick** — the agent reads the live pair, computes a bid/ask + spread, checks inventory skew against the ENS desk policy, and either holds, adds liquidity, or rebalances with a real swap.
3. Open **Proof** — the HCS decision log, agent account, ENSv2 name, and real txs are public.

## Proof links

- **Agent account:** https://hashscan.io/testnet/account/0.0.11729038
- **Decision ledger (HCS):** https://hashscan.io/testnet/topic/0.0.11745298
- **Real swap tx:** `0xc534d25f67c6f4267f4cdb44b186f61949672001c819ddc9da35fd501bd8f2a6`
- **Real liquidity tx:** `0xe0276973098e3e5503087acd893eb7480c860fe64b9d7d91b68b4b2ae6bd0a75`
- **SaucerSwap V1 pair (WHBAR/SAUCE testnet):** `0xfe7cc3ceb7b1128bfc3889184e2d5561bf74bfb3`
- **ENSv2 name:** `quoted-desk.eth` (Sepolia) — registration tx `0xdae5892fb4d700c998c720514eae4f864777f053ac57f4483ef97ed898aeac57` (ENS App deployment, Sepolia)
- **ENSv2 records:** resolver `0xF213D4f5811493576D759E2409FEbF4eF6F7d046`; `agent-context`, `agent-endpoint[https]`, `url`, `description` set on-chain
- **ENS owner/resolver:** `0xDbFe…E349` / `0xF213…d046`

**Honest status:** this is a **testnet** build. The agent account, HCS ledger, live quote, decision loop, swap, liquidity, ENSv2 identity, and kill switch are real. **Not real yet:** issuer funds and external revenue. P&L is a testnet inventory value vs a 1010 HBAR start, not a business result.

## What it does today

- A live **market room** with mode, HBAR/SAUCE balances, LP value, inventory skew vs the desk budget, bid/ask/spread, test P&L, and a real **kill switch**.
- **Decision loop:** deterministic quote + inventory rules, ENS `desk-policy` read at runtime, cooldown, and real on-chain execution (hold / add liquidity / buy or sell sauce).
- **HCS decision ledger:** each decision and reason is written to Hedera Consensus Service and shown as plain text, not raw JSON.
- **Real SaucerSwap V1 execution:** wrap HBAR → WHBAR, approve, wait for receipts, swap, and add liquidity, signed by a **separate agent key**.
- **Proof page:** logged-out links to HashScan, HCS, and the ENS name.

## Architecture

- **Single Fly.io app** (`quoted-desk.fly.dev`): Node 22 + TypeScript; serves server-rendered HTML + JSON; runs the agent loop.
- **Hedera testnet** via `@hiero-ledger/sdk` (HCS, account) and **viem** (EVM/SaucerSwap).
- **SaucerSwap V1** testnet router/pair for real execution.
- **No custom financial contract.** A minimal custom ENS resolver only (owner-only text records). No vault, no token.
- **No secrets in the repo.** `.env` is gitignored and excluded from Docker; `.env.example` lists names only.

## Run locally

```bash
pnpm install
cp .env.example .env   # fill names; never commit
pnpm check
pnpm start             # http://localhost:3000
```

Required env names (values never committed): `HEDERA_AGENT_ACCOUNT_ID`, `HEDERA_AGENT_PRIVATE_KEY`, `HCS_TOPIC_ID`, `HEDERA_JSON_RPC_URL`, `HEDERA_MIRROR_NODE_URL`, `ENS_NAME`, `ENS_REGISTRY`, `ENS_RESOLVER`, `ENS_RPC_URL`, `START_HBAR`.

## What is real vs not

| Claim | Status | Evidence |
|---|---|---|
| Hedera testnet account + key | Real | `0.0.11729038`, ECDSA, HashScan |
| HCS decision ledger | Real | topic `0.0.11745298` |
| SaucerSwap V1 swap | Real | live tx in HCS/log |
| SaucerSwap V1 liquidity | Real | live tx in HCS/log |
| Live bid/ask + spread | Real read/computed | `/api/status`, `/api/quote` |
| Decision loop | Real | `/api/tick`, auto every 5 min, HCS |
| Kill switch | Real (testnet) | `/api/kill`, HCS log |
| Issuer funds / revenue | **Not built** | labeled |
| ENSv2 name | Real (Sepolia) | `quoted-desk.eth`, owner/resolver on-chain |
| ENSv2 text records | Real (Sepolia) | `agent-context`, `agent-endpoint[https]`, `url`, `description` |
| Test P&L | Real (testnet inventory) | `/api/status` |

## Hackathon relevance (honest)

- **Hedera:** separate agent account, HCS, HTS tokens, a decision loop, real SaucerSwap swap + liquidity on testnet. It does **not** prove "Most Profitable Agent" because there is no external revenue; it is aimed at Smartest DeFi.
- **ENS:** ENSv2 name `quoted-desk.eth` registered on Sepolia; owner, resolver, and ENSIP-26 text records are on-chain and read live by `/api/ens`. The records use a minimal custom resolver (not the standard ENSv2 PermissionedResolver). The name resolves through the ENSv2 Universal Resolver and the official ENS App; records resolve with viem. Honest note: resolver is custom.
- **Uniswap / Tachi:** not used. No claim.

## Security / limitations

See `docs/SECURITY.md`. Run `pnpm smoke` against the live app.

- Testnet only. The agent key is a hot key with a small test balance; **never reuse it**.
- The agent endpoint `/api/tick` and auto toggle are public; actions are cooldown-limited but spend the test balance. Do not use with real funds.
- No financial contract; no issuer custody; no external revenue; no business P&L.
- The kill switch halts new actions but does not revoke on-chain allowances.
- This is a working testnet proof, not the full Quoted thesis.

## Provenance

- Built fresh on **Dec 5, 2026** for ETHGlobal Agentic Markets (Classic track); no pre-existing project code.
- AI-assisted; planning artifacts in `~/common/discovery/agentic-markets-2026/build/` (included in the submission repo).
- No secrets in git history; `.env` excluded.

## Roadmap

Issuer mandate + custody contract, external counterparty revenue, ENSIP-25/28/31, standard ENSv2 PermissionedResolver/EAC, mainnet.
