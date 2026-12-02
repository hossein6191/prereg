// POST /api/demo/self-report {"study": "P9"}: the demo lab self-reports study D's own results page, the pinned
// d-vocab-texts.html, on its own open demo D study. The visitor names a study id and nothing else.

import { selfReport } from "@/lib/demo-server";
import { parseStudyId } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  let id = "";
  try {
    const text = await request.text();
    if (text.length > 100) throw new Error("too long");
    id = parseStudyId(String((JSON.parse(text) as { study?: unknown }).study ?? ""));
  } catch {
    id = "";
  }
  if (!id) return Response.json({ ok: false, reason: 'send {"study": "P1"}' }, { status: 400, headers: { "cache-control": "no-store" } });
  const answer = await selfReport(id);
  return Response.json(answer.body, { status: answer.status, headers: { "cache-control": "no-store" } });
}
