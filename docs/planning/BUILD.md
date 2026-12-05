# BUILD.md — Quoted

> One-sentence identity: **The market maker for tokens too small to deserve one.**
> An autonomous agent that runs a two-sided market in a long-tail Hedera HTS token on SaucerSwap V2, sold to the issuer as a weekly liquidity mandate, with ENS as the public mandate/reputation record.

**Event:** ETHGlobal Agentic Markets, https://ethglobal.com/events/agenticmarkets
**Submission deadline:** Sunday, December 6, 2026, 12:00 pm ET = 17:00 UTC = Monday, December 7, 2026, 00:00 Asia/Saigon.
**Hacking window:** December 3, 12:00 pm ET → December 6, 12:00 pm ET = 72 hours.
**Application/stake deadline (must already be done):** December 2, 12:00 pm ET / 17:00 UTC.

## Rules that can disqualify us (hard limits)

Full list: `01-RULES.md` in the parent discovery folder. The ones that kill the entry:

1. **Classic track pre-start ban.** No project-specific code, designs, assets, scaffolding, packages, contracts, or repo changes before hacking officially starts (December 3, 12:00 pm ET / 17:00 UTC / December 4, 00:00 Saigon). This `build/` folder is planning only. Public boilerplate/libraries may be used but must be disclosed. Source: https://ethglobal.com/events/agenticmarkets/info/details ; https://ethglobal.com/rules
2. **Version control.** Commit from minute one; small commits; no large single commits; no missing history. Source: https://ethglobal.com/events/agenticmarkets/info/details
3. **Submission deadline.** Late submissions are not accepted. Source: https://ethglobal.com/events/agenticmarkets/info/details
4. **Partner prize limit.** Up to 3 partner prizes. Hedera counts as 1 with 3 sub-tracks. We apply to **2**: Hedera + ENS. Source: https://ethglobal.com/events/agenticmarkets/info/details
5. **Partner eligibility.** Only work done during the hackathon is evaluated; pre-existing work makes Classic submissions ineligible for partner prizes/finalist; clearly separate what is new vs reused. Source: https://ethglobal.com/rules
6. **Demo video mandatory.** 2–4 min, ≥720p, no AI voiceover, no sped-up footage, no music-with-text instead of talking, no mobile recording. A Gate 3 blocker; founder decides. Source: https://ethglobal.com/events/agenticmarkets/info/details
7. **AI disclosure.** AI tools permitted with attribution; not an entirely AI-built project; all spec/prompt/planning artifacts included in the submission repo. Source: https://ethglobal.com/events/agenticmarkets/info/details
8. **Public repo + live deployment + README + `.env.example`.** Source: https://ethglobal.com/events/agenticmarkets/info/details ; AGENTS.md §23
9. **Core claim must run for real.** No faked sponsor integration, no fake revenue, no fake DeFi action. Source: AGENTS.md §15
10. **No secrets in repo/notes.** `.env.example` names only. Source: AGENTS.md §16

## Selected partners and what each job is

| Partner | Prize | Necessary job in Quoted | What judges will check |
|---|---|---|---|
| **Hedera** | Most Profitable Agent ($7k) + Smartest DeFi Agent ($7k) | HTS token + USDC/HBAR settlement; SaucerSwap V2 liquidity; x402 paid market data; HCS decision ledger; Scheduled Transactions for mandate renewal; ERC-8004/HCS-14 identity; low-fee real economics | own Hedera account that earns + spends; real counterparty revenue; revenue/cost ledger on HashScan; decision + execution on-chain; setup/architecture/economic-model README |
| **ENS** | ENS ($5k) | Public, portable mandate + agent identity + track record; ENSIP-25 link to ERC-8004/HCS-14; ENSIP-26 `agent-context` + `agent-endpoint`; per-mandate subnames; any issuer/agent can verify terms without our UI | real ENS name; ENSIP-25/26 records; subnames; use independent of our app; setup README |

**Not applying for:** Uniswap (no Uniswap venue is used; a forced integration would be weaker), Tachi (no BTC rail; $1.75k not worth forcing). **[Judgement]**

## Build package file list

This folder contains:

- `BUILD.md` — this entry point.
- `ARCHITECTURE.md` — components, boundaries, data flow, backend decision, stack, layout, responsibilities, env names, deploy target.
- `DECISIONS.md` — every decision, rejected alternatives, reason. Settled.
- `DESIGN.md` — direction, tokens, key screens, states, anti-slop rules.
- `TASKS.md` — ordered task list in the required format.
- `PRODUCT.md` — product thesis (Phase 7), experience, innovation, identity, MVP scope + non-goals (Phase 9).
- `PROOF.md` — proof artifacts, what is live/deterministic/fixture (Phase 8).
- `DEMO.md` — live demo script, reliable path, judge Q&A (Phase 10).
- `COST.md` — build order, per-technology justification, cash estimate, validation plan (Phase 12).

The event's planning artifacts in this repo are part of the submission (spec-driven disclosure). No concrete code, schema, contract, or interface definitions are written before kick-off; concrete shared types are written after start in the foundation tasks.

## Build loop (BUILD MODE — only after explicit Gate 2 approval AND kick-off)

Per task in `TASKS.md`, in order:

1. Check dependencies are done.
2. Implement only what the task describes, in the listed files.
3. Run its `Verify` commands; check every `Done when` assertion.
4. Commit as `T<id>: <goal>`.
5. Mark it done in `TASKS.md` with one line on anything notable.

## Standing rules while building

- Follow `DECISIONS.md`, `ARCHITECTURE.md`, `DESIGN.md`. Do not change stack, layout, schemas, contracts, or design tokens on your own. No dependencies a task does not name.
- Never stub/fake a sponsor integration or the core claim. Demo fixtures only where a task allows.
- Never print, log, or commit secrets. `.env.example` has names only; `.env` is gitignored. No secrets in logs, tests, or commit messages.
- Never submit/publish/upload to ETHGlobal; never call submission tools. That happens only after Gate 3.
- Do not plan, script, generate, or record video/voiceover/screen recordings. Video is a post-product founder decision.
- **Stop and ask instead of improvising when:** a verify command still fails after 3 genuine fix attempts; an SDK/API behaves differently than assumed; a task needs a change to a decision, contract, schema, or dependency; a task touches keys/signing/auth/money not spelled out. Write what was tried, the exact error, and options.
- **Classic pre-start rule:** do not create source code or scaffold before December 3, 12:00 pm ET / 17:00 UTC.

## Build order (maximize judge score early)

Per Phase 12 and AGENTS.md §19:

1. Repo + commit history from minute one, `.env.example`, deploy target. Planning artifacts already in `build/`.
2. **Risk spike first (highest-risk unknown):** SaucerSwap V2 + Hedera testnet end-to-end — mint, read, rebalance, collect a real position. **Fallback if it fails:** reduce scope to a V1 full-range liquidity provider (add/remove via V1 router, no tick management), or a swap-based buyback/limit-order desk that still executes a real DeFi action and produces a P&L; core claim still runs for real; do not fake. **Stop and ask** if the SDK/API differs from the plan.
3. Core flow end to end, deployed, one real proof artifact.
4. Proof artifacts working (HashScan, HCS, ENS, P&L).
5. Core UX to the design direction.
6. Failure states, security review, tests for what could mislead users.
7. Rest of scope.
8. README, diagrams, favicon, identity.
9. Final polish, rehearsal, submission draft, access check, founder review → Gate 3.

## Key assumptions and how to validate in the build window

- **A1 (most important):** a small HTS issuer will pay a weekly mandate fee. Validate: contact 10 issuers before kick-off (founder sends; not faked); target 1 paid pilot + 2 committed yeses in first 24h; early "project feedback session" Dec 5, 01:00am Saigon. Fallback: house-desk narrative (agent uses own capital) while still recording a mandate; or pivot decision back to founder.
- **A2:** SaucerSwap V2 + Hedera testnet/mainnet can be made reliable in the spike. Validate: spike task. Fallback above.
- **A3:** profitable market making is possible on the chosen pair. Validate: live testnet + small mainnet position; choose a pair with external volume; report honest P&L including inventory loss. Do not hide losses.
- **A4:** external counterparty revenue for "Most Profitable Agent." Validate: at least one non-builder wallet trades against our market or pays a mandate fee; own-wallet payments do not count. If not achievable in 72h, target **Smartest DeFi Agent** as the primary provable track and disclose; do not fake revenue. **[Judgement]**
- **A5:** ENS writing is possible (name + records). Validate: register/use a name; set records; read independently. Fallback: ENS read-only identity + app-managed records; disclose.

## Partner detail gap

**[Fact]** Uniswap, ENS, Tachi prize details say "coming soon" as of 2026-12-02; ENS applied for on the strength of its stated agent-identity direction, not published requirements. If ENS publishes requirements before submission that conflict, re-check; do not fake. Hedera requirements are fully specified on its page. Source: https://ethglobal.com/events/agenticmarkets/prizes/ens

## Cost estimate (cash) — see Phase 12 in DECISIONS.md

Small. Non-cash API tiers mostly free. No token/ICO. No recurring paid infra required to prove the core claim. **[Judgement]**
