# PRODUCT.md — Quoted (Phases 7–9)

## Product (Phase 7)

- **Identity:** "The market maker for tokens too small to deserve one." 
- **Target user:** a small Hedera HTS token issuer with a real product + tokenized asset and under ~$250k pool liquidity, no human market maker. Not a trader. 
- **Job-to-be-done:** get a reliable two-sided market in my token without handing over inventory or paying a human MM. 
- **Problem:** token has a wide spread / no bids; investors can't exit; issuer can't verify a market maker; existing workaround = seed own pool, mercenary liquidity mining, or pay a human MM $5k–$10k/mo with opaque terms. 
- **Current alternative:** seed SaucerSwap pool; liquidity mining; human MM; idle. 
- **Value proposition:** a verifiable two-sided market, a target spread, no inventory loss to us, a weekly mandate priced for small issuers, public P&L + decisions + kill switch. 
- **Wedge:** liquidity-as-a-service operator for long-tail HTS tokens, not a terms protocol or a bot; public, reconcilable P&L; ENS-published mandate. 
- **Key insight:** an agent's near-zero marginal cost makes market making viable at sizes human firms ignore; the issuer doesn't need to trust us because proof is on-chain. 
- **Why now:** Hedera tokenization + tokenized stocks/RWAs; SaucerSwap V2 concentrated liquidity; x402; agent identity; low Hedera fees. 
- **Why us:** founder shipped trading/risk + agent payment/verification products at high cadence; no Hedera needed beforehand. 

## Experience

- **First action:** connect wallet; create a mandate. 
- **Activation moment:** see a live two-sided quote in your token + first real fill/fee, not just "it works." 
- **Primary workflow:** connect → pick token/pool → set budget + max inventory + target spread + start/stop → sign bounded allowance + mandate fee → watch market room (ticker, ladder, mandate, decision log, P&L, proof) → pause/kill. 
- **Interaction model:** calm market room; issuer in control; agent acts within limits; plain-English decisions; proof links. Not a chat. 
- **Emotional payoff:** trust + control + "I finally have a market" + seeing the agent protect me. 
- **Retention loop:** weekly mandate renewal; improving market; accumulated track record (ENS) hard to replace. 
- **Sharing loop:** public proof page; issuer shares "my token has a verifiable market"; agent's public P&L. 
- **Memorable element:** a live two-sided quote + one visible agent decision + verifiable receipt, in a market-room UI. 

## Innovation

Not "it uses AI." The issuer gets a **market** with **proof** at a size that wasn't economic. The agent runs 24/7, pays for its own data, has no custody of issuer funds, can't be over-limited, and produces an independently verifiable P&L + decision log. 

## Architecture (Phase 7 + AGENTS §9)

See `ARCHITECTURE.md`. Backend needed; TS/Node; hybrid; no custom Solidity MVP; no LLM signing. 

## Design direction (Phase 7)

See `DESIGN.md`. Product-specific "market room"; not generic AI dashboard. taste-skill not installed; Inspo not connected; apply anti-slop. 

## Identity

"Quoted"; two-sided hairline mark; warm paper + ink + spread teal; serif + sans + mono; SVG/PNG/ICO favicon; no token art. 

## Minimum Winning Product (Phase 9)

Everything needed to prove the thesis, satisfy every rule + partner requirement, feel complete, survive Q&A. **Nothing extra.** 

### Scope (must build)

1. New repo, pnpm workspace, `.env.example`, no pre-start work, commit from minute one, deploy early. 
2. **T02 spike** SaucerSwap V2 + Hedera real end-to-end. 
3. **Real V2 market maker** for one token/pool; mint/increase/decrease/collect/swap; quoting; risk; rebalance; kill. 
4. **Mandate** create + record + bounded allowance + mandate fee + kill; issuer controls. 
5. **Real proof:** HashScan; HCS; ERC-8004/HCS-14; ENSIP-25/26; P&L; **real external counterparty**; agent pays own data + gas. 
6. **Market room UI** to DESIGN; states; honesty; proof page; landing; no fake. 
7. **Failure states**; **security review**; **tests for what could mislead**. 
8. **README §12**; **diagrams**; **favicon**; **sponsor map + write-ups + DX**; **provenance + AI disclosure**. 
9. **Demo rehearsal + reliable path + Q&A**; **Gate 3**; **no submission**. 
10. **Rules checklist** every §23 + event rule. 

### Explicit Non-Goals

- No custom Solidity contract in MVP; no issuer-custody vault contract (future hardening; stop + ask). 
- No Uniswap / Tachi. No new token. No NFT art. 
- No SaucerSwap V3 orderbook (API down; fallback V1/swap-desk). No custom AMM. No custom indexer. 
- No real-time high-frequency; a safe tick cadence. 
- No multi-chain; Hedera only (+ ENS read on Ethereum for identity). 
- No fiat on-ramp; no KYC; no off-chain oracle we run. 
- No guaranteed profit / no hiding IL. No "trust us." 
- No LLM signing / no LLM as sole risk. 
- No chatbot shell / no generic dashboard / no settings panel. 
- No dashboard for its own sake; no analytics portal; no CRUD. 
- No social / no mobile app / no DAO governance / no lending / no leverage for issuer. 
- No continuity reuse; no prior project code. 
- No video planning in build; no submission until Gate 3 + explicit. 

### Proof (Phase 8)

See `PROOF.md`. 

## Proof (Phase 8) — what proves each claim

The core claim **runs for real**. See `PROOF.md`.
