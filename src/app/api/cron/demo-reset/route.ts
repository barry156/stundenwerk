import { timingSafeEqual } from "node:crypto";
import { resetDemo } from "@/demo/seed-demo";
import { db } from "@/lib/db";
import { DEMO_MODE } from "@/lib/demo";

/**
 * Setzt die Demo jede Nacht zurück (Vercel Cron, siehe vercel.json).
 * Vercel schickt "Authorization: Bearer <CRON_SECRET>"; ohne Demo-Modus passiert nichts.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const authorized =
    !!secret && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));

  if (!authorized) return new Response("Nicht erlaubt", { status: 401 });
  if (!DEMO_MODE) return new Response("Demo-Modus ist aus", { status: 409 });

  const result = await resetDemo(db);
  return Response.json({ ok: true, ...result });
}
