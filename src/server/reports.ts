import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { amountCents } from "@/lib/money";
import { can } from "@/lib/permissions";
import { TIME_ZONE, daysInRange, durationMinutes, rangeToInstants, toDateString, type Range } from "@/lib/time";
import type { WorkspaceContext } from "./tenant";

type Row = {
  projectId: string;
  projectName: string;
  color: string;
  budgetMinutes: number | null;
  userId: string;
  userName: string;
  clientName: string | null;
  day: string;
  minutes: number;
  billableMinutes: number;
  amountCents: number;
};

export type ProjectSummary = {
  id: string;
  name: string;
  color: string;
  clientName: string | null;
  minutes: number;
  billableMinutes: number;
  amountCents: number;
  budgetMinutes: number | null;
};

export type Report = {
  range: Range;
  /** false = Mitglied: nur eigene Zeiten, keine Beträge */
  teamView: boolean;
  totalMinutes: number;
  billableMinutes: number;
  amountCents: number;
  byProject: ProjectSummary[];
  byMember: { id: string; name: string; minutes: number; billableMinutes: number }[];
  byDay: { day: string; minutes: number }[];
};

/**
 * Bericht über abgeschlossene Einträge in einem Zeitraum, gruppiert in PostgreSQL
 * nach Projekt, Person und Kalendertag (in Berliner Zeit).
 */
export async function buildReport(
  ctx: WorkspaceContext,
  range: Range,
  filter: { userId?: string } = {},
): Promise<Report> {
  const teamView = can(ctx.role, "reports:view-all");
  const userId = teamView ? filter.userId : ctx.userId;
  const { gte, lt } = rangeToInstants(range);
  const userFilter = userId ? Prisma.sql`AND e."userId" = ${userId}` : Prisma.empty;

  const rows = await db.$queryRaw<Row[]>`
    SELECT
      p."id" AS "projectId", p."name" AS "projectName", p."color", p."budgetMinutes",
      u."id" AS "userId", u."name" AS "userName", c."name" AS "clientName",
      to_char((e."startedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TIME_ZONE}, 'YYYY-MM-DD') AS "day",
      SUM(FLOOR(EXTRACT(EPOCH FROM (e."endedAt" - e."startedAt")) / 60))::int AS "minutes",
      SUM(CASE WHEN e."billable" THEN FLOOR(EXTRACT(EPOCH FROM (e."endedAt" - e."startedAt")) / 60) ELSE 0 END)::int
        AS "billableMinutes",
      -- Betrag pro Eintrag runden und dann summieren: identisch mit dem CSV-Export
      SUM(CASE WHEN e."billable"
        THEN ROUND(FLOOR(EXTRACT(EPOCH FROM (e."endedAt" - e."startedAt")) / 60) * p."hourlyRateCents" / 60.0)
        ELSE 0 END)::int AS "amountCents"
    FROM "time_entry" e
    JOIN "project" p ON p."id" = e."projectId"
    JOIN "user" u ON u."id" = e."userId"
    LEFT JOIN "client" c ON c."id" = p."clientId"
    WHERE e."workspaceId" = ${ctx.workspaceId}
      AND e."endedAt" IS NOT NULL
      AND e."startedAt" >= ${gte} AND e."startedAt" < ${lt}
      ${userFilter}
    GROUP BY p."id", u."id", c."name", "day"`;

  const projects = new Map<string, ProjectSummary>();
  const members = new Map<string, Report["byMember"][number]>();
  const days = new Map(daysInRange(range).map((day) => [day, 0]));

  for (const row of rows) {
    const amount = teamView ? row.amountCents : 0;
    const project = projects.get(row.projectId) ?? {
      id: row.projectId,
      name: row.projectName,
      color: row.color,
      clientName: row.clientName,
      minutes: 0,
      billableMinutes: 0,
      amountCents: 0,
      budgetMinutes: row.budgetMinutes,
    };
    project.minutes += row.minutes;
    project.billableMinutes += row.billableMinutes;
    project.amountCents += amount;
    projects.set(row.projectId, project);

    const member = members.get(row.userId) ?? { id: row.userId, name: row.userName, minutes: 0, billableMinutes: 0 };
    member.minutes += row.minutes;
    member.billableMinutes += row.billableMinutes;
    members.set(row.userId, member);

    days.set(row.day, (days.get(row.day) ?? 0) + row.minutes);
  }

  const byProject = [...projects.values()].sort((a, b) => b.minutes - a.minutes);
  return {
    range,
    teamView,
    totalMinutes: byProject.reduce((sum, p) => sum + p.minutes, 0),
    billableMinutes: byProject.reduce((sum, p) => sum + p.billableMinutes, 0),
    amountCents: byProject.reduce((sum, p) => sum + p.amountCents, 0),
    byProject,
    byMember: [...members.values()].sort((a, b) => b.minutes - a.minutes),
    byDay: [...days.entries()].map(([day, minutes]) => ({ day, minutes })),
  };
}

/** Einzelne Einträge für den CSV-Export (gleiche Sichtbarkeitsregeln wie der Bericht). */
export async function exportRows(ctx: WorkspaceContext, range: Range, filter: { userId?: string } = {}) {
  const teamView = can(ctx.role, "reports:view-all");
  const userId = teamView ? filter.userId : ctx.userId;
  const entries = await db.timeEntry.findMany({
    where: {
      workspaceId: ctx.workspaceId,
      endedAt: { not: null },
      startedAt: rangeToInstants(range),
      ...(userId ? { userId } : {}),
    },
    orderBy: { startedAt: "asc" },
    select: {
      startedAt: true,
      endedAt: true,
      description: true,
      billable: true,
      user: { select: { name: true } },
      project: { select: { name: true, hourlyRateCents: true, client: { select: { name: true } } } },
    },
  });

  return entries.map((e) => {
    const minutes = durationMinutes(e.startedAt, e.endedAt!);
    return {
      day: toDateString(e.startedAt),
      startedAt: e.startedAt,
      endedAt: e.endedAt!,
      person: e.user.name,
      client: e.project.client?.name ?? "",
      project: e.project.name,
      description: e.description,
      billable: e.billable,
      minutes,
      amountCents: teamView && e.billable ? amountCents(minutes, e.project.hourlyRateCents) : null,
    };
  });
}
