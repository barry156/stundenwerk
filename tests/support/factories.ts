import { randomUUID } from "node:crypto";
import type { Plan, Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { findContext, type WorkspaceContext } from "@/server/tenant";

export async function createUser(
  name: string,
  email = `${name.toLowerCase()}-${randomUUID().slice(0, 8)}@example.test`,
) {
  return db.user.create({ data: { id: randomUUID(), name, email } });
}

/** Workspace mit Owner; weitere Mitglieder über addMember. */
export async function createWorkspace(owner: { id: string }, opts: { name?: string; plan?: Plan } = {}) {
  const name = opts.name ?? "Agentur";
  return db.workspace.create({
    data: {
      name,
      slug: `${name.toLowerCase()}-${randomUUID().slice(0, 8)}`,
      plan: opts.plan ?? "FREE",
      memberships: { create: { userId: owner.id, role: "OWNER" } },
    },
  });
}

export async function addMember(workspace: { id: string }, user: { id: string }, role: Role = "MEMBER") {
  return db.membership.create({ data: { workspaceId: workspace.id, userId: user.id, role } });
}

export async function contextFor(user: { id: string }, workspace: { slug: string }): Promise<WorkspaceContext> {
  const ctx = await findContext(user.id, workspace.slug);
  if (!ctx) throw new Error("Keine Mitgliedschaft");
  return ctx;
}

export async function createProject(
  workspace: { id: string },
  data: { name?: string; hourlyRateCents?: number; billable?: boolean; budgetMinutes?: number } = {},
) {
  return db.project.create({
    data: { workspaceId: workspace.id, name: data.name ?? `Projekt ${randomUUID().slice(0, 4)}`, ...data },
  });
}

/** Abgeschlossener Eintrag mit fester Dauer. */
export async function createEntry(
  workspace: { id: string },
  project: { id: string },
  user: { id: string },
  startedAt: Date,
  minutes: number,
  billable = true,
) {
  return db.timeEntry.create({
    data: {
      workspaceId: workspace.id,
      projectId: project.id,
      userId: user.id,
      startedAt,
      endedAt: new Date(startedAt.getTime() + minutes * 60_000),
      billable,
    },
  });
}
