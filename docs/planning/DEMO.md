# DEMO.md — Quoted (Phase 10 + Q&A)

Designed for the event's actual format: **async 2–4 min video** + async review + **live finalist 4 min demo + 3 min Q&A**. No video planning in this document; it specifies the live flow + reliable path + Q&A answers. Video is a later founder decision. 

## Live demo script (timed to 4-minute finalist slot)

- **0:00–0:10 — identity:** "Quoted: the market maker for tokens too small to deserve one." One sentence. 
- **0:10–0:30 — problem:** small HTS token, no bids, can't exit; human MM expensive/opaque; issuer wants a market without inventory loss. 
- **0:30–1:30 — product working (by 90s):** create/find mandate; agent's live two-sided quote; a real trade/fill; HCS decision; bounded allowance; kill switch visible. Show ENS mandate name. 
- **1:30–2:20 — surprise:** a volatility spike / noisy data / inventory breach → agent widens/reduces/pauses in one visible step; decision + receipt; OR a real external trader pays/fills. (One surprise.) 
- **2:20–3:20 — proof:** P&L (revenue incl. external + mandate fee − data/gas/IL); HashScan; HCS; ENSIP-25/26; logged-out `/proof`. 
- **3:20–3:50 — payoff:** "every long-tail token can have a verifiable market"; honest known weakness. 
- **3:50–4:00 — sponsor fit:** Hedera + ENS jobs in one line. 

(For the **mandatory 2–4 min video**, founder records later; not produced here.) 

## Reliable path — what could fail live, and the control

| Risk | Control |
|---|---|
| Model/LLM output invalid or slow | LLM optional; deterministic risk engine is authority; structured output validated; fallback + still explains; can run with LLM off; nothing blocks on it. |
| RPC / Mirror Node down | provider failover/cache; graceful degradation; no action if data stale; explicit state; nothing faked; honest error. |
| SaucerSwap API/orderbook down | we use V2 on-chain + REST cache; retry; no silent fallback; (V3 not used; V1 fallback is a build-time decision, not a silent live switch). |
| Wallet popup / wrong network / insufficient balance / missing allowance / token association | pre-flight checks; clear recoverable states; no hidden failure; issuer can revoke; kill. |
| Wifi/network | prefetch; cached safe snapshot; rehearsal; reliable fallback view; no claim of live if not; no fake. |
| Facilitator (x402) down | bounded spend; no fake payment; explicit; agent can still act on free data; no false proof. |
| ENS write blocked | read-only fallback + disclose; core product works; not critical path. |
| Tx revert / stale price | slippage + staleness + reconciliation; no double-submit; honest. |
| No external trader in live window | show already-on-chain real revenue from a real external wallet; do not fake; honest. |

## Judge Q&A (AGENTS §23; updated at Gate 3 to what was actually built)

Short, honest.

1. **What is it, in one sentence, and who is it for?** "Quoted is the market maker for HTS tokens too small to deserve one. It's for small Hedera token issuers who need a verifiable two-sided market but can't afford a human market maker." 
2. **What did you build during the hackathon, and what did you reuse?** Fresh Classic; everything in `/quoted` was built in the window; reused only public boilerplate + canonical SaucerSwap/Hedera/ENS contracts; AI used for assistance with attribution; spec artifacts in `build/`. (TBD at Gate 3.) 
3. **How does it use each sponsor, and why is that integration necessary?** **Hedera:** HTS token + settlement, SaucerSwap V2 liquidity, HCS decision ledger, x402 paid data, Scheduled Transactions, ERC-8004/HCS-14 identity, low-fee real economics — necessary for a verifiable market + business. **ENS:** portable agent identity, ENSIP-25/26 mandate + reputation, subnames, any issuer can verify before granting allowance — necessary for trust + discovery. Not Uniswap/Tachi. 
4. **What breaks first at scale, or biggest known weakness?** Inventory/impermanent-loss + thin liquidity + oracle/price manipulation on a long-tail token; provider/RPC reliability; small TVL; the mandate uses bounded allowances (not a custom vault) in MVP. Honest known issues in README. 
5. **Why you?** Founder shipped trading/risk + agent payment/verification products at high cadence; ships complete, honest products. 
6. **What happens after the hackathon?** issuer onboarding; custom vault; more pools/protocols; tokenized RWAs; white-label. Honest. 

## Reliable-path proof

Rehearsal task; logged-out access check; no submission. 
