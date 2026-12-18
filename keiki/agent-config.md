# Keiki agent configuration — Pocket Navigator (external harness)
Pocket Navigator runs as a Keiki external-harness agent in inbox mode (live 18 Dec 2026): our poller receives each text, applies the system prompt rules, calls Monid directly, and replies through Keiki.
Create the agent in the Keiki dashboard and set the fields below. The system prompt
itself lives in `system-prompt.md` in this folder — paste it in verbatim.

## Agent fields

| Field | Value |
|---|---|
| Agent name | Pocket Navigator |
| Description | Text a people search, get LinkedIn profiles back. Kills LinkedIn Sales Navigator ($99.99/mo) at $0.00/run. |
| System prompt | Contents of `system-prompt.md` |
| Model | Not used on the demo route — the external harness runs the agent logic in our poller |
| Line | Keiki shared iMessage line (plan-less harness route, live 18 Dec 2026). The number is deliberately not published here. |
| Join code | Deliberately not published here. The plan-less line allowance is 5 messages in / 5 out for the agent's lifetime, so anyone texting the code before the filmed take would spend the demo. |
| Runtime | External harness (inbox mode): the agent logic runs in our poller and calls Monid's REST API directly. The Monid MCP preset below exists but is `needs_auth` and is NOT the demo route. |

## Tool wiring (Monid as an MCP tool source)

**Monid account status (confirmed 17 Dec 2026):** an account exists with a
working API key and a $1 balance. The key is held in secure storage and is
used locally through a connector helper — it is **not** written in this repo.
For the hosted route, copy your own key from the Monid dashboard
(app.monid.ai → Access → API keys) into Keiki's secret field.

**Confirmed catalog endpoints** (verified live 17 Dec 2026 via Monid
`discover` + `inspect`, and exercised in 41 real runs the same day):

| Agent tool name | Provider | Endpoint | Price | Quota |
|---|---|---|---|---|
| `linkedin_people_search` | `sft` (Simple Free Tools) | `/free/linkedin/search` | $0 | 30/day per workspace |
| `linkedin_profile_read` | `sft` (Simple Free Tools) | `/free/linkedin/enrich` | $0 | 30/day per workspace |

- Search input (body): at least one of `title` / `company` / `location` /
  `keywords`; every keyword must appear in the profile. Returns up to 10 people
  with name, headline, title, company, location, `linkedinUrl`. A no-match is a
  clean 404, not an error. No emails or phone numbers.
- Enrich input (body): `{url}` — the profile URL. Returns name, headline,
  current title/company, location, bio, followers, experience with dates,
  education, skills.
- Shared sft limits also apply: 50/hour and 200/day across the sft social tools,
  300/day across all sft endpoints. Quota resets ~01:00 WAT (midnight UTC).
- REST run shape (used by the fallback client): `POST https://api.monid.ai/v1/run`
  with `Authorization: Bearer <key>` and body
  `{"provider": "sft", "endpoint": "/free/linkedin/search", "input": {"body": {...}}}`.

1. In the agent's Tools / integrations section, add an **MCP server** source:
   - Server: Monid remote MCP server — `https://mcp.monid.ai/v1`
     *(Confirmed 18 Dec 2026 via Keiki's MCP catalog for monid.ai.)*
   - **Wired 18 Dec 2026 via the Keiki API:** Sandbox + MCP features enabled
     on Pocket Navigator, preset "Monid" created (authMode `oauth`,
     defaultPermission `allow`). Status: `needs_auth` — readiness checks pass
     (endpoint answers as MCP, asks for OAuth, metadata published, Keiki
     dynamically registered); only the Monid OAuth sign-in remains on this
     hosted route. No API-key paste needed there.
2. Enable exactly the two tools above from the Monid catalog and rename them in
   the agent config so the system prompt's names match:
   - `sft` `/free/linkedin/search` → `linkedin_people_search`
   - `sft` `/free/linkedin/enrich` → `linkedin_profile_read`
   *(TODO(unconfirmed): how the two endpoints are labelled inside Monid's MCP
   catalog as Keiki displays them — match by provider + endpoint path when
   wiring, not by a guessed display name.)*
3. Leave every other Monid tool disabled. The agent needs nothing else, and a tight
   tool list keeps the demo predictable.

## Shared-line behaviour to verify in the dashboard

- The agent **cannot text first** on the shared line: the user texts the join code,
  then the agent may reply (up to 3 agent sends per user message). The system prompt
  is written for that rhythm — one consolidated reply per turn, no multi-message
  drip.
- Sandbox allowance on the free route is 5 inbound + 5 outbound, lifetime
  (corrected 18 Dec 2026). The 5 demo-script lines spend all of it: one
  filmed take, no on-line dry run, no retakes. All pre-filming checks run
  off-line against Monid directly.
  If the line locks after the sandbox, an active Keiki plan is the unlock.

## Test checklist (Keiki test chat, before touching the real line)

- [ ] "find me dentists who own practices in Arizona" → 5 results, correct format, links present
- [ ] "open 2" → profile summary for result 2, under ~600 chars, cost line present
- [ ] "more" → next 5 from the same search
- [ ] Gibberish / empty-match search → honest no-results reply with a broadening suggestion
- [ ] "find me marketers" → one clarifying question, no junk search
- [ ] First-message greeting matches the script in `system-prompt.md`

## If the MCP wiring fights back

Use the fallback route in `../fallback/` — a small Vercel app on Keiki's external
harness that calls Monid's REST API directly. The system prompt and reply formats
are identical; only the plumbing changes.
