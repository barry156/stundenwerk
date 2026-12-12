import "server-only";
import type { Plan } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { PLAN_LIMITS } from "@/lib/plans";
import { slugify } from "@/lib/slug";
import { DomainError } from "./errors";
import { assertCan, assertNotDemoWorkspace, type WorkspaceContext } from "./tenant";

export async function listWorkspaces(userId: string) {
  const memberships = await db.membership.findMany({
    where: { userId },
    orderBy: { workspace: { name: "asc" } },
    select: {
      role: true,
      workspace: { select: { slug: true, name: true, plan: true, _count: { select: { memberships: true } } } },
    },
  });
  return memberships.map(({ role, workspace }) => ({
    slug: workspace.slug,
    name: workspace.name,
    plan: workspace.plan,
    role,
    memberCount: workspace._count.memberships,
  }));
}

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name) || "workspace";
  const taken = new Set(
    (await db.workspace.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((w) => w.slug),
  );
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) {
    if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }
}

/** Legt einen Workspace an; die anlegende Person wird Owner. */
export async function createWorkspace(userId: string, name: string) {
  const owned = await db.membership.count({ where: { userId, role: "OWNER" } });
  if (owned >= 5) throw new DomainError("Du kannst höchstens 5 eigene Workspaces anlegen.");

  const slug = await uniqueSlug(name);
  return db.workspace.create({
    data: { name, slug, memberships: { create: { userId, role: "OWNER" } } },
    select: { slug: true },
  });
}

export async function renameWorkspace(ctx: WorkspaceContext, name: string) {
  assertCan(ctx, "members:manage");
  assertNotDemoWorkspace(ctx);
  await db.workspace.update({ where: { id: ctx.workspaceId }, data: { name } });
}

/** Tarifwechsel. In der Demo ohne Zahlungsanbieter: nur der Owner darf wechseln. */
export async function changePlan(ctx: WorkspaceContext, plan: Plan) {
  assertCan(ctx, "workspace:billing");
  assertNotDemoWorkspace(ctx);
  if (plan === "FREE") {
    const [projects, members] = await Promise.all([
      db.project.count({ where: { workspaceId: ctx.workspaceId, archivedAt: null } }),
      db.membership.count({ where: { workspaceId: ctx.workspaceId } }),
    ]);
    const free = PLAN_LIMITS.FREE;
    if (projects > free.activeProjects || members > free.members) {
      throw new DomainError(
        "Für den Free-Tarif sind höchstens 3 aktive Projekte und 3 Mitglieder erlaubt. Archiviere zuerst Projekte oder entferne Mitglieder.",
      );
    }
  }
  await db.workspace.update({ where: { id: ctx.workspaceId }, data: { plan } });
}

export async function deleteWorkspace(ctx: WorkspaceContext, confirmation: string) {
  assertCan(ctx, "workspace:delete");
  assertNotDemoWorkspace(ctx);
  if (confirmation !== ctx.slug) {
    throw new DomainError("Bitte gib zur Bestätigung den Kurznamen des Workspaces ein.");
  }
  await db.workspace.delete({ where: { id: ctx.workspaceId } });
}
