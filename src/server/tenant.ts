import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Plan, Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { isDemoWorkspace } from "@/lib/demo";
import { can, type Action } from "@/lib/permissions";
import { ForbiddenError } from "./errors";
import { requireUser, type CurrentUser } from "./session";

/**
 * Kontext jeder fachlichen Operation: wer handelt, in welchem Workspace, mit welcher Rolle.
 * Alle Funktionen der Datenschicht bekommen diesen Kontext und filtern nach workspaceId.
 */
export type WorkspaceContext = {
  workspaceId: string;
  slug: string;
  name: string;
  plan: Plan;
  userId: string;
  role: Role;
};

export async function findContext(userId: string, slug: string): Promise<WorkspaceContext | null> {
  const membership = await db.membership.findFirst({
    where: { userId, workspace: { slug } },
    select: { role: true, workspace: { select: { id: true, slug: true, name: true, plan: true } } },
  });
  if (!membership) return null;
  const { workspace } = membership;
  return {
    workspaceId: workspace.id,
    slug: workspace.slug,
    name: workspace.name,
    plan: workspace.plan,
    userId,
    role: membership.role,
  };
}

/**
 * Für Seiten und Server Actions: angemeldete Person + Mitgliedschaft im Workspace.
 * Wer kein Mitglied ist, bekommt 404 – so verrät die App nicht, welche Workspaces existieren.
 */
export const requireWorkspace = cache(async (slug: string): Promise<WorkspaceContext & { user: CurrentUser }> => {
  const user = await requireUser();
  const ctx = await findContext(user.id, slug);
  if (!ctx) notFound();
  return { ...ctx, user };
});

/** Im Demo-Modus bleiben Team und Bestand des Beispiel-Workspaces erhalten, damit die Demo für alle funktioniert. */
export function assertNotDemoWorkspace(ctx: WorkspaceContext): void {
  if (isDemoWorkspace(ctx.slug)) {
    throw new ForbiddenError("In der Demo ist das nicht möglich. Lege dafür einen eigenen Workspace an.");
  }
}

export function assertCan(ctx: WorkspaceContext, action: Action): void {
  if (!can(ctx.role, action)) throw new ForbiddenError();
}
