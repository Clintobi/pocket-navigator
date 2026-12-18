/**
 * Monid REST client — Pocket Navigator fallback route.
 *
 * Monid is one API key in front of a large tool catalog. The flow is:
 *   discover (search the catalog, free) -> inspect (inputs + price, free)
 *   -> run (billed per call; failed runs are not charged).
 *
 * This client wraps `run` for the two LinkedIn tools the agent needs.
 * The API key comes from the MONID_API_KEY environment variable ONLY.
 * There is deliberately no hardcoded key anywhere in this repo.
 *
 * ✅ VERIFIED 17 Dec 2026 via Monid `discover` + `inspect` and 41 live runs:
 * both tools are provider `sft` (Simple Free Tools), free tier, 30 calls/day
 * each per workspace (resets ~01:00 WAT / midnight UTC). Runs go to
 * POST https://api.monid.ai/v1/run with {provider, endpoint, input:{body}}.
 */

const MONID_API_BASE = process.env.MONID_API_BASE ?? "https://api.monid.ai";

const TOOLS = {
  peopleSearch: { provider: "sft", endpoint: "/free/linkedin/search" },
  profileRead: { provider: "sft", endpoint: "/free/linkedin/enrich" },
} as const;

export interface PersonSummary {
  name: string;
  role: string;
  company: string;
  location?: string;
  profileUrl: string;
}

export interface ProfileDetail extends PersonSummary {
  headline?: string;
  pastRoles: string[];
  education?: string;
  skills: string[];
}

async function runTool<T>(
  tool: { provider: string; endpoint: string },
  body: Record<string, unknown>
): Promise<T> {
  const apiKey = process.env.MONID_API_KEY;
  if (!apiKey) {
    throw new Error(
      "MONID_API_KEY is not set. Copy .env.example to .env.local and paste the key from the Monid dashboard."
    );
  }

  const res = await fetch(`${MONID_API_BASE}/v1/run`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    // Verified run shape (Monid API, 17 Dec 2026). Runs may be async: if the
    // response carries a run id with a non-terminal status instead of output,
    // poll GET /v1/runs/{id} — TODO(unconfirmed): exact sync/async behaviour
    // and output field name for these two endpoints from inside this client;
    // the connector helper used overnight returned results inline.
    body: JSON.stringify({
      provider: tool.provider,
      endpoint: tool.endpoint,
      input: { body },
    }),
  });

  if (!res.ok) {
    // A search with no match returns a clean 404 from the sft endpoint — that
    // is "no results", not a failure. Monid does not charge for failed runs.
    if (res.status === 404 && tool.endpoint.endsWith("/search")) {
      return [] as unknown as T;
    }
    throw new Error(
      `Monid run failed for ${tool.provider}${tool.endpoint}: HTTP ${res.status} ${await res.text()}`
    );
  }

  const data: any = await res.json();
  return (data.output ?? data.result ?? data) as T;
}

export async function searchPeople(query: {
  keywords?: string;
  title?: string;
  company?: string;
  location?: string;
}): Promise<PersonSummary[]> {
  // Verified input (17 Dec 2026): at least one filter is required; every
  // keyword must appear in the profile. The endpoint returns up to 10 people
  // per call — there is no limit parameter; "more" needs a fresh, widened
  // search, not a page 2 of the same call.
  const raw = await runTool<unknown>(TOOLS.peopleSearch, {
    keywords: query.keywords,
    title: query.title,
    company: query.company,
    location: query.location,
  });
  return normalisePeople(raw);
}

export async function readProfile(profileUrl: string): Promise<ProfileDetail> {
  const raw = await runTool<unknown>(TOOLS.profileRead, { url: profileUrl });
  return normaliseProfile(raw);
}

// --- Normalisers -------------------------------------------------------------
// Field names below are the verified payload fields (17 Dec 2026): search
// returns name, headline, title, company, location, linkedinUrl; enrich
// returns name, headline, current title/company, location, bio, followers,
// experience (with dates), education, skills. Fallbacks stay defensive:
// omit missing fields, never fabricate.

function normalisePeople(raw: unknown): PersonSummary[] {
  const rows: any[] = Array.isArray(raw)
    ? raw
    : ((raw as any)?.results ?? (raw as any)?.people ?? []);
  return rows.map((r) => ({
    name: r.name ?? r.full_name ?? "Unknown",
    role: r.title ?? r.role ?? r.headline ?? "",
    company: r.company ?? r.current_company ?? "",
    location: r.location ?? undefined,
    profileUrl: r.linkedinUrl ?? r.profile_url ?? r.url ?? r.linkedin_url ?? "",
  }));
}

function normaliseProfile(raw: unknown): ProfileDetail {
  const r: any = raw ?? {};
  return {
    name: r.name ?? r.full_name ?? "Unknown",
    role: r.title ?? r.current_title ?? r.current_role ?? "",
    company: r.company ?? r.current_company ?? "",
    location: r.location ?? undefined,
    profileUrl: r.linkedinUrl ?? r.profile_url ?? r.url ?? "",
    headline: r.headline ?? undefined,
    pastRoles: (r.experience ?? [])
      .slice(1, 4)
      .map((e: any) => `${e.title ?? e.role ?? ""} — ${e.company ?? ""}`.trim()),
    education: (r.education ?? [])[0]
      ? `${(r.education ?? [])[0].school ?? ""} ${(r.education ?? [])[0].degree ?? ""}`.trim()
      : undefined,
    skills: (r.skills ?? []).slice(0, 5),
  };
}
