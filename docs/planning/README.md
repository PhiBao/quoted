# Planning artifacts (original)

These files are the discovery and build plan written **before kick-off**, kept for AI/spec disclosure.

The implementation diverged from the plan in three deliberate ways:
- one Fly.io Node/TypeScript app instead of Vercel web + Fly worker + Postgres;
- SaucerSwap **V1** instead of V2 (V2 order book API was unavailable; V1 is live);
- a minimal custom ENS resolver instead of a standard ENSv2 PermissionedResolver.

The root `README.md` describes what actually shipped. These files are not a claim that every planned component exists.
