# PROOF.md — Quoted (Phase 8)

For each important claim, name an artifact a judge can verify **without trusting us**. The core claim runs for real. No screenshots-as-proof. 

## What runs live vs deterministic vs fixtures

- **Live:** real Hedera mainnet + testnet; real SaucerSwap V2 position + swaps + fee collection; real x402 payment; real HCS messages; real ENS read + scoped write; real P&L reconciliation; real external counterparty. 
- **Deterministic:** risk engine; pricing; tick math; P&L computation; reconciliation; pure functions tested. 
- **Demo fixtures (AGENTS §15, only where allowed, labeled):** only remove waiting/typing around the real claim; **seeded mandate/token for rehearsal must be real on-chain or clearly labeled; core claim not faked.** If anything is mocked/simulated, README + UI label it. **No fake revenue/fills.** 

## Claim → proof artifact

| Claim | Proof a judge can check |
|---|---|
| Autonomous agent makes a real market | live V2 LP NFT; recent `Mint/Increase/Decrease/Collect/Swap` events on SaucerSwap; HashScan; no human in the loop for agent actions |
| Earns from real counterparties | external-trader LP fees + external mandate-fee transfer; **not own-wallet**; ledger on HashScan (+HCS); amounts reconcile |
| Pays its own inputs | agent-account outflows for data (x402 settlement tx), gas, inference; inflows; net P&L; own-wallet payments not counted as revenue |
| Smart DeFi decisions | ordered HCS decision messages + plain-English log + tx + reason; risk posture; kill; guardrails; no LLM authority |
| Verifiable, not trusting us | logged-out `/proof`; raw HCS topic; raw HashScan links; ENS records; reconciliation script/commands; no secrets |
| Identity | ERC-8004 registry entry; HCS-14; ENSIP-25 link; ENS name; records; logged-out |
| Mandate is what we say | ENS subname + app record + on-chain allowance + kill; terms; no hidden; revoke |
| Not over-limited | bounded allowance; no arbitrary recipient; no drain; kill tested; no custom unaudited contract in MVP; honest known issues |
| AI not faking | spec artifacts in repo; AI disclosure; deterministic risk; LLM optional + attributed; no fabricated data; tests against real system; not entirely AI |
| Hedera partner | HTS + SaucerSwap + HCS + x402 + Scheduled + ERC-8004/HCS-14 + low fees; README map to files+lines |
| ENS partner | ENSIP-25/26; subnames; scoped write; independent read; README map to files+lines |

## Proof artifacts shipped

- Public `/proof` page (logged-out). 
- HashScan links: agent account; LP NFT; swaps; fee collection; mandate-fee; x402; HCS; registry. 
- HCS topic id + ordered messages. 
- ENS name + records. 
- Reconcilable P&L ledger (+ CSV/JSON snapshot generated from on-chain, not hand-written). 
- `pnpm` commands to re-verify; tests. 
- README known issues. 

## Honesty

No profit guarantee. IL/inventory shown. No fake. No self-payment counted. Simulated/mocked labeled. **[Judgement]**
