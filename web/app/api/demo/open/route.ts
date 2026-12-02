// POST /api/demo/open: one step of entering four fresh demo studies (a deposit when the lab needs credit, then
// the next study's register()). The page calls it again until the set is complete. Takes no body: nothing a
// visitor sends is signed. Answers {ok, hashes, entered, set, note} or {ok: false, reason, retryAfter}.

import { openStep } from "@/lib/demo-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A deposit and a registration each wait up to 45 s to be final.
export const maxDuration = 120;

export async function POST(request: Request) {
  const client = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const answer = await openStep(client);
  return Response.json(answer.body, { status: answer.status, headers: { "cache-control": "no-store" } });
}
