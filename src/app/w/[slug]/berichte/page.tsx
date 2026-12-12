import type { Metadata } from "next";
import Link from "next/link";
import { HoursChart } from "@/components/hours-chart";
import {
  Card,
  CardHeader,
  ColorDot,
  EmptyState,
  Input,
  PageHeader,
  Progress,
  Select,
  Stat,
  buttonClass,
  cn,
} from "@/components/ui";
import { formatEuro } from "@/lib/money";
import { PRESETS, resolveRange, type Preset } from "@/lib/report-range";
import { formatDate, formatDay, formatDuration, formatHours, toDateString } from "@/lib/time";
import { listMembers } from "@/server/members";
import { listProjects } from "@/server/projects";
import { buildReport } from "@/server/reports";
import { requireWorkspace } from "@/server/tenant";

export const metadata: Metadata = { title: "Berichte" };

type Query = { zeitraum?: string; von?: string; bis?: string; person?: string };

export default async function ReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const ctx = await requireWorkspace(slug);
  const range = resolveRange(query, toDateString(new Date()));
  const report = await buildReport(ctx, range, { userId: query.person || undefined });
  const [members, projects] = report.teamView
    ? await Promise.all([listMembers(ctx), listProjects(ctx, { includeArchived: true })])
    : [[], []];
  const totalByProject = new Map(projects.map((p) => [p.id, p.trackedMinutes]));
  const person = report.teamView ? query.person : undefined;

  const base = `/w/${ctx.slug}/berichte`;
  const presetLink = (preset: Preset) =>
    `${base}?${new URLSearchParams({ zeitraum: preset, ...(person ? { person } : {}) })}`;
  const exportParams = new URLSearchParams({ von: range.from, bis: range.to, ...(person ? { person } : {}) });

  return (
    <>
      <PageHeader
        title="Berichte"
        description={`${formatDate(range.from)} – ${formatDate(range.to)}${report.teamView ? "" : " · nur deine Zeiten"}`}
        action={
          <a href={`${base}/export?${exportParams}`} className={buttonClass("secondary")} download>
            CSV exportieren
          </a>
        }
      />

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <nav aria-label="Zeitraum" className="flex flex-wrap gap-1">
          {(Object.keys(PRESETS) as Preset[]).map((preset) => (
            <Link
              key={preset}
              href={presetLink(preset)}
              aria-current={range.preset === preset ? "true" : undefined}
              className={cn(buttonClass(range.preset === preset ? "primary" : "secondary", "sm"))}
            >
              {PRESETS[preset]}
            </Link>
          ))}
        </nav>
        <form className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="von" className="block text-xs text-zinc-500">
              Von
            </label>
            <Input id="von" name="von" type="date" defaultValue={range.from} className="py-1.5" />
          </div>
          <div>
            <label htmlFor="bis" className="block text-xs text-zinc-500">
              Bis
            </label>
            <Input id="bis" name="bis" type="date" defaultValue={range.to} className="py-1.5" />
          </div>
          {report.teamView && (
            <div>
              <label htmlFor="person" className="block text-xs text-zinc-500">
                Person
              </label>
              <Select id="person" name="person" defaultValue={person ?? ""} className="w-44 py-1.5">
                <option value="">Ganzes Team</option>
                {members.map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {m.user.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <button className={buttonClass("secondary", "sm")}>Anwenden</button>
        </form>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Erfasste Zeit" value={formatDuration(report.totalMinutes)} hint="Stunden:Minuten" />
        <Stat
          label="Abrechenbar"
          value={formatDuration(report.billableMinutes)}
          hint={
            report.totalMinutes
              ? `${Math.round((report.billableMinutes / report.totalMinutes) * 100)} % der Zeit`
              : undefined
          }
        />
        {report.teamView ? (
          <Stat label="Abrechenbarer Betrag" value={formatEuro(report.amountCents)} hint="netto, nach Stundensätzen" />
        ) : (
          <Stat label="Projekte" value={String(report.byProject.length)} />
        )}
      </div>

      {report.totalMinutes === 0 ? (
        <Card>
          <EmptyState title="Keine abgeschlossenen Einträge in diesem Zeitraum" />
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader title="Stunden pro Tag" />
            <div className="p-5">
              <HoursChart data={report.byDay.map((d) => ({ label: formatDay(d.day), hours: d.minutes / 60 }))} />
            </div>
          </Card>

          <Card className="overflow-x-auto">
            <CardHeader title="Nach Projekt" />
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-zinc-500">
                <tr>
                  <th scope="col" className="px-5 py-2 font-medium">
                    Projekt
                  </th>
                  <th scope="col" className="px-5 py-2 text-right font-medium">
                    Zeit
                  </th>
                  <th scope="col" className="px-5 py-2 text-right font-medium">
                    Abrechenbar
                  </th>
                  {report.teamView && (
                    <th scope="col" className="px-5 py-2 text-right font-medium">
                      Betrag
                    </th>
                  )}
                  {report.teamView && (
                    <th scope="col" className="w-40 px-5 py-2 font-medium">
                      Budget gesamt
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {report.byProject.map((p) => {
                  const total = totalByProject.get(p.id) ?? 0;
                  return (
                    <tr key={p.id}>
                      <th scope="row" className="px-5 py-3 text-left font-medium">
                        <span className="flex items-center gap-2">
                          <ColorDot color={p.color} />
                          <span>
                            {p.name}
                            {p.clientName && (
                              <span className="block text-xs font-normal text-zinc-500">{p.clientName}</span>
                            )}
                          </span>
                        </span>
                      </th>
                      <td className="px-5 py-3 text-right tabular-nums">{formatDuration(p.minutes)}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{formatDuration(p.billableMinutes)}</td>
                      {report.teamView && (
                        <td className="px-5 py-3 text-right tabular-nums">{formatEuro(p.amountCents)}</td>
                      )}
                      {report.teamView && (
                        <td className="px-5 py-3">
                          {p.budgetMinutes ? (
                            <Progress
                              value={total / p.budgetMinutes}
                              label={`Budget ${p.name}: ${formatHours(total)} von ${formatHours(p.budgetMinutes)}`}
                            />
                          ) : (
                            <span className="text-xs text-zinc-400">–</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-zinc-200 font-semibold">
                <tr>
                  <th scope="row" className="px-5 py-3 text-left">
                    Summe
                  </th>
                  <td className="px-5 py-3 text-right tabular-nums">{formatDuration(report.totalMinutes)}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{formatDuration(report.billableMinutes)}</td>
                  {report.teamView && (
                    <td className="px-5 py-3 text-right tabular-nums">{formatEuro(report.amountCents)}</td>
                  )}
                  {report.teamView && <td />}
                </tr>
              </tfoot>
            </table>
          </Card>

          {report.teamView && report.byMember.length > 0 && (
            <Card className="overflow-x-auto">
              <CardHeader title="Nach Person" />
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-zinc-500">
                  <tr>
                    <th scope="col" className="px-5 py-2 font-medium">
                      Person
                    </th>
                    <th scope="col" className="px-5 py-2 text-right font-medium">
                      Zeit
                    </th>
                    <th scope="col" className="px-5 py-2 text-right font-medium">
                      Abrechenbar
                    </th>
                    <th scope="col" className="px-5 py-2 text-right font-medium">
                      Anteil abrechenbar
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {report.byMember.map((m) => (
                    <tr key={m.id}>
                      <th scope="row" className="px-5 py-3 text-left font-medium">
                        {m.name}
                      </th>
                      <td className="px-5 py-3 text-right tabular-nums">{formatDuration(m.minutes)}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{formatDuration(m.billableMinutes)}</td>
                      <td className="px-5 py-3 text-right tabular-nums">
                        {m.minutes ? Math.round((m.billableMinutes / m.minutes) * 100) : 0} %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
