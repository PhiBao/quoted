# Quoted

**The market maker for tokens too small to deserve one.**

A live **Hedera testnet** desk: an agent account, an on-chain decision ledger, a real SaucerSwap V1 swap, a real SaucerSwap V1 liquidity position, and an issuer kill switch. No fake fills, no fake revenue.

- **Live app:** https://quoted-desk.fly.dev
- **Proof:** https://quoted-desk.fly.dev/proof
- **Market room:** https://quoted-desk.fly.dev/room
- **Repo:** https://github.com/PhiBao/quoted

## Try it in 60 seconds

1. Open the **market room**: https://quoted-desk.fly.dev/room
2. Click **Execute testnet trade** — the agent wraps 0.1 HBAR, approves, and swaps on SaucerSwap V1. The tx is real and linked on HashScan.
3. Click **Provide liquidity** — the agent adds a real WHBAR/SAUCE V1 position. Then open **Proof**.

## Proof links

- **Agent account:** https://hashscan.io/testnet/account/0.0.11729038
- **Decision ledger (HCS):** https://hashscan.io/testnet/topic/0.0.11743756
- **Real swap tx:** `0xc534d25f67c6f4267f4cdb44b186f61949672001c819ddc9da35fd501bd8f2a6`
- **Real liquidity tx:** `0xe0276973098e3e5503087acd893eb7480c860fe64b9d7d91b68b4b2ae6bd0a75`
- **SaucerSwap V1 pair (WHBAR/SAUCE testnet):** `0xfe7cc3ceb7b1128bfc3889184e2d5561bf74bfb3`
- **ENSv2 name:** `quoted-desk.eth` (Sepolia) — registration tx `0xdae5892fb4d700c998c720514eae4f864777f053ac57f4483ef97ed898aeac57` (ENS App deployment, Sepolia)
- **ENSv2 records:** resolver `0xF213D4f5811493576D759E2409FEbF4eF6F7d046`; `agent-context`, `agent-endpoint[https]`, `url`, `description` set on-chain
- **ENS owner/resolver:** `0xDbFe…E349` / `0xF213…d046`

> **Honest status:** this is a **testnet** build. The agent account, key match, HCS ledger, swap, liquidity add, live pool quote, and kill switch are real. **Not real yet:** issuer funds, revenue, P&L accounting. Those are labeled, not faked.

## What it does today

- A live **market room** with the agent's Hedera account, HBAR/SAUCE balances, live pool mid + reserves from SaucerSwap V1, last trade/liquidity tx, and a real **kill switch**.
- **HCS decision ledger:** boot, trade, liquidity, and periodic watch messages, each ordered and public.
- **Real SaucerSwap V1 execution:** wrap HBAR → WHBAR, approve, swap, and add liquidity, signed by a **separate agent key**.
- **Cooldown + kill:** trades are rate-limited on the server; the kill switch halts new actions and is logged.
- **Proof page:** logged-out links to HashScan + HCS, deliberately plain.

## Architecture

- **Single Fly.io app** (`quoted-desk.fly.dev`): Node 22 + TypeScript; serves server-rendered HTML + JSON; runs the agent loop.
- **Hedera testnet** via `@hiero-ledger/sdk` (HCS, account) and **viem** (EVM/SaucerSwap).
- **SaucerSwap V1** testnet router/pair for real execution.
- **No custom Solidity.** No custom vault. No token.
- **No secrets in the repo.** `.env` is gitignored and excluded from Docker; `.env.example` lists names only.

## Run locally

```bash
pnpm install
cp .env.example .env   # fill names; never commit
pnpm check
pnpm start             # http://localhost:3000
```

Required env names (values never committed): `HEDERA_AGENT_ACCOUNT_ID`, `HEDERA_AGENT_PRIVATE_KEY`, `HCS_TOPIC_ID`, `HEDERA_JSON_RPC_URL`, `HEDERA_MIRROR_NODE_URL`.

## What is real vs not

| Claim | Status | Evidence |
|---|---|---|
| Hedera testnet account + key | Real | `0.0.11729038`, ECDSA, HashScan |
| HCS decision ledger | Real | topic `0.0.11743756` |
| SaucerSwap V1 swap | Real | tx `0x72bc…c0b` |
| SaucerSwap V1 liquidity | Real | tx `0x5817…f765` |
| Live pool quote/reserves | Real read | `/api/quote` |
| Kill switch | Real (testnet) | `/api/kill`, HCS log |
| Issuer funds / revenue | **Not built** | labeled |
| ENSv2 name | Real (Sepolia) | `quoted-desk.eth`, owner/resolver on-chain |
| ENSv2 text records | Real (Sepolia) | `agent-context`, `agent-endpoint[https]`, `url`, `description` |
| P&L accounting | **Not built** | labeled |

## Hackathon relevance (honest)

- **Hedera:** uses a separate agent account, HCS, HTS tokens, a real SaucerSwap trade, and a real liquidity position — a real DeFi action on testnet. It does **not** yet prove "Most Profitable Agent" because there is no external revenue.
- **ENS:** ENSv2 name `quoted-desk.eth` registered on Sepolia; owner, resolver, and ENSIP-26 text records are on-chain and read live by `/api/ens`. The records use a minimal custom resolver (not the standard ENSv2 PermissionedResolver). The name resolves through the ENSv2 Universal Resolver and the official ENS App; records resolve with viem. Honest note: resolver is custom.
- **Uniswap / Tachi:** not used. No claim.

## Security / limitations

See `docs/SECURITY.md`. Run `pnpm smoke` against the live app.

- Testnet only. The agent key is a hot key with a small test balance; **never reuse it**.
- The agent endpoints (`/api/trade`, `/api/lp`) are rate-limited but public on this testnet demo. Do not use with real funds.
- No custom contract; no issuer custody; no revenue; no P&L.
- The kill switch halts new actions but does not revoke on-chain allowances.
- This is a working testnet proof, not the full Quoted thesis.

## Provenance

- Built fresh on **Dec 5, 2026** for ETHGlobal Agentic Markets (Classic track); no pre-existing project code.
- AI-assisted; planning artifacts in `~/common/discovery/agentic-markets-2026/build/` (included in the submission repo).
- No secrets in git history; `.env` excluded.

## Roadmap

Issuer mandate + custody contract, real spread quoting, P&L, ENSIP-25/26 identity, external counterparties, mainnet.
