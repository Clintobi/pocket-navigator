# Fallback route — Vercel app on Keiki's external harness

Only needed if wiring Monid as an MCP tool source inside Keiki Cloud fights
back. Same agent behaviour, same reply formats — this app just runs the loop
itself and calls Monid's REST API directly.

## Layout

- `api/keiki-webhook.ts` — receives Keiki's signed push webhooks, sends the reply
- `lib/agent.ts` — conversation logic: greeting, search, `more`, `open N`
- `lib/monid.ts` — Monid REST client (key from `MONID_API_KEY` env var only)
- `lib/format.ts` — the exact iMessage reply formats (mirrors `../keiki/system-prompt.md`)

## Run it

1. `cp ../.env.example .env.local` and fill in the keys (Monid dashboard,
   Keiki dashboard). Never commit `.env.local`.
2. `npm install`
3. `npm run typecheck` — the skeleton should typecheck clean.
4. Deploy: `vercel` (Hobby tier is fine), set the same env vars in the Vercel
   project, then point the Keiki line's external-harness webhook at
   `https://<your-deployment>/api/keiki-webhook`.

## Before the first live run — confirm these

The skeleton is written against Monid's and Keiki's documented shapes, with the
unverifiable-from-here pieces marked `TODO(confirm-...)` in the code:

- Monid: exact catalog slugs for the LinkedIn people-search and profile-read
  tools, and the REST base URL (one free `discover` call after signup settles both).
- Monid: response field names, mapped defensively in `lib/monid.ts` normalisers.
- Keiki: webhook payload shape, signature header, and the outbound-send call
  (the `@onkeiki/ai-sdk` handler abstracts these — prefer it if available).
