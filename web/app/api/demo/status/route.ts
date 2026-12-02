// GET /api/demo/status: whether the demo lab can act now, the public address it derives from DEMO_KEY, and its
// newest demo studies ({A: "P6", B: "P7", ...}), or exactly why not: "no key set", "the key set is not a 0x
// private key of 64 hex characters", Studio's RPC not answering, or a lab with too little GEN. The key is never
// echoed.

import { demoStatusNow } from "@/lib/demo-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return Response.json(await demoStatusNow(), { headers: { "cache-control": "no-store" } });
}
