# Security and known risks — Quoted testnet

**Testnet only. Do not reuse these keys or this app with real funds.**

## Trust model today
- The agent holds a **hot Hedera key** in Fly secrets with a small test balance.
- The agent can sign SaucerSwap V1 swaps and liquidity additions for its own account.
- No issuer funds are held; no custom contract; no on-chain allowances to a third party beyond the canonical router.
- The issuer kill switch halts **new** actions. It does **not** revoke token allowances.

## Public endpoints
- `/api/tick` and `/api/auto` are public on this testnet demo. A tick can spend the agent's test balance.
- Actions have a 2-minute cooldown; `GetMarketState` and ENS reads do not spend.
- `/api/kill` is public and only reduces risk.

## Secrets
- `.env` is gitignored and excluded from Docker (`.dockerignore`).
- `.env.example` lists names only.
- No secret is printed, committed, or returned by an API.

## What is not protected yet
- No authentication/authorization on agent endpoints.
- No per-user mandate; no issuer custody; no revenue.
- No custom audited contract.
- No P&L accounting that a judge could reconcile as a business.
- No ENS identity.

## If this moves beyond testnet
1. Put the agent behind an authenticated control plane and a rate-limited queue.
2. Replace the hot key with a scoped signer / policy contract.
3. Add an on-chain kill and allowance revocation.
4. Add a mandate contract with bounded inventory and issuer recovery.
5. Get an independent review of the contract and the execution path.
