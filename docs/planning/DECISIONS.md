# DECISIONS.md — Quoted

Every decision is settled. The build follows this; it does not re-decide. Rejected alternatives listed. **[Judgement]** unless marked.

## A. Product

**D01 Product:** Quoted. One-sentence identity: "The market maker for tokens too small to deserve one." 
**D02 User:** a small HTS token issuer with a real product + tokenized asset and under ~$250k pool liquidity, no human market maker. 
**D03 Job-to-be-done:** get a reliable two-sided market in my token without handing over inventory or paying a human MM. 
**D04 Not a:** trader tool, generic dashboard, x402 data API, agent marketplace, insurance, invoice financing, treasury yield aggregator, launchpad. 
**D05 Core claim:** an autonomous agent runs a real SaucerSwap V2 market, earns from external counterparties + a mandate fee, pays its own data/gas, makes verifiable decisions. **Runs for real.** 

## B. Event track / portfolio

**D06 Track:** Classic "From Scratch." No pre-kick-off project code. Finalist path. 
**D07 Partners (2 of 3):** Hedera + ENS. 
**D08 Hedera tracks:** target both "Most Profitable Agent" and "Smartest DeFi Agent"; one partner selection. 
**D09 Not targeting:** Uniswap, Tachi. No genuine need. **[Judgement]** 
**D10 Primary provable track if A4 fails:** Smartest DeFi Agent (no revenue requirement); disclose; never fake revenue. See BUILD.md A4. 

## C. Start new vs continue old

**D11 Start new.** Not continuity. Evidence in `04-GATE1.md`. 
**D12 Reuse only public boilerplate/libraries, disclosed.** No project-specific code/design/assets from any existing repo. 

## D. Architecture (AGENTS §9)

**D13 Backend needed.** Privileged signing + 24/7 loop + persistence + secrets + orchestration + webhooks. 
**D14 Runtime:** TypeScript/Node.js 22. Rejected Rust/Python/Go/frontend-only/serverless-only. 
**D15 Hybrid:** managed web (Vercel) + managed Postgres (Supabase) + custom always-on worker (Fly.io) + existing providers. 
**D16 Monorepo pnpm workspace** `apps/web`, `apps/agent`, `packages/shared`. Single-app fallback only if secrets never reach browser; stop otherwise. 
**D17 Frontend:** Next.js 15 + React 19 + TS + Tailwind 4 + hand-built design system. Rejected generic shadcn-as-identity. 
**D18 No custom Solidity in MVP.** Use canonical SaucerSwap V2 + HTS + HCS + Scheduled Transactions. Custom vault = future hardening; requires security review + stop. 
**D19 No LLM on signing path.** Deterministic risk engine enforces; LLM optional context/explanation; structured output; can never expand limits. 

## E. Hedera

**D20 Network:** Hedera mainnet + testnet; testnet for spike/dev; mainnet for final proof + extra points. Env-switch. 
**D21 Accounts:** separate `HEDERA_AGENT_*` account, small budget, no issuer private keys; issuer uses own wallet for own actions. 
**D22 Assets:** HTS USDC + HBAR (+ WHBAR) for liquidity/settlement; the tokenized long-tail HTS token. No new token issued. **[Judgement]** No token of our own (FOUNDER §10). 
**D23 Venue:** SaucerSwap V2 concentrated liquidity. **D23a Rejected SaucerSwap V3 orderbook** — API returned HTTP 503 (2026-12-02); not critical path. **D23b Rejected V1** — legacy + no concentrated liquidity; **fallback** if V2 spike fails. **D23c Rejected custom AMM** — no. 
**D24 LP NFT:** canonical SaucerSwapV2 NonfungiblePositionManager (issuer-owned or agent-owned MVP; see D31). 
**D25 HCS:** one HCS topic for ordered, signed decision + P&L + identity messages. Rejected off-chain-only log. 
**D26 Scheduled Transactions:** mandate renewal / recurring mandate fee / stop-loss scheduling where useful. Optional; not core. 
**D27 x402:** agent pays for market data via Hedera x402 exact scheme + a facilitator; real external data provider; verify settlement. Rejected free-only data (can't prove "pays own data"). **[Judgement]** 
**D28 Identity:** ERC-8004 on Hedera + HCS-14; link to ENS (ENSIP-25). Rejected custom identity NFT. 
**D29 Facilitator:** existing Hedera x402 facilitator (e.g. Blocky402/Launa/official); not run own. Stop + ask if behavior differs. 
**D30 RPC/mirror:** public Hedera JSON-RPC + Mirror Node; cache; not a custom node. 

## F. ENS

**D31 ENS name owned by founder/project**, not the agent hot key. 
**D32 MVP ENS read + scoped write.** Name + records set by founder; agent may write only non-mandate performance records **if** ENSv1 `setAuthorisation` / ENSv2 scoped permission available; otherwise read-only + app display; disclose. 
**D33 ENSIP-25:** `agent-registration[<registry>][<id>]` → ERC-8004/HCS-14. 
**D34 ENSIP-26:** `agent-context` + `agent-endpoint[x402]`; per-mandate subname with terms; performance separate. 
**D35 ENS chain:** mainnet preferred; Sepolia fallback for demo if mainnet gas/blocked; disclose. **[Judgement]** ENS is off critical path for core product; partner eligibility disclosed. 
**D36 No ENS token/payment required.**

## G. Market making & risk (core mechanism)

**D37 Quote/LP approach:** maintain a V2 concentrated range around fair mid; width from volatility; size from mandate budget + max inventory; rebalance on range/inventory breach; widen/pause on risk. 
**D38 Fair mid:** from SaucerSwap pool + a reference price; TWAP/median where available; reject stale. 
**D39 No self-trading counted as revenue.** Revenue = external-trader LP fees + external mandate fee; agent's own swaps not counted. **[Fact-aligned]** 
**D40 Guardrails:** max inventory, max per-tx, daily cap, slippage cap, spread floor, budget cap, stop/exit, kill switch, pause; no action if data stale; no arbitrary recipient. 
**D41 Risk posture:** normal / defensive / paused (mirrors Mandate but original). 
**D42 No impermanent-loss hiding.** P&L includes inventory + IL; honest. 
**D43 No guaranteed profit claim.** 

## H. Data

**D44 Market data:** SaucerSwap REST + Mirror Node + pool state + trade tape; cached; staleness. 
**D45 Paid data:** x402 to a real external provider; bounded spend; receipt. 
**D46 LLM:** optional context; cheap; no key in browser; no fake data. 

## I. Mandate & security

**D47 Mandate model MVP:** mandate record (app + ENS) + **bounded allowances**; issuer can revoke + kill; agent cannot exceed. **No custom vault contract in MVP.** **[Judgement]** Tradeoff: allowances are not destination-scoped on HTS; mitigated by separate agent account + bounded amount + no arbitrary recipient + agent-only calling known contract; **future** contract for stronger guarantees. **Stop + ask** before relying on allowances for high value. 
**D48 Mandate fee:** a real transfer from issuer to agent account; no fake; can be small; counts as revenue. 
**D49 Kill switch:** app-level + on-chain revoke; agent checks every tick; safe; no pending new actions after kill; cancel outstanding. 
**D50 No secrets** in repo/notes/logs; `.env.example` names only. 
**D51 No submission** until Gate 3 + explicit founder. 

## J. Frontend / design

**D52 Design direction:** see DESIGN.md. Not a generic AI dashboard. Product-specific "market room." 
**D53 No token added. No generic "AI" branding.** 

## K. Build / process

**D54 AI disclosure:** AGENTS + this package included; spec-driven artifacts in repo; README provenance. 
**D55 Commit discipline:** `T<id>: <goal>`. 
**D56 Video:** not planned in build; mandatory event requirement surfaced at Gate 3; founder decides. 
**D57 Proof:** independently verifiable; no screenshots-as-proof. 

## Rejected alternatives summary

| Decision | Rejected | Why |
|---|---|---|
| Product | another x402 paid API | Turnstile won exact; crowded |
| Product | liquidation guardian | Lamplighter/KEEL/Agent Insure; crowded |
| Product | agent insurance/underwriting | Agent Insure; trust model; 72h |
| Product | invoice financing | CashETH; crowded |
| Product | agent service marketplace | Turnstile/Agent Bazaar/Pastel; crowded |
| Product | house desk only | weaker product; but is D10 fallback |
| Continuity | extend `weekend-copilot` | no Hedera base; partner eligibility; port story |
| Venue | SaucerSwap V3 orderbook | API 503 |
| Venue | custom AMM | no |
| Backend | frontend-only / serverless-only | can't protect keys / 24-7 privileged loop |
| Backend | Rust/Python/Go | TS ecosystem; 72h |
| Contract | custom vault MVP | 72h + security; bounded allowance MVP |
| ENS | agent-owned name | founder-owned + scoped write |
| Token | issue own token | FOUNDER §10 no; no real role |
| Partner | Uniswap/Tachi | not needed; forced integration |
