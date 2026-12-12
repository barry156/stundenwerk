import "server-only";
import { db } from "@/lib/db";
import { limitReached } from "@/lib/plans";
import type { ProjectInput } from "@/lib/validation";
import { DomainError, NotFoundError, isUniqueViolation } from "./errors";
import { assertCan, type WorkspaceContext } from "./tenant";

export type ProjectRow = {
  id: string;
  name: string;
  color: string;
  billable: boolean;
  hourlyRateCents: number;
  budgetMinutes: number | null;
  archivedAt: Date | null;
  clientId: string | null;
  clientName: string | null;
  trackedMinutes: number;
};

/** Projekte mit erfasster Gesamtzeit (nur abgeschlossene Einträge). */
export async function listProjects(ctx: WorkspaceContext, { includeArchived = false } = {}): Promise<ProjectRow[]> {
  const projects = await db.project.findMany({
    where: { workspaceId: ctx.workspaceId, ...(includeArchived ? {} : { archivedAt: null }) },
    orderBy: [{ archivedAt: { sort: "asc", nulls: "first" } }, { name: "asc" }],
    include: { client: { select: { name: true } } },
  });

  // Summe der Minuten pro Projekt direkt in PostgreSQL (Prisma kann keine berechneten Spalten summieren).
  const totals = await db.$queryRaw<{ projectId: string; minutes: number }[]>`
    SELECT "projectId", SUM(FLOOR(EXTRACT(EPOCH FROM ("endedAt" - "startedAt")) / 60))::int AS minutes
    FROM "time_entry"
    WHERE "workspaceId" = ${ctx.workspaceId} AND "endedAt" IS NOT NULL
    GROUP BY "projectId"`;
  const minutesByProject = new Map(totals.map((t) => [t.projectId, t.minutes]));

  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    billable: p.billable,
    hourlyRateCents: p.hourlyRateCents,
    budgetMinutes: p.budgetMinutes,
    archivedAt: p.archivedAt,
    clientId: p.clientId,
    clientName: p.client?.name ?? null,
    trackedMinutes: minutesByProject.get(p.id) ?? 0,
  }));
}

/** Aktive Projekte für Auswahllisten (Timer, Zeiteintrag). */
export async function projectOptions(ctx: WorkspaceContext) {
  return db.project.findMany({
    where: { workspaceId: ctx.workspaceId, archivedAt: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true, color: true, billable: true, client: { select: { name: true } } },
  });
}

async function assertClientInWorkspace(ctx: WorkspaceContext, clientId: string | null) {
  if (!clientId) return;
  const client = await db.client.findFirst({ where: { id: clientId, workspaceId: ctx.workspaceId } });
  if (!client) throw new NotFoundError("Kunde nicht gefunden.");
}

async function assertProjectLimit(ctx: WorkspaceContext) {
  const active = await db.project.count({ where: { workspaceId: ctx.workspaceId, archivedAt: null } });
  if (limitReached(ctx.plan, "activeProjects", active)) {
    throw new DomainError(
      "Im Free-Tarif sind höchstens 3 aktive Projekte möglich. Wechsle zu Pro oder archiviere ein Projekt.",
    );
  }
}

function toData(input: ProjectInput) {
  return {
    name: input.name,
    clientId: input.clientId,
    color: input.color,
    billable: input.billable,
    hourlyRateCents: input.hourlyRate,
    budgetMinutes: input.budgetHours,
  };
}

const DUPLICATE = "Ein Projekt mit diesem Namen gibt es bereits.";

export async function createProject(ctx: WorkspaceContext, input: ProjectInput) {
  assertCan(ctx, "projects:manage");
  await assertClientInWorkspace(ctx, input.clientId);
  await assertProjectLimit(ctx);
  try {
    return await db.project.create({
      data: { ...toData(input), workspaceId: ctx.workspaceId },
      select: { id: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new DomainError(DUPLICATE);
    throw error;
  }
}

async function findProject(ctx: WorkspaceContext, id: string) {
  const project = await db.project.findFirst({ where: { id, workspaceId: ctx.workspaceId } });
  if (!project) throw new NotFoundError("Projekt nicht gefunden.");
  return project;
}

export async function updateProject(ctx: WorkspaceContext, id: string, input: ProjectInput) {
  assertCan(ctx, "projects:manage");
  await findProject(ctx, id);
  await assertClientInWorkspace(ctx, input.clientId);
  try {
    await db.project.update({ where: { id }, data: toData(input) });
  } catch (error) {
    if (isUniqueViolation(error)) throw new DomainError(DUPLICATE);
    throw error;
  }
}

export async function setProjectArchived(ctx: WorkspaceContext, id: string, archived: boolean) {
  assertCan(ctx, "projects:manage");
  const project = await findProject(ctx, id);
  if (archived === (project.archivedAt !== null)) return;
  if (archived) {
    // Ein laufender Timer auf dem Projekt wird beim Archivieren beendet.
    await db.$transaction([
      db.timeEntry.updateMany({
        where: { projectId: id, endedAt: null },
        data: { endedAt: new Date() },
      }),
      db.project.update({ where: { id }, data: { archivedAt: new Date() } }),
    ]);
  } else {
    await assertProjectLimit(ctx);
    await db.project.update({ where: { id }, data: { archivedAt: null } });
  }
}

// --- Kunden -----------------------------------------------------------------

export async function listClients(ctx: WorkspaceContext) {
  return db.client.findMany({
    where: { workspaceId: ctx.workspaceId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, _count: { select: { projects: true } } },
  });
}

export async function createClient(ctx: WorkspaceContext, name: string) {
  assertCan(ctx, "projects:manage");
  try {
    return await db.client.create({ data: { name, workspaceId: ctx.workspaceId }, select: { id: true } });
  } catch (error) {
    if (isUniqueViolation(error)) throw new DomainError("Einen Kunden mit diesem Namen gibt es bereits.");
    throw error;
  }
}

export async function deleteClient(ctx: WorkspaceContext, id: string) {
  assertCan(ctx, "projects:manage");
  const { count } = await db.client.deleteMany({ where: { id, workspaceId: ctx.workspaceId } });
  if (count === 0) throw new NotFoundError("Kunde nicht gefunden.");
  // Projekte bleiben erhalten, ihr Kunde wird per ON DELETE SET NULL entfernt.
}
