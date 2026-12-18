/**
 * iMessage reply formatting — Pocket Navigator fallback route.
 * Mirrors the formats in ../keiki/system-prompt.md exactly, so the demo reads
 * the same whichever route is live. Short lines, no markdown tables.
 */
import type { PersonSummary, ProfileDetail } from "./monid";

export const COST_LINE = "Reply 'open 2' for a full profile, or 'more' for the next 5. Cost so far: $0.00.";
export const RECEIPT_LINE = "Full profile read: $0.00. Sales Navigator: $99.99/mo.";

export const GREETING =
  "I'm Pocket Navigator. Text me who you're looking for — like 'founders of plumbing " +
  "companies in Texas' or 'dentists who own practices in Arizona' — and I'll find them " +
  "on LinkedIn. Sales Navigator charges $99.99/mo for this. I charge $0.00.";

export function formatSearchResults(people: PersonSummary[], offset: number): string {
  if (people.length === 0) {
    return "No matches for that search. Try broadening it — a wider location or a simpler role usually does it.";
  }
  const blocks = people.map((p, i) => {
    const n = offset + i + 1;
    const line = [p.role, p.company].filter(Boolean).join(", ");
    const loc = p.location ? ` · ${p.location}` : "";
    return `${n}. ${p.name} — ${line}${loc}\n   ${p.profileUrl}`;
  });
  return [...blocks, "", COST_LINE].join("\n");
}

export function formatProfile(p: ProfileDetail): string {
  const lines: string[] = [];
  lines.push(p.headline ? `${p.name} — ${p.headline}` : p.name);
  if (p.role || p.company) lines.push(`Now: ${[p.role, p.company].filter(Boolean).join(", ")}`);
  for (const role of p.pastRoles) lines.push(`Before: ${role}`);
  if (p.education) lines.push(`Education: ${p.education}`);
  if (p.skills.length) lines.push(`Skills: ${p.skills.join(", ")}`);
  lines.push(p.profileUrl);
  lines.push("");
  lines.push(RECEIPT_LINE);
  // Keiki/iMessage-friendly: keep summaries tight.
  return lines.join("\n").slice(0, 900);
}
