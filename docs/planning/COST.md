# COST.md — Quoted (Phase 12: build order + cash cost + validation)

## Build order (maximize judge score + user value early)

1. Repo + commit history + `.env.example` + deploy target + shared contracts (T01). 
2. **De-risk highest-risk unknown first:** T02 SaucerSwap V2 + Hedera spike; **fallback D23b**. (AGENTS §20 at most one high-risk unknown on critical path.) 
3. Core flow end to end + real proof + deployed (T03–T10). 
4. Proof artifacts + Most Profitable + Smartest DeFi (T08–T11). 
5. Designed UX (T12–T13, T17). 
6. Failure states + security + tests (T14–T16). 
7. Rest of scope (T18–T24). 
8. README, diagrams, favicon, identity, sponsor write-ups. 
9. Polish + rehearsal + submission draft + access check + founder review → Gate 3. 

## Significant new technology: why, alternatives, tradeoffs, risk

| Tech | Why needed | Alternatives | Tradeoffs / ops / security | Risk it blocks core flow |
|---|---|---|---|---|
| **Hedera (`@hiero-ledger/sdk` + JSON-RPC + Mirror Node)** | HTS + settlement + HCS + Scheduled + identity; low fees; the event chain; **Most Profitable** + **Smartest DeFi** | other EVM + no HCS/x402; would lose sponsor + core claim | external RPC; key mgmt; mainnet vs testnet; token association; provider risk | low w/ spike; T02 first |
| **SaucerSwap V2** | concentrated-liquidity market making; real DeFi action; no custom AMM | V1 (fallback); V3 (API down; not); custom AMM (no) | tick math; inventory/IL; rebalance gas; external protocol risk; audit reliance | **highest**; T02 spike; **fallback D23b** |
| **x402 + Hedera facilitator** | agent pays own data; **Most Profitable** proof; no API keys | free data (can't prove pay); own provider (not external) | external provider; bounded spend; verify settlement; facilitator risk | medium; can degrade; not core claim blocker |
| **ENS + viem** | agent identity + mandate + reputation; **ENS** sponsor | custom registry; app-only identity | ENS gas; name ownership; scoped write; chain; fallback read-only | off critical path; partner not core |
| **Postgres (Supabase)** | mandate + decisions + P&L + idempotency + reconciliation | in-memory; on-chain-only | ops; backups; secret; SQL | low; reconcile from chain |
| **Node/TS worker (Fly.io)** | 24/7 privileged signing + long-running + secrets | serverless-only (rejected) | ops; secrets; restart reconcile | low |
| **Next.js + React** | web + API; deploy Vercel; shared types | other framework; static-only (can't sign agent) | build; no keys in browser | low |
| **LLM (optional)** | context + explanation; "AI agent" | deterministic-only | cost; reliability; no fake; no authority | optional; fallback; not core |
| **No custom Solidity (MVP)** | time + security; canonical contracts | custom vault (future) | bounded allowance tradeoff; stop + ask | reduces risk |

## Cash cost estimate against brief budget

**[Judgement]** No explicit numeric budget in the prompt; estimate. **Total expected cash well under ~$350 for a full live build.** 

| Item | Est. cost | Notes / licence |
|---|---|---|
| Vercel web | $0 (free tier; $20 Pro optional) | no commercial-use restriction issue for hackathon; no attribution required |
| Fly.io worker | ~$0–$5 (free allowance / small machine) | pay-as-you-go |
| Supabase Postgres | $0 (free tier; $25 Pro optional) | backups; no commercial issue for hackathon |
| Hedera testnet | $0 (faucet) | test HBAR |
| Hedera mainnet | ~$1–$5 + small liquidity ($100–$300 real capital, returned-ish) | HBAR + USDC; fees ~$0.0001; not lost if no fake; inventory risk disclosed |
| ENS name | ~$5–$15 + small ETH gas | mainnet or Sepolia fallback; open licence; no token |
| LLM API | ~$5–$20 credits | optional; no licence issue; no fake |
| x402 data provider | cents; external | bounded; real; no fake; check provider licence |
| Domain | ~$12/yr optional | no requirement; not needed |
| SandBase research key | already provided; no printing | discovery only; not required in product; not in repo |

**No token/ICO. No paid fonts. No paid CDN. No Solidity audit needed for MVP (no custom contract); a custom vault later would need a real audit. No recurring paid infra required to prove the core claim.** 

**Not counted:** founder time (per instruction, not a constraint); not asked. 

## Validation plan for the build window

**Show it to:** target users (Hedera token issuers; sample hackathon token teams; Hedera Discord/X), sponsor mentors (Hedera, ENS), and fellow hackers. 

**Collect:** would you pay a weekly mandate fee; is spread/depth better; is proof convincing; what's confusing; is kill + allowance enough; any feature missing for safety; DX feedback for Hedera/ENS; not faked. 

**When:** before kick-off (A1 issuer conversations), Dec 5 "Project Feedback Session," sponsor mentors, and a short feedback note; **how it appears in submission:** README + `docs/` validation summary + honest known issues + sponsor DX feedback. 

**Fallback:** if no paid pilot, target **Smartest DeFi Agent** primary + house-desk disclosure; not fake revenue. 

## Access check (AGENTS §23)

Before Gate 3, open every link logged-out: repo, live app, docs, proof, HashScan, HCS, ENS. (Task T22.) No submission. 
