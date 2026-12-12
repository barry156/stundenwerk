import type { Metadata } from "next";
import Link from "next/link";
import { HoursChart } from "@/components/hours-chart";
import { Timer } from "@/components/timer";
import { Card, CardHeader, ColorDot, EmptyState, Stat } from "@/components/ui";
import { formatEuro } from "@/lib/money";
import {
  addDays,
  durationMinutes,
  formatDay,
  formatDuration,
  formatHours,
  startOfWeek,
  toDateString,
  toTimeString,
} from "@/lib/time";
import { getRunningEntry, listEntries } from "@/server/entries";
import { projectOptions } from "@/server/projects";
import { buildReport } from "@/server/reports";
import { requireWorkspace } from "@/server/tenant";

export const metadata: Metadata = { title: "Übersicht" };

export default async function DashboardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const today = toDateString(new Date());
  const week = { from: startOfWeek(today), to: addDays(startOfWeek(today), 6) };
  const ownCtx = { ...ctx, role: "MEMBER" as const }; // eigene Sicht, unabhängig von der Rolle

  const [running, projects, myWeek, teamWeek, recent] = await Promise.all([
    getRunningEntry(ctx),
    projectOptions(ctx),
    buildReport(ownCtx, week),
    ctx.role === "MEMBER" ? null : buildReport(ctx, week),
    listEntries(ownCtx, { from: addDays(today, -6), to: today }),
  ]);

  const todayMinutes = myWeek.byDay.find((d) => d.day === today)?.minutes ?? 0;
  const finished = recent.filter((e) => e.endedAt).slice(0, 6);

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Hallo {ctx.user.name.split(" ")[0]}!</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Woche vom {formatDay(week.from)} bis {formatDay(week.to)}
        </p>
      </div>

      <Card className="mb-6 p-5">
        <Timer
          slug={ctx.slug}
          running={running}
          projects={projects.map((p) => ({
            id: p.id,
            name: p.name,
            color: p.color,
            clientName: p.client?.name ?? null,
          }))}
        />
      </Card>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Heute" value={formatDuration(todayMinutes)} hint="abgeschlossene Einträge" />
        <Stat
          label="Diese Woche"
          value={formatDuration(myWeek.totalMinutes)}
          hint={`davon ${formatDuration(myWeek.billableMinutes)} abrechenbar`}
        />
        {teamWeek ? (
          <>
            <Stat
              label="Team diese Woche"
              value={formatDuration(teamWeek.totalMinutes)}
              hint={`${teamWeek.byMember.length} Personen`}
            />
            <Stat label="Abrechenbar (Team)" value={formatEuro(teamWeek.amountCents)} hint="diese Woche" />
          </>
        ) : (
          <Stat
            label="Abrechenbarer Anteil"
            value={myWeek.totalMinutes ? `${Math.round((myWeek.billableMinutes / myWeek.totalMinutes) * 100)} %` : "–"}
            hint="diese Woche"
          />
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Meine Stunden diese Woche" />
          <div className="p-5">
            <HoursChart data={myWeek.byDay.map((d) => ({ label: formatDay(d.day), hours: d.minutes / 60 }))} />
            <table className="sr-only">
              <caption>Stunden pro Tag</caption>
              <tbody>
                {myWeek.byDay.map((d) => (
                  <tr key={d.day}>
                    <th scope="row">{formatDay(d.day)}</th>
                    <td>{formatHours(d.minutes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Zuletzt erfasst"
            action={
              <Link href={`/w/${ctx.slug}/zeiten`} className="text-brand-700 text-sm font-medium hover:underline">
                Alle Zeiten
              </Link>
            }
          />
          {finished.length === 0 ? (
            <EmptyState title="Noch keine Einträge">Starte den Timer oder trage Zeiten nach.</EmptyState>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {finished.map((e) => (
                <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                  <ColorDot color={e.project.color} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{e.description || e.project.name}</p>
                    <p className="text-xs text-zinc-500">
                      {e.project.name} · {formatDay(toDateString(e.startedAt))}, {toTimeString(e.startedAt)}
                    </p>
                  </div>
                  <span className="text-sm text-zinc-700 tabular-nums">
                    {formatDuration(durationMinutes(e.startedAt, e.endedAt!))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
