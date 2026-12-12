import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { canChangeRole, canRemoveMember } from "@/lib/permissions";
import { limitReached } from "@/lib/plans";
import { DomainError, ForbiddenError, NotFoundError } from "./errors";
import { assertCan, assertNotDemoWorkspace, type WorkspaceContext } from "./tenant";

const INVITATION_DAYS = 7;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function listMembers(ctx: WorkspaceContext) {
  const members = await db.membership.findMany({
    where: { workspaceId: ctx.workspaceId },
    select: { id: true, role: true, createdAt: true, user: { select: { id: true, name: true, email: true } } },
  });
  const order: Record<Role, number> = { OWNER: 0, ADMIN: 1, MEMBER: 2 };
  return members.sort((a, b) => order[a.role] - order[b.role] || a.user.name.localeCompare(b.user.name, "de"));
}

export async function listPendingInvitations(ctx: WorkspaceContext) {
  assertCan(ctx, "members:manage");
  return db.invitation.findMany({
    where: { workspaceId: ctx.workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, role: true, expiresAt: true, invitedBy: { select: { name: true } } },
  });
}

/**
 * Erstellt eine Einladung und gibt den Token im Klartext zurück (nur dieses eine Mal).
 * Gespeichert wird nur der Hash, damit ein Datenbank-Leak keine gültigen Links verrät.
 */
export async function createInvitation(ctx: WorkspaceContext, input: { email: string; role: "ADMIN" | "MEMBER" }) {
  assertCan(ctx, "members:manage");
  if (input.role === "ADMIN" && ctx.role !== "OWNER") {
    throw new ForbiddenError("Nur die Inhaberin oder der Inhaber kann Admins einladen.");
  }

  const [alreadyMember, members, pending] = await Promise.all([
    db.membership.findFirst({
      where: { workspaceId: ctx.workspaceId, user: { email: { equals: input.email, mode: "insensitive" } } },
      select: { id: true },
    }),
    db.membership.count({ where: { workspaceId: ctx.workspaceId } }),
    db.invitation.count({ where: { workspaceId: ctx.workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } } }),
  ]);
  if (alreadyMember) throw new DomainError("Diese Person ist bereits Mitglied.");
  if (limitReached(ctx.plan, "members", members + pending)) {
    throw new DomainError("Die Mitgliedergrenze deines Tarifs ist erreicht (offene Einladungen zählen mit).");
  }

  const token = randomBytes(32).toString("base64url");
  await db.$transaction([
    // Ältere offene Einladungen an dieselbe Adresse werden ersetzt.
    db.invitation.deleteMany({ where: { workspaceId: ctx.workspaceId, email: input.email, acceptedAt: null } }),
    db.invitation.create({
      data: {
        workspaceId: ctx.workspaceId,
        email: input.email,
        role: input.role,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + INVITATION_DAYS * 24 * 60 * 60 * 1000),
        invitedById: ctx.userId,
      },
    }),
  ]);
  return token;
}

export async function revokeInvitation(ctx: WorkspaceContext, id: string) {
  assertCan(ctx, "members:manage");
  const { count } = await db.invitation.deleteMany({
    where: { id, workspaceId: ctx.workspaceId, acceptedAt: null },
  });
  if (count === 0) throw new NotFoundError("Einladung nicht gefunden.");
}

/** Daten für die Einladungsseite; null, wenn der Link ungültig oder abgelaufen ist. */
export async function findInvitation(token: string) {
  const invitation = await db.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      email: true,
      role: true,
      expiresAt: true,
      acceptedAt: true,
      workspace: { select: { name: true, slug: true } },
      invitedBy: { select: { name: true } },
    },
  });
  if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date()) return null;
  return invitation;
}

/** Nimmt eine Einladung an. Die E-Mail-Adresse des Kontos muss zur Einladung passen. */
export async function acceptInvitation(user: { id: string; email: string }, token: string) {
  const invitation = await findInvitation(token);
  if (!invitation) throw new DomainError("Diese Einladung ist ungültig oder abgelaufen.");
  if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new ForbiddenError(`Diese Einladung gilt für ${invitation.email}. Melde dich mit dieser Adresse an.`);
  }

  await db.$transaction(async (tx) => {
    // Bedingtes Update: nur eine von zwei gleichzeitigen Annahmen gewinnt.
    const { count } = await tx.invitation.updateMany({
      where: { id: invitation.id, acceptedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (count === 0) throw new DomainError("Diese Einladung wurde bereits angenommen.");
    const workspace = await tx.workspace.findUniqueOrThrow({ where: { slug: invitation.workspace.slug } });
    await tx.membership.upsert({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId: user.id } },
      create: { workspaceId: workspace.id, userId: user.id, role: invitation.role },
      update: {},
    });
  });
  return invitation.workspace.slug;
}

async function findMembership(ctx: WorkspaceContext, membershipId: string) {
  const membership = await db.membership.findFirst({
    where: { id: membershipId, workspaceId: ctx.workspaceId },
    select: { id: true, role: true, userId: true },
  });
  if (!membership) throw new NotFoundError("Mitglied nicht gefunden.");
  return membership;
}

export async function changeRole(ctx: WorkspaceContext, membershipId: string, role: "ADMIN" | "MEMBER") {
  assertCan(ctx, "members:manage");
  assertNotDemoWorkspace(ctx);
  const target = await findMembership(ctx, membershipId);
  if (target.userId === ctx.userId) throw new DomainError("Die eigene Rolle kann nicht geändert werden.");
  if (!canChangeRole(ctx.role, target.role, role)) throw new ForbiddenError();
  await db.membership.update({ where: { id: target.id }, data: { role } });
}

export async function removeMember(ctx: WorkspaceContext, membershipId: string) {
  assertCan(ctx, "members:manage");
  assertNotDemoWorkspace(ctx);
  const target = await findMembership(ctx, membershipId);
  if (target.userId === ctx.userId) throw new DomainError("Nutze „Workspace verlassen“, um dich selbst zu entfernen.");
  if (!canRemoveMember(ctx.role, target.role)) throw new ForbiddenError();
  await removeMembershipAndStopTimer(ctx.workspaceId, target.id, target.userId);
}

export async function leaveWorkspace(ctx: WorkspaceContext) {
  assertNotDemoWorkspace(ctx);
  if (ctx.role === "OWNER") {
    throw new DomainError("Als Inhaber:in kannst du den Workspace nicht verlassen, nur löschen.");
  }
  const membership = await db.membership.findUniqueOrThrow({
    where: { workspaceId_userId: { workspaceId: ctx.workspaceId, userId: ctx.userId } },
    select: { id: true },
  });
  await removeMembershipAndStopTimer(ctx.workspaceId, membership.id, ctx.userId);
}

/** Erfasste Zeiten bleiben für Berichte erhalten; ein laufender Timer wird beendet. */
async function removeMembershipAndStopTimer(workspaceId: string, membershipId: string, userId: string) {
  await db.$transaction([
    db.timeEntry.updateMany({ where: { workspaceId, userId, endedAt: null }, data: { endedAt: new Date() } }),
    db.membership.delete({ where: { id: membershipId } }),
  ]);
}
