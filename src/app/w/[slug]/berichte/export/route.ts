import { notFound } from "next/navigation";
import { toCsv } from "@/lib/csv";
import { can } from "@/lib/permissions";
import { resolveRange } from "@/lib/report-range";
import { formatDuration, toDateString, toTimeString } from "@/lib/time";
import { exportRows } from "@/server/reports";
import { findContext } from "@/server/tenant";
import { getCurrentUser } from "@/server/session";

/** CSV-Export der Einträge (gleiche Rechte wie die Berichtsseite). */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Nicht angemeldet", { status: 401 });
  const { slug } = await params;
  const ctx = await findContext(user.id, slug);
  if (!ctx) notFound();

  const query = Object.fromEntries(new URL(request.url).searchParams);
  const range = resolveRange(query, toDateString(new Date()));
  const rows = await exportRows(ctx, range, { userId: query.person || undefined });
  const withAmounts = can(ctx.role, "reports:view-all");

  const header = [
    "Datum",
    "Beginn",
    "Ende",
    "Dauer (h:mm)",
    "Dauer (Stunden)",
    "Person",
    "Kunde",
    "Projekt",
    "Beschreibung",
    "Abrechenbar",
  ];
  if (withAmounts) header.push("Betrag (EUR)");

  const body = rows.map((r) => {
    const row: (string | number)[] = [
      r.day,
      toTimeString(r.startedAt),
      toTimeString(r.endedAt),
      formatDuration(r.minutes),
      (r.minutes / 60).toFixed(2).replace(".", ","),
      r.person,
      r.client,
      r.project,
      r.description,
      r.billable ? "ja" : "nein",
    ];
    if (withAmounts) row.push(((r.amountCents ?? 0) / 100).toFixed(2).replace(".", ","));
    return row;
  });

  return new Response(toCsv([header, ...body]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="stundenwerk-${ctx.slug}-${range.from}-bis-${range.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
