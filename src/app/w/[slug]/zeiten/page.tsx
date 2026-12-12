import type { Metadata } from "next";
import Link from "next/link";
import { EntryForm } from "@/components/entry-form";
import { Card, CardHeader, EmptyState, PageHeader, Select, buttonClass } from "@/components/ui";
import { can, canEditEntry } from "@/lib/permissions";
import {
  addDays,
  durationMinutes,
  formatDay,
  formatDuration,
  isDateString,
  startOfWeek,
  toDateString,
} from "@/lib/time";
import { listEntries } from "@/server/entries";
import { listMembers } from "@/server/members";
import { projectOptions } from "@/server/projects";
import { requireWorkspace } from "@/server/tenant";
import { EntryRow } from "./entry-row";

export const metadata: Metadata = { title: "Zeiten" };

export default async function EntriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ woche?: string; person?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const ctx = await requireWorkspace(slug);
  const today = toDateString(new Date());
  const from = startOfWeek(query.woche && isDateString(query.woche) ? query.woche : today);
  const range = { from, to: addDays(from, 6) };
  const teamView = can(ctx.role, "entries:view-all");
  const person = teamView ? query.person : undefined;

  const [entries, projects, members] = await Promise.all([
    listEntries(ctx, range, { userId: person || undefined }),
    projectOptions(ctx),
    teamView ? listMembers(ctx) : Promise.resolve([]),
  ]);

  const options = projects.map((p) => ({ id: p.id, name: p.name, color: p.color, clientName: p.client?.name ?? null }));
  const byDay = new Map<string, typeof entries>();
  for (const entry of entries) {
    const day = toDateString(entry.startedAt);
    byDay.set(day, [...(byDay.get(day) ?? []), entry]);
  }
  const minutes = (list: typeof entries) =>
    list.reduce((sum, e) => sum + (e.endedAt ? durationMinutes(e.startedAt, e.endedAt) : 0), 0);

  const link = (week: string) => {
    const params = new URLSearchParams({ woche: week, ...(person ? { person } : {}) });
    return `/w/${ctx.slug}/zeiten?${params}`;
  };

  return (
    <>
      <PageHeader
        title="Zeiten"
        description={teamView ? "Alle erfassten Zeiten im Team." : "Deine erfassten Zeiten."}
      />

      <Card className="mb-6">
        <CardHeader title="Zeit nachtragen" description="Für Arbeit, bei der der Timer nicht lief." />
        <div className="p-5">
          {options.length ? (
            <EntryForm
              slug={ctx.slug}
              projects={options}
              defaults={{ projectId: "", description: "", date: today, start: "09:00", end: "10:00", billable: true }}
            />
          ) : (
            <p className="text-sm text-zinc-500">Es gibt noch keine aktiven Projekte.</p>
          )}
        </div>
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={link(addDays(from, -7))} className={buttonClass("secondary", "sm")} aria-label="Vorherige Woche">
            ←
          </Link>
          <p className="min-w-44 text-center text-sm font-medium">
            {formatDay(range.from)} – {formatDay(range.to)}
          </p>
          <Link href={link(addDays(from, 7))} className={buttonClass("secondary", "sm")} aria-label="Nächste Woche">
            →
          </Link>
          {from !== startOfWeek(today) && (
            <Link href={link(today)} className={buttonClass("ghost", "sm")}>
              Diese Woche
            </Link>
          )}
        </div>
        {teamView && (
          <form className="flex items-center gap-2">
            <input type="hidden" name="woche" value={from} />
            <label htmlFor="person" className="text-sm text-zinc-600">
              Person
            </label>
            <Select id="person" name="person" defaultValue={person ?? ""} className="w-48">
              <option value="">Alle</option>
              {members.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name}
                </option>
              ))}
            </Select>
            <button className={buttonClass("secondary", "sm")}>Filtern</button>
          </form>
        )}
      </div>

      <Card>
        {entries.length === 0 ? (
          <EmptyState title="Keine Einträge in dieser Woche" />
        ) : (
          <>
            {[...byDay.entries()].map(([day, list]) => (
              <section key={day} aria-labelledby={`day-${day}`}>
                <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50 px-5 py-2 first:rounded-t-xl">
                  <h2 id={`day-${day}`} className="text-sm font-semibold text-zinc-700">
                    {formatDay(day)}
                  </h2>
                  <span className="text-sm font-medium text-zinc-700 tabular-nums">
                    {formatDuration(minutes(list))}
                  </span>
                </div>
                <ul className="divide-y divide-zinc-100">
                  {list.map((entry) => (
                    <EntryRow
                      key={entry.id}
                      slug={ctx.slug}
                      entry={entry}
                      projects={options}
                      canEdit={canEditEntry(ctx.role, ctx.userId, entry.userId)}
                      showUser={teamView}
                    />
                  ))}
                </ul>
              </section>
            ))}
            <div className="flex justify-between rounded-b-xl border-t border-zinc-200 px-5 py-3 text-sm font-semibold">
              <span>Summe der Woche</span>
              <span className="tabular-nums">{formatDuration(minutes(entries))}</span>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
