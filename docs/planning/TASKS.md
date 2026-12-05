# TASKS.md — Quoted

Ordered. One task = one commit `T<id>: <goal>`, one sitting, small file set, verifiable. 

**Fresh-build note:** nothing here is created before kick-off (December 3, 12:00 pm ET / 17:00 UTC). No code, scaffold, packages, contracts, or concrete schemas are written before then. Concrete shared types/contracts are written **in T01 after start**. This `build/` folder is plan-level. 

**If a task cannot be written without a real decision, the decision is in `DECISIONS.md`. If a verify fails after 3 genuine fix attempts, SDK/API differs, a task needs a change to a decision/schema/dependency, or keys/signing/auth/money is unclear — stop and ask.** 

---

### T01 — Repo, workspace, env, deploy, shared contracts
Depends on:  none (kick-off)
Files:       `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `apps/web/package.json`, `apps/agent/package.json`, `packages/shared/package.json`, `.env.example`, `.gitignore`, `README.md`, `apps/agent/fly.toml`, `vercel.json`, `packages/shared/src/index.ts`, `packages/shared/src/types.ts`, `packages/shared/test/`
Uses:        none; defines shared contracts (mission/mandate/position/decision/P&L shapes) — **concrete schemas are written now, after start**; keep minimal; no sponsor secrets
Do:          pnpm workspace; pinned majors per ARCHITECTURE; `.env.example` names only; `.gitignore` `.env`; `pnpm check` = typecheck+lint+test; create Vercel web + Fly agent projects; deploy a trivial hello web + idle agent; commit from minute one; `.env.example` no values
Do not:      add dependencies not named; write product logic; copy any existing repo; put secrets in repo/notes; scaffold before kick-off; write concrete contracts before start
Done when:   `pnpm install && pnpm check` passes; `pnpm test` passes; web deploy URL returns 200; agent process starts; `.env.example` has names only; first commit exists; `README.md` exists
Verify:      `pnpm install`, `pnpm check`, `pnpm test`, `git log --oneline`, `curl -fsS $NEXT_PUBLIC_APP_URL`, `grep -R 'PRIVATE_KEY\\|API_KEY' .env.example`

### T02 — RISK SPIKE: SaucerSwap V2 + Hedera end-to-end (highest-risk unknown)
Depends on:  T01
Files:       `apps/agent/src/spike/saucerswap-v2.spike.ts`, `apps/agent/src/venues/saucerswap-v2.ts`, `apps/agent/scripts/spike.sh`, `packages/shared/src/venue.ts`
Uses:        SaucerSwap V2 canonical contracts + REST (see DECISIONS D23); Hedera testnet `@hiero-ledger/sdk`; no custom contract; **not a stub**
Do:          on Hedera testnet: create/fund account; HTS associate; read a real V2 pool; quote; **mint** a small real position; read it; **increase/decrease**; **collect**; **swap**; cancel/none; read events from Mirror Node; record results. Real on-chain. Pass/fail.
Do not:      mock SaucerSwap; use mainnet for spike; skip token association; fake a tx; proceed to build around it before result
Done when:   a real LP NFT exists; a real swap + fee collection + decrease on testnet; position readable; results logged; **PASS** or explicit **FAIL** + trigger D23b fallback; stop + ask on SDK/API mismatch
Verify:      `pnpm --filter @quoted/agent spike:saucerswap`, print tx ids; `curl mirror.../contracts/...`; HashScan testnet links; no secrets in output
**Fallback if FAIL:** reduce scope to SaucerSwap **V1** full-range liquidity (add/remove; no ticks) OR a swap-based buyback/limit-order desk executing a real DeFi action + P&L. Still real; not faked. Stop + ask. 

### T03 — Agent worker skeleton: scheduled tick, idempotency, reconciliation, kill switch, safe persistence
Depends on:  T01
Files:       `apps/agent/src/loop/tick.ts`, `apps/agent/src/loop/scheduler.ts`, `apps/agent/src/loop/reconcile.ts`, `apps/agent/src/loop/kill.ts`, `apps/agent/src/db/*`, `apps/agent/src/index.ts`
Uses:        Postgres; shared contracts; on-chain truth source; no secrets in logs
Do:          scheduled tick; idempotency keys; reconcile against on-chain; don't double-submit; safe retry; exponential backoff; kill/pause checks each tick; halt new actions on kill; cancel outstanding; structured logs sans secrets; honest state
Do not:      in-memory-only state; fire-and-forget; retry indefinitely; ignore on-chain truth; swallow errors; expose keys
Done when:   a tick runs; restart reconciles; kill halts; no duplicate submits; logs contain no secrets
Verify:      `pnpm --filter @quoted/agent test`, restart test, kill test

### T04 — SaucerSwap V2 venue adapter (mint/increase/decrease/collect/swap; quotes; slippage; retries)
Depends on:  T02, T03
Files:       `apps/agent/src/venues/saucerswap-v2.ts`, `apps/agent/src/venues/hedera.ts`, `apps/agent/src/venues/*.test.ts`
Uses:        canonical contracts; HTS association; WHBAR; HBAR; quoter; retries; **no custom contract**
Do:          implement venue behind a narrow interface; safe quoting; slippage caps; deadline; min amounts; no draining; no arbitrary recipient; on-chain success check before updating state; reconcile
Do not:      skip association; use "1" min output; ignore slippage; send to arbitrary recipient; count own swaps as revenue; stub
Done when:   adapter passes tests incl. failure/revert; real testnet actions work; honest error states
Verify:      `pnpm --filter @quoted/agent test -- venues`, testnet tx

### T05 — Market data + x402 paid data (real external provider; bounded; verify settlement; staleness)
Depends on:  T01, T04
Files:       `apps/agent/src/data/saucerswap-rest.ts`, `apps/agent/src/data/mirror-node.ts`, `apps/agent/src/data/x402-data.ts`, `apps/agent/src/data/cache.ts`, `apps/agent/src/data/*.test.ts`
Uses:        SaucerSwap REST + Mirror Node + on-chain; `@x402/hedera` + facilitator; **a real external paid provider**; `X402_*` env names
Do:          read pool/trade/price; cache; staleness; real **x402** payment to external provider; verify settlement before use; bound `X402_MAX_SPEND_PER_TICK`; record cost receipt; no fake data
Do not:      use own wallet to pay self; fake data; use unbounded spend; skip verification; count x402 self-payment as external revenue
Done when:   real data; a real x402 payment settles on Hedera; receipt recorded; staleness handled; cost tracked; no secrets logged
Verify:      `pnpm --filter @quoted/agent test -- data`, HashScan x402 tx, cost in P&L

### T06 — Deterministic risk engine + mandate enforcement (no LLM authority)
Depends on:  T03, T05
Files:       `packages/shared/src/risk.ts`, `packages/shared/src/risk.test.ts`, `apps/agent/src/risk/engine.ts`, `apps/agent/src/mandate/*`
Uses:        shared pure functions; mandate; on-chain truth; no I/O in pure functions
Do:          enforce budget, max inventory, max per-tx, daily cap, slippage, spread floor, stop/exit, pause; risk posture normal/defensive/paused; no action if stale; no LLM override; idempotent
Do not:      let LLM expand limits; ignore stale; hide IL; count self-trades; skip kill
Done when:   pure risk tests pass incl. breaches; honest P&L inputs; kill honored
Verify:      `pnpm --filter @quoted/shared test -- risk`, `pnpm --filter @quoted/agent test -- risk`

### T07 — Optional LLM context + explanation (never signs; structured; honest; no key in browser)
Depends on:  T06
Files:       `apps/agent/src/llm/*`, `apps/agent/src/llm/*.test.ts`
Uses:        provider-agnostic; structured output; `LLM_*` env names; **no signing authority**
Do:          read market context; output structured suggestion; the risk engine decides; explain decision in plain English; if LLM fails, fall back to deterministic + still explain; no fabricated data; no secrets in prompts/logs
Do not:      let LLM sign; let LLM raise limits; require LLM for core; claim AI did what a rule did
Done when:   LLM optional; deterministic fallback; structured output validated; no key leakage; honest attribution
Verify:      `pnpm --filter @quoted/agent test -- llm`, inspect logs no secrets

### T08 — HCS + agent identity (ERC-8004 / HCS-14); P&L ledger; HashScan links
Depends on:  T03, T06
Files:       `apps/agent/src/identity/hcs.ts`, `apps/agent/src/identity/erc8004.ts`, `apps/agent/src/identity/hcs14.ts`, `apps/agent/src/identity/ledger.ts`, `apps/agent/src/identity/*.test.ts`
Uses:        HCS topic; ERC-8004 registry; HCS-14; shared contracts; `HCS_TOPIC_ID`, `ERC8004_REGISTRY` env names
Do:          create/use HCS topic; write ordered signed decision + P&L messages; register agent identity; verify; link; public ledger; HashScan links; no secrets in messages
Do not:      fake proof; log secrets; write secrets to HCS; count self-payment as revenue
Done when:   HCS messages on-chain; identity registered; P&L reconcilable; links open logged-out
Verify:      `pnpm --filter @quoted/agent test -- identity`, HashScan HCS + registry, logged-out `curl`

### T09 — ENS identity + mandate + reputation (ENSIP-25 / ENSIP-26; scoped write; read-only fallback)
Depends on:  T08
Files:       `apps/agent/src/identity/ens.ts`, `apps/agent/src/identity/ens.test.ts`, `apps/web/lib/ens.ts`
Uses:        viem; ENSIP-25 `agent-registration[...]`; ENSIP-26 `agent-context` + `agent-endpoint[x402]`; per-mandate subname; `ENS_*` env names; **no ENS key in browser**
Do:          read + independently verify; set name + records (founder); scoped agent write only non-mandate records if permitted; fallback read-only + disclose; not on critical path for core product
Do not:      require ENS for core; put secrets in records; use agent hot key as name owner; fake; call a partner; overclaim
Done when:   name + records readable logged-out; ENSIP-25/26 present; fallback works; core works without ENS write
Verify:      `pnpm --filter @quoted/agent test -- ens`, `ens whois` or RPC read, logged-out check

### T10 — Core flow end to end, deployed, one real proof artifact
Depends on:  T02, T03, T04, T05, T06, T08, T09
Files:       `apps/agent/src/index.ts`, `apps/web/app/room/[id]/page.tsx`, `apps/web/app/api/*`, `docs/proof/*`
Uses:        all above; **real testnet + mainnet**; no stubs; no fake
Do:          a mandate → agent runs real V2 market → real DeFi action + real external fee/revenue path → HCS + P&L + ENS → public room shows proof. **Deployed.** One real verifiable artifact.
Do not:      fake sponsor; fake revenue; screenshot-as-proof; call submission; claim "done" before verified
Done when:   logged-out user sees a live room + verifies on-chain proof; core claim runs for real; deployed URL works
Verify:      deployed URL; logged-out browser; HashScan; HCS; ENS; `pnpm check`; `pnpm test`

### T11 — Most Profitable + Smartest DeFi proof + real external counterparty (honest; no fake revenue)
Depends on:  T10
Files:       `apps/agent/src/identity/ledger.ts`, `apps/web/app/proof/page.tsx`, `docs/proof/*`, `README.md`
Uses:        real external trader + mandate fee; no self-payment; **[Judgement]** fallback D10
Do:          produce a real revenue/cost ledger on HashScan (+HCS); at least one payment from a **non-builder** wallet (external trader or issuer mandate fee); agent pays its own data + gas; separate P&L; honest about inventory/IL; README economic model. If impossible in 72h, target **Smartest DeFi** primary + disclose; **never fake**; stop + ask. 
Do not:      count own wallets; fake revenue; hide losses; claim profitable without proof
Done when:   ledger reconciles to on-chain; at least one external payment or honest disclosure; README accurate
Verify:      on-chain reconciliation; logged-out check; README; no false claims

### T12 — Issuer mandate UX + wallet + bounded allowance + kill switch (no custom contract MVP)
Depends on:  T10, T11
Files:       `apps/web/app/create/page.tsx`, `apps/web/app/room/[id]/kill.tsx`, `apps/web/components/*`, `apps/agent/src/mandate/*`
Uses:        wallet connection; own issuer signing; bounded HTS allowances; mandate record; kill; **D47 no custom vault MVP**; **stop + ask** before high-value allowance reliance
Do:          connect; pick token/pool; set budget/max inventory/spread/start/stop; review consequences; sign allowance + mandate fee; app records mandate; issuer pause/kill; on-chain revoke path; clear wallet/network/association/insufficient/allowance errors; no keys in browser
Do not:      unbounded allowance; agent sign issuer actions; drain; custom contract without stop; fake; hide kill
Done when:   issuer can create + kill; bounded; real; errors clear; logged-out proof
Verify:      E2E mandate create + kill; on-chain allowance revoke; `pnpm check`

### T13 — Market room UI to design direction + proof + honesty
Depends on:  T12
Files:       `apps/web/app/room/[id]/page.tsx`, `apps/web/app/proof/page.tsx`, `apps/web/app/page.tsx`, `apps/web/app/how/page.tsx`, `apps/web/components/*`, `apps/web/app/globals.css`
Uses:        DESIGN.md; shared contracts; real data; no fake
Do:          ticker; quote ladder; mandate; decision log; P&L; proof; states; landing; proof page; honesty. Not a generic dashboard.
Do not:      generic AI UI; bento; fake numbers; hide errors; overclaim; restyle token
Done when:   matches DESIGN; real data; states; accessible; responsive
Verify:      `pnpm check`, Playwright smoke, screenshots reviewed vs DESIGN, reduced-motion, mobile

### T14 — Failure & empty states everywhere; no silent fallback; honest degradation
Depends on:  T13
Files:       `apps/web/components/states/*`, `apps/agent/src/*`, `apps/web/app/*/*`, `README.md`
Uses:        DESIGN states; explicit status; no silent fallback
Do:          loading/empty/error/offline/stale/no-liquidity/paused/killed/no-mandate/wallet/network/insufficient/allowance/association/nothing-to-claim/no-proof; clear recovery; no silent no-op; LLM fallback explicit; data stale explicit
Do not:      swallow errors; claim success on failure; hide; generic "something went wrong" only
Done when:   every state reachable + tested; no silent fallback
Verify:      `pnpm check`, tests, manual scenario list, screenshots

### T15 — Security review of sensitive flows (keys, signing, allowances, money, x402, ENS, HCS, LLM, RPC, kill)
Depends on:  T10, T12
Files:       `docs/SECURITY.md`, `docs/security/*`, `apps/agent/src/**`, `apps/web/app/api/**`, `apps/web/lib/*`, tests
Uses:        AGENTS.md §16; threat model; no secrets
Do:          review authn/authz; key isolation; no secrets in repo/logs/notes/UI; bounded allowances; no arbitrary recipient; no draining; slippage/inventory/caps; no LLM signing; x402 verify + replay; ENS scoped write; HCS no secrets; RPC failover; kill; idempotency; injection; input validation; no fake; provider risk. 
Do not:      rely on agent honesty; LLM; custom contract unaudited; expose keys; log secrets
Done when:   SECURITY.md; findings addressed; tests; no secrets committed (`git grep`); kill tested; allowance revoke tested
Verify:      `git grep` for secrets; `pnpm check`; security scenario tests; review checklist

### T16 — Tests for what could mislead users + core + integration + security + failure
Depends on:  T06, T08, T09, T10, T12, T14, T15
Files:       `packages/shared/test/*`, `apps/agent/src/**/*.test.ts`, `apps/web/**/*.test.ts`, `apps/web/e2e/*`, `docs/testing/*`
Uses:        Vitest + Testing Library + Playwright; **tests measure the work; no self-comparison; no faked proof**
Do:          unit risk/P&L; reconciliation; no double-submit; kill; allowance; x402 verify; ENS; HCS; staleness; honest state; E2E core + kill; **negative tests**; no fake. 
Do not:      test that proves nothing; mock core claim; count self-payment; hide
Done when:   `pnpm test` passes incl. failure/security; core verified against real system; no misleading test
Verify:      `pnpm test`, `pnpm check`

### T17 — Anti-slop + frontend review + reduced-motion + a11y + responsive
Depends on:  T13, T14
Files:       `docs/design-review/*`, `apps/web/app/globals.css`, `apps/web/components/*`, `README.md`
Uses:        AGENTS §4/§7/§8; DESIGN anti-slop; taste-skill principles (not installed); browser-verified
Do:          review typography/hierarchy/whitespace/composition/color/shape/density/responsive/mobile/loading/empty/error/hover/active/a11y/motion; no generic AI UI; no decoration; screenshots; reduced-motion; keyboard; contrast; no horizontal scroll
Do not:      add decoration; generic; ignore motion-off
Done when:   intentional; no slop; a11y; motion; verified in browser
Verify:      screenshots, keyboard test, axe-ish check, `pnpm check`

### T18 — README (AGENTS §12) + provenance + honest verification + known issues
Depends on:  T10, T11, T15, T16
Files:       `README.md`, `.env.example`, `docs/*`, `build/*`
Uses:        AGENTS §12; real links; no secrets; no fake
Do:          above-the-fold name + identity + live link + try-in-60s + proof; product/UX/innovation/hackathon/sponsor map (exact files+lines); provenance (new vs reused; AI tools; spec artifacts); architecture; running; env; test; demo; **implemented/real/live/onchain/verifiable/mocked/simulated**; security; limitations/roadmap. No false claims. 
Do not:      present mocked as real; leak secrets; omit known issues; claim submission
Done when:   judge can understand + reproduce + verify; known issues honest; no secrets
Verify:      read README; links logged-out; `git grep` secrets; `.env.example` names only

### T19 — Diagrams (AGENTS §13; use `diagram-design` skill; only real questions)
Depends on:  T18
Files:       `docs/diagrams/*`, `README.md`
Uses:        `diagram-design`; accurate; coherent; product identity
Do:          produce only diagrams answering real questions: system architecture + trust boundary; agent decision loop; money/permission flow; proof flow; user journey. Not decoration. Not Mermaid-by-default when better. Verified.
Do not:      decoration; inaccurate; generic; extra
Done when:   readable; accurate; useful; linked
Verify:      inspect; `pnpm check`

### T20 — Favicon + identity + name treatment
Depends on:  T17
Files:       `apps/web/app/icon.svg`, `apps/web/public/favicon.ico`, `apps/web/public/favicon-*.png`, `apps/web/app/layout.tsx`, `apps/web/public/brand/*`, `README.md`
Uses:        DESIGN identity; AGENTS §11; no generic globe/spark; no framework default
Do:          "Quoted"; mark; colors; favicon SVG + PNG + ICO; correctly included; verify small-size + browser chrome; no token art
Do not:      generic; placeholder; default; unrelated
Done when:   intentional; small-size readable; included; verified
Verify:      browser tab; `pnpm check`; file list

### T21 — Partner validation + sponsor write-ups + DX feedback + honest known issues
Depends on:  T10, T11, T15
Files:       `docs/sponsors/*`, `README.md`, `build/submission/*`
Uses:        real integration files+lines; no fake; no forced
Do:          confirm Hedera + ENS usage; write sponsor integration map + write-ups + **DX feedback**; confirm no Uniswap/Tachi; check partner prize count ≤3; check ENS partner requirements if published; **no submission**; no external registration. 
Do not:      apply for a sponsor not used; submit; overclaim; call tools
Done when:   write-ups ready; honest; no forced; no submission
Verify:      links; no secrets; `git diff`

### T22 — Provenance, AI disclosure, access checks, secret scan, no-submit verification
Depends on:  T18, T20, T21
Files:       `README.md`, `build/*`, `docs/*`, `.gitignore`, `.env.example`, `docs/ACCESS.md`, `docs/SECURITY.md`
Uses:        AGENTS §23; event rules; no secrets
Do:          Classic pre-start disclosure; new vs reused; AI attribution; spec artifacts in repo; no secrets; **logged-out access check** for every link (repo, live app, docs, proof); no submission; record known issues. 
Do not:      claim prior work; leak secrets; submit; skip logged-out check
Done when:   provenance clear; no secrets; every link opens logged-out; no submission
Verify:      `git grep` secrets; logged-out browser curl; link check; `pnpm check`

### T23 — Demo rehearsal + reliable path + Q&A draft + submission draft (Gate 3 prep; NOT submission)
Depends on:  T10, T11, T13, T15, T16, T18, T19, T20, T21, T22
Files:       `docs/demo/*`, `build/submission/SUBMISSION.md`, `build/submission/QA.md`, `build/submission/CHECKLIST.md`, `README.md`
Uses:        event actual 4+3 format; reliable path; AGENTS §23 Q&A; no video; **not submitting**
Do:          rehearse; identity in 10s; working by 90s; one surprise; proof; payoff; reliable-path controls for model/RPC/wifi/wallet; Q&A answers; submission draft fields (do not submit); known issues. **No video planning.** Gate 3. 
Do not:      submit; publish; register; call submission tools; plan/script/record video; overclaim
Done when:   rehearsed; reliable; Q&A; submission draft; not submitted
Verify:      rehearsal checklist; logged-out check; `git log`; no submission calls

### T24 — Final check: every rule + every artifact + no secrets + core verified + known issues
Depends on:  T01–T23
Files:       `build/submission/CHECKLIST.md`, `README.md`, `docs/*`
Uses:        `01-RULES.md`; AGENTS §23; event; no secrets; honest
Do:          final `pnpm check`, `pnpm test`, logged-out access, proof re-verify, no false claims, no submission; mark pass/fail/needs-me per item with evidence; surface video + any Gate 3 blocker. 
Do not:      submit; hide failure; claim unverified
Done when:   checklist complete; ready for founder review; **not submitted**
Verify:      checklist; `pnpm check`; `pnpm test`; logged-out; `git log`

---

> **Gate 3** (per harness) is produced by T23–T24 in `build/submission/`; nothing is submitted. Video is a separate founder decision after the product is finished.
