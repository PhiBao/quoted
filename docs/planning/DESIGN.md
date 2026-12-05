# DESIGN.md — Quoted

**[Judgement]** Not a "clean modern dashboard." The product is a **market room** for a token issuer. The memorable element is a **live two-sided quote** that the agent is maintaining, with a visible mandate and a provable P&L. The interface should feel like a calm, trustworthy private trading desk, not a generic AI SaaS and not a crypto dark-mode dashboard.

## Process

AGENTS.md §5 requires: target user → primary workflow → visual direction → real references → typography/hierarchy/spacing/color/interaction → implement → review. Visual polish happens after the core flow works end to end. 

**taste-skill:** not installed as a skill in this environment; apply its anti-slop principles (one design system, real content, hierarchy/spacing/composition/type first, no decoration, browser-verified). Reference-informed originality; do not copy another product's identity. Source: https://github.com/Leonxlnx/taste-skill 

**Inspo MCP:** not connected in this environment. Cannot call it. Reference-informed originality instead. Source: https://inspomcp.dev/ 

**Real-world references (inspiration only, not copying):** a market-maker's desk / specialist stand; a high-quality financial newspaper; a printed stock ticker; a shipping manifest/ledger; a well-set typographic poster. Not a generic admin panel. 

## Audience & tone

- **Audience:** token issuer's founder / treasury lead; not necessarily a trader; wants trust + control + clarity.
- **Personality:** calm, precise, trustworthy, a little ceremonial. Not hype, not cyberpunk, not playful.
- **Voice:** plain, specific, honest. No "AI-powered" fluff. Show what the agent did and why. 

## Visual language

- **No generic AI purple gradients, no bento grids, no glassmorphism, no arbitrary rounded cards, no decorative animation, no centered hero + three-card layout, no dark-mode default.** (AGENTS §4)
- **Paper + ink + one accent + hairline rules.** Warm paper background; ink text; hairline borders; one accent ("spread"); semantic green/red only for state.
- **Tabular numerals everywhere numbers matter.** Monospace for prices, amounts, tx ids. 
- **Shape:** sharp/small radius; hairlines; not pill-everything. 
- **Density:** information-rich but readable; a market room needs data, not emptiness; clear hierarchy. 

## Tokens

### Type scale (modular, ~1.25, base 16px)

| Token | Size | Use |
|---|---|---|
| `text-xs` | 12px | captions, timestamps, monospace ids |
| `text-sm` | 14px | secondary, table body |
| `text-base` | 16px | body |
| `text-lg` | 20px | lead, subheads |
| `text-xl` | 25px | section heads |
| `text-2xl` | 31px | page heads |
| `text-3xl` | 39px | hero, but used sparingly |
| `text-mono-sm` | 13px mono | ids, hashes, numerals |

### Fonts

- **Display headings:** a serif with editorial feel. Open-licensed. e.g. "Source Serif 4" (SIL OFL). 
- **Body/UI:** a humanist sans. e.g. "Inter" (SIL OFL) or system sans. 
- **Numerals / IDs / ledger:** monospace. e.g. "IBM Plex Mono" (OFL). **Tabular.** 
- No paid/font-licence risk; self-host; no external CDN requirement. 

### Color

| Token | Value | Use |
|---|---|---|
| `paper` | `#f7f3ea` | page background |
| `surface` | `#fbf9f3` | cards/rooms |
| `ink` | `#15130f` | primary text |
| `ink-muted` | `#5c574d` | secondary |
| `rule` | `#d8d2c4` | hairlines |
| `accent` | `#0f6b5c` (spread teal) | primary action, live accent |
| `accent-ink` | `#0a4d42` | accent text |
| `ok` | `#1f7a3d` | safe/normal |
| `defensive` | `#9a5b00` | defensive/amber |
| `danger` | `#b3261e` | paused/loss/error |
| `live` | `#0f6b5c` | live indicator |

Not AI purple. No gradient hero. 

### Spacing scale (4px base)

`0, 4, 8, 12, 16, 24, 32, 48, 64`. Generous section spacing; tight in data tables. 

### Radius

`0` for ledger/tables; `4px` small for inputs/buttons; `8px` max for cards. Not pill buttons. 

### Motion

Minimal. Subtle state transitions (opacity/transform 120ms). Live updates fade in. A small "live" pulse. **No animation for decoration.** Looks good with motion disabled. `prefers-reduced-motion` respected. 

### Layout

Left-aligned; readable measure; a top "ticker" bar (live mid, spread, uptime); room layout = **quote ladder + mandate + log + P&L**, not a sidebar admin panel. Mobile responsive; no horizontal overflow; tables scroll in container. 

## Identity

- **Name treatment:** "Quoted" — plain serif wordmark; no faux financial glyphs. 
- **Mark:** a two-sided hairline ladder / a single quote glyph. Simple, recognizable at small size. 
- **Favicon:** "Q" or a two-sided arrow in ink on paper; SVG + PNG + ICO; correctly included. Not a generic globe/spark. (AGENTS §11) 
- **No token / no NFT art.** 

## Key screens

### 1. Landing (issuer hero)

Not a generic centered hero + three cards. Left-aligned editorial: a real example token, a **live quote ladder** sample tied to real data when available, and a clear CTA "Make a market in your token." Show a truthful preview; don't fabricate. Below: how it works (3 steps, not a bento); proof (real HashScan/HCS/ENS links from a live proof page); who it's for. 

### 2. Create mandate (focused flow, not a settings panel)

Steps: connect wallet → pick HTS token + pool → set budget, max inventory, target spread, start/stop → review limits + allowances + mandate fee → sign. Clear consequences before signing. No jargon; plain English + optional details. Kill switch shown. 

### 3. Market room `/room/[id]` (main product)

A calm "room," not a dashboard. 

- **Top ticker bar:** token symbol, fair mid, current spread, depth, uptime, risk posture (normal/defensive/paused), live indicator. 
- **Quote ladder:** current two-sided quotes (bid/ask, size) + reference; what the agent will execute. 
- **Mandate card:** terms, budget, max inventory, target spread, ENS name, start/stop, kill switch (issuer can pause; owner can revoke on-chain). 
- **Decision log:** plain-English agent decisions + why + links to tx + HCS message; not a raw console. 
- **P&L:** revenue (external LP fees + mandate fee) minus costs (data + gas + inference + inventory/IL); **honest**; links to ledger. 
- **Proof:** HashScan links (LP NFT, swaps, fee, fee tx), HCS topic, ENS records, agent identity. 
- **States:** loading skeleton; empty (no position yet); paused; killed; out-of-range; stale data; error. 

### 4. Proof page `/proof`

Independently verifiable; no screenshots-as-proof; logged-out friendly. Links + how to verify. 

### 5. How / trust

What the agent can/can't do; security; kill switch; limits; honesty about risk/IL; no profit guarantee. 

## Failure & empty states (required, not afterthought)

Every screen has: loading, empty, error, offline/RPC down, stale data, no liquidity, paused, killed, no mandate, wallet not connected, wrong network, insufficient balance, allowance missing, association missing, nothing to claim, no proof yet. Clear message + recovery action. No silent failure. 

## Anti-slop rules

1. No generic AI UI; intentional, product-specific design. 
2. No bento grids / repeated rounded cards / glassmorphism / AI-purple gradients. 
3. No dashboard-just-because. Hierarchy, whitespace, composition, type, color first; no decoration. 
4. Real content; no lorem; no fake revenue/fills; honest empty states. 
5. One design system; consistent spacing/type/color/shape. 
6. Monospace + tabular for money; never fake precision. 
7. Accessibility: keyboard, focus, contrast, reduced-motion, semantic HTML. 
8. Motion minimal; works with motion off. 
9. Responsive; no horizontal scroll; readable on mobile. 
10. Browser-verified result (screenshot review task). 

## Diagrams (AGENTS §13, only if they answer a real question; use `diagram-design` skill in build)

Only diagrams that answer a real question; not decorative. See TASKS.md diagram tasks. Candidate questions: **system architecture** (what talks to what; trust boundary); **agent decision loop** (tick → data → risk → execute → log); **money/permission flow** (issuer → allowance → agent → SaucerSwap; what can't move); **proof flow** (event → HCS/ENS → HashScan → user verifies); **user journey** (issuer → mandate → live room → kill). Not Mermaid-by-default when a better visual is appropriate. 

## Gate 3

Frontend review checklist (AGENTS §7) is a task; anti-slop review; browser-verified screenshots; responsive; reduced-motion. 
