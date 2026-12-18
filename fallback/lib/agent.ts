/**
 * Conversation logic — Pocket Navigator fallback route.
 *
 * Deliberately dumb and deterministic: the only "intelligence" is splitting the
 * user's text into search fields, which for the demo grammar ("find me X in Y",
 * "open 2", "more") a few patterns cover. If a hosted LLM pass is preferred,
 * replace `parseSearch` with a model call — the tool calls and formatting stay.
 *
 * State: last search results per conversation, held in memory. Fine for a demo
 * and a single-user line; swap for KV/Redis before calling it production.
 */
import { searchPeople, readProfile, type PersonSummary } from "./monid";
import { formatSearchResults, formatProfile, GREETING } from "./format";

interface ConvoState {
  results: PersonSummary[];
  shown: number; // how many results have been displayed
  greeted: boolean;
}

const convos = new Map<string, ConvoState>();

function stateFor(id: string): ConvoState {
  let s = convos.get(id);
  if (!s) {
    s = { results: [], shown: 0, greeted: false };
    convos.set(id, s);
  }
  return s;
}

/** Very small parser for the demo grammar. Returns null if the text isn't a search. */
export function parseSearch(text: string): { keywords: string; location?: string } | null {
  const t = text.trim().replace(/^find me\s+/i, "").replace(/^find\s+/i, "");
  if (!t) return null;
  const inMatch = t.match(/^(.*?)\s+in\s+([A-Za-z .]+)$/);
  if (inMatch) return { keywords: inMatch[1].trim(), location: inMatch[2].trim() };
  return { keywords: t };
}

export async function handleMessage(conversationId: string, text: string): Promise<string> {
  const s = stateFor(conversationId);
  const t = text.trim();

  if (!s.greeted) {
    s.greeted = true;
    // If the first real message is already a search, answer it and skip the greeting.
    if (!/^(hi|hello|hey|join)\b/i.test(t)) {
      const reply = await runSearch(s, t);
      if (reply) return reply;
    }
    return GREETING;
  }

  if (/^more$/i.test(t)) {
    if (!s.results.length) return "No active search — text me who you're looking for first.";
    const next = s.results.slice(s.shown, s.shown + 5);
    if (!next.length) return "That's everyone from that search. Try a broader one?";
    const offset = s.shown;
    s.shown += next.length;
    return formatSearchResults(next, offset);
  }

  const openMatch = t.match(/^open\s+#?(\d+)$/i) ?? t.match(/^(\d+)$/);
  if (openMatch) {
    const idx = parseInt(openMatch[1], 10) - 1;
    const person = s.results[idx];
    if (!person) return "That number isn't in the current list — run a search first, then 'open' a number from it.";
    const profile = await readProfile(person.profileUrl);
    return formatProfile(profile);
  }

  const reply = await runSearch(s, t);
  return reply ?? "Text me who you're looking for — e.g. 'dentists who own practices in Arizona'.";
}

async function runSearch(s: ConvoState, text: string): Promise<string | null> {
  const q = parseSearch(text);
  if (!q) return null;
  try {
    const results = await searchPeople({ keywords: q.keywords, location: q.location, limit: 10 });
    s.results = results;
    s.shown = Math.min(5, results.length);
    return formatSearchResults(results.slice(0, 5), 0);
  } catch (err) {
    // Monid doesn't charge for failed runs; if it's the free daily cap, say so.
    const msg = err instanceof Error ? err.message : String(err);
    if (/429|rate|limit|quota/i.test(msg)) {
      return "I've hit today's free search limit — it resets at midnight UTC.";
    }
    return "That search failed on the data side (no charge — Monid doesn't bill failed runs). Try rephrasing it?";
  }
}
