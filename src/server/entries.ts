import "server-only";
import { db } from "@/lib/db";
import { can, canEditEntry } from "@/lib/permissions";
import { berlinToUtc, rangeToInstants, type Range } from "@/lib/time";
import type { EntryInput } from "@/lib/validation";
import { DomainError, ForbiddenError, NotFoundError, isUniqueViolation } from "./errors";
import type { WorkspaceContext } from "./tenant";

const entrySelect = {
  id: true,
  description: true,
  startedAt: true,
  endedAt: true,
  billable: true,
  userId: true,
  user: { select: { name: true } },
  project: { select: { id: true, name: true, color: true } },
} as const;

/** Aktives Projekt dieses Workspaces – sonst Fehler (schützt vor fremden oder archivierten IDs). */
async function findActiveProject(ctx: WorkspaceContext, projectId: string) {
  const project = await db.project.findFirst({
    where: { id: projectId, workspaceId: ctx.workspaceId },
    select: { id: true, billable: true, archivedAt: true },
  });
  if (!project) throw new NotFoundError("Projekt nicht gefunden.");
  if (project.archivedAt) throw new DomainError("Auf archivierte Projekte kann keine Zeit gebucht werden.");
  return project;
}

export async function getRunningEntry(ctx: WorkspaceContext) {
  return db.timeEntry.findFirst({
    where: { workspaceId: ctx.workspaceId, userId: ctx.userId, endedAt: null },
    select: entrySelect,
  });
}

/** Ende eines Timers: mindestens eine Sekunde nach dem Start (Check-Constraint endedAt > startedAt). */
function stopTime(startedAt: Date, now = new Date()): Date {
  return now > startedAt ? now : new Date(startedAt.getTime() + 1000);
}

/**
 * Startet einen Timer. Ein bereits laufender Timer wird vorher beendet.
 * Gleichzeitige Klicks fängt der partielle Unique-Index in PostgreSQL ab.
 */
export async function startTimer(ctx: WorkspaceContext, input: { projectId: string; description: string }) {
  const project = await findActiveProject(ctx, input.projectId);
  const now = new Date();
  try {
    return await db.$transaction(async (tx) => {
      const running = await tx.timeEntry.findFirst({
        where: { workspaceId: ctx.workspaceId, userId: ctx.userId, endedAt: null },
        select: { id: true, startedAt: true },
      });
      if (running) {
        await tx.timeEntry.update({ where: { id: running.id }, data: { endedAt: stopTime(running.startedAt, now) } });
      }
      return tx.timeEntry.create({
        data: {
          workspaceId: ctx.workspaceId,
          userId: ctx.userId,
          projectId: project.id,
          description: input.description,
          billable: project.billable,
          startedAt: now,
        },
        select: { id: true },
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new DomainError("Es läuft bereits ein Timer.");
    throw error;
  }
}

export async function stopTimer(ctx: WorkspaceContext) {
  const running = await getRunningEntry(ctx);
  if (!running) return null;
  // updateMany mit endedAt: null, damit ein doppelter Klick den Endzeitpunkt nicht überschreibt.
  await db.timeEntry.updateMany({
    where: { id: running.id, endedAt: null },
    data: { endedAt: stopTime(running.startedAt) },
  });
  return running.id;
}

function toTimes(input: EntryInput) {
  const startedAt = berlinToUtc(input.date, input.start);
  const endedAt = berlinToUtc(input.date, input.end);
  if (endedAt <= startedAt) throw new DomainError("Das Ende muss nach dem Beginn liegen.");
  if (startedAt > new Date()) throw new DomainError("Zeiten in der Zukunft können nicht erfasst werden.");
  return { startedAt, endedAt };
}

export async function createEntry(ctx: WorkspaceContext, input: EntryInput) {
  await findActiveProject(ctx, input.projectId);
  return db.timeEntry.create({
    data: {
      workspaceId: ctx.workspaceId,
      userId: ctx.userId,
      projectId: input.projectId,
      description: input.description,
      billable: input.billable,
      ...toTimes(input),
    },
    select: { id: true },
  });
}

async function findEditableEntry(ctx: WorkspaceContext, id: string) {
  const entry = await db.timeEntry.findFirst({
    where: { id, workspaceId: ctx.workspaceId },
    select: { id: true, userId: true, endedAt: true, projectId: true },
  });
  // Fremde Einträge, die man nicht sehen darf, gelten als "nicht gefunden".
  if (!entry || (entry.userId !== ctx.userId && !can(ctx.role, "entries:view-all"))) {
    throw new NotFoundError("Eintrag nicht gefunden.");
  }
  if (!canEditEntry(ctx.role, ctx.userId, entry.userId)) throw new ForbiddenError();
  return entry;
}

export async function updateEntry(ctx: WorkspaceContext, id: string, input: EntryInput) {
  const entry = await findEditableEntry(ctx, id);
  if (!entry.endedAt) throw new DomainError("Ein laufender Timer kann erst nach dem Stoppen bearbeitet werden.");
  if (input.projectId !== entry.projectId) await findActiveProject(ctx, input.projectId);
  await db.timeEntry.update({
    where: { id },
    data: {
      projectId: input.projectId,
      description: input.description,
      billable: input.billable,
      ...toTimes(input),
    },
  });
}

export async function deleteEntry(ctx: WorkspaceContext, id: string) {
  await findEditableEntry(ctx, id);
  await db.timeEntry.delete({ where: { id } });
}

/**
 * Einträge in einem Zeitraum. Mitglieder sehen nur ihre eigenen,
 * Admins und Owner alle oder gefiltert nach Person.
 */
export async function listEntries(ctx: WorkspaceContext, range: Range, filter: { userId?: string } = {}) {
  const userId = can(ctx.role, "entries:view-all") ? filter.userId : ctx.userId;
  return db.timeEntry.findMany({
    where: {
      workspaceId: ctx.workspaceId,
      ...(userId ? { userId } : {}),
      startedAt: rangeToInstants(range),
    },
    orderBy: { startedAt: "desc" },
    select: entrySelect,
  });
}

export type EntryRow = Awaited<ReturnType<typeof listEntries>>[number];
