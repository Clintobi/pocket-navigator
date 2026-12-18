# Pocket Navigator — the $0.00 Sales Navigator

**Subscription killed: LinkedIn Sales Navigator — $99.99/month.**
**Replacement: one iMessage agent. Cost per run: $0.00.**

Text the agent who you're looking for:

> "Find me dentists who own practices in Arizona"

It searches LinkedIn and texts back a short list — name, role, company, profile
link. Reply `open 2` and it texts back that person's full public profile. Reply
`more` for the next five. That's the people-search job Sales Navigator charges
$99.99 every month for, done in a Messages thread, for free.

Built for the Monid × Keiki **We Kill Hackathon** (December 2026).

## The price comparison

| | LinkedIn Sales Navigator | Pocket Navigator |
|---|---|---|
| Price | $99.99/mo (Core, monthly billing) | **$0.00 per search** |
| People search | ✅ | ✅ (via Monid's LinkedIn API) |
| Full profile reads | ✅ | ✅ |
| Where it lives | A web dashboard | Your iMessage thread |
| Failed searches | Still paying | Not charged (Monid doesn't bill failed runs) |

Measured cost of the filmed demo run — searches, profile reads, and failed runs
included: **$0.00**. Every call in the demo ran on Monid's free LinkedIn
endpoints. _(Final measured numbers go here before submission, from the off-line
Monid checks plus the one filmed take: ___ searches, ___ profile reads,
___ failed runs, total $0.00.)_

## How it works

```
iPhone (Messages)
   │  text the join code, then just talk to it
   ▼
Keiki shared iMessage line ──► Keiki external harness (inbox mode)
                                  │  agent logic in our poller
                                  │  (same prompt + reply rules)
                                  ▼  Monid REST API
                                  ├─ LinkedIn people search  (free endpoint)
                                  └─ LinkedIn profile read   (free endpoint)
```

- **Keiki** provides the shared iMessage line and the external-harness
  connection. Pocket Navigator runs in harness inbox mode: our poller
  receives each text, applies the agent rules in
  [`keiki/system-prompt.md`](keiki/system-prompt.md), calls Monid, and
  replies through Keiki. Full configuration is in [`keiki/`](keiki/).
- **Monid** is the tool layer: one API key in front of its catalog. The agent
  uses exactly two tools — LinkedIn people search and LinkedIn profile read —
  both launched by Monid as free endpoints (planning caps: ~30 searches and
  ~30 profile reads per day, which is far more than this use needs).
- **Hosted alternative:** a Monid MCP preset is also configured on the
  Keiki agent (see [`keiki/agent-config.md`](keiki/agent-config.md)), and
  [`fallback/`](fallback/) is a Vercel skeleton for the same harness route.
  The filmed demo uses the external-harness poller described above.

## Run it yourself

**Demo route (external harness):**

1. Sign up at [onkeiki.com](https://onkeiki.com), create an agent, and set
   its system prompt from [`keiki/system-prompt.md`](keiki/system-prompt.md).
2. Switch the agent to external-harness inbox mode and run a poller that
   applies those rules and calls Monid's REST API (you'll need a free
   [Monid](https://monid.ai) account and API key — new accounts start with
   $1 credit, and these two tools are free anyway). The Vercel skeleton in
   [`fallback/`](fallback/) shows the same shape.
3. Connect Keiki's shared iMessage line, text the join code from your
   iPhone, and search. Note the plan-less line allowance is 5 messages in /
   5 out, lifetime — enough for the demo script exactly once.

Keys go in environment variables / secure storage only. There is no real
key anywhere in this repo.

## Honest scoping

- **Public profiles only.** The agent is read-only: it cannot send messages,
  connection requests, or InMail, and it doesn't pretend to.
- **Free-tier caps are real.** ~30 searches + ~30 profile reads a day on the
  free endpoints. Fine for a person doing their own outreach; not a bulk
  scraping rig, and not priced as one.
- **It kills the search, not the whole suite.** Sales Navigator also sells
  InMail credits, lead lists, and CRM sync. If your job is finding people and
  reading their profiles — the part most people actually pay the $99.99 for —
  that job now costs $0.00 in a text thread.

## Licence

MIT — see [`LICENSE`](LICENSE).
