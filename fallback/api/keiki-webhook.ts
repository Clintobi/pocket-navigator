/**
 * Keiki external-harness webhook — Pocket Navigator fallback route.
 *
 * Keiki delivers inbound messages to this endpoint as signed push webhooks;
 * the handler replies through Keiki so the message lands back in the same
 * iMessage thread. Deploy on Vercel (Hobby tier is enough for the demo).
 *
 * ⚠️ CONFIRM AGAINST KEIKI DOCS when wiring: the exact webhook payload shape,
 * the signature header name, and the reply call are the pieces Keiki's
 * `@onkeiki/ai-sdk` handler normally abstracts. If the SDK is available in the
 * workspace, prefer wrapping `handleMessage` in it and delete the manual
 * payload parsing below — it is written defensively on purpose.
 *
 * Environment:
 *   MONID_API_KEY        — Monid dashboard key (see ../lib/monid.ts)
 *   KEIKI_API_KEY        — Keiki key/token for sending replies (dashboard)
 *   KEIKI_WEBHOOK_SECRET — shared secret for verifying Keiki push signatures
 */
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createHmac, timingSafeEqual } from "node:crypto";
import { handleMessage } from "../lib/agent";

interface KeikiInbound {
  conversation_id?: string;
  conversationId?: string;
  message?: { text?: string };
  text?: string;
}

function verifySignature(req: VercelRequest): boolean {
  const secret = process.env.KEIKI_WEBHOOK_SECRET;
  if (!secret) return false; // fail closed: no secret configured, no service
  const provided = req.headers["x-keiki-signature"];
  if (typeof provided !== "string") return false;
  const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
  } catch {
    return false;
  }
}

async function sendReply(conversationId: string, text: string): Promise<void> {
  const key = process.env.KEIKI_API_KEY;
  if (!key) throw new Error("KEIKI_API_KEY is not set.");
  // TODO(confirm-in-keiki-docs): endpoint + payload for outbound sends on the
  // external harness. This is the documented shape in spirit; verify once,
  // then leave it alone.
  const res = await fetch("https://api.onkeiki.com/v1/messages", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ conversation_id: conversationId, text }),
  });
  if (!res.ok) throw new Error(`Keiki send failed: HTTP ${res.status} ${await res.text()}`);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "method not allowed" });
  if (!verifySignature(req)) return res.status(401).json({ error: "bad signature" });

  const body = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) as KeikiInbound;
  const conversationId = body.conversation_id ?? body.conversationId ?? "default";
  const text = body.message?.text ?? body.text ?? "";

  try {
    const reply = await handleMessage(conversationId, text);
    await sendReply(conversationId, reply);
    return res.status(200).json({ ok: true });
  } catch (err) {
    // Never leave the user staring at a dead thread during the demo.
    console.error("handler error", err);
    try {
      await sendReply(conversationId, "Something broke on my side — try that once more?");
    } catch {
      /* nothing more we can do */
    }
    return res.status(200).json({ ok: false });
  }
}
