import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { getRunningEntry, startTimer } from "@/server/entries";
import { DomainError, ForbiddenError } from "@/server/errors";
import {
  acceptInvitation,
  changeRole,
  createInvitation,
  findInvitation,
  hashToken,
  leaveWorkspace,
  removeMember,
} from "@/server/members";
import { addMember, contextFor, createProject, createUser, createWorkspace } from "../support/factories";

async function setup() {
  const owner = await createUser("Lena");
  const admin = await createUser("Tim");
  const workspace = await createWorkspace(owner, { plan: "PRO" });
  const adminMembership = await addMember(workspace, admin, "ADMIN");
  return {
    workspace,
    owner,
    admin,
    adminMembership,
    ownerCtx: await contextFor(owner, workspace),
    adminCtx: await contextFor(admin, workspace),
  };
}

describe("Einladungen", () => {
  it("speichern nur den Hash des Tokens", async () => {
    const { ownerCtx } = await setup();
    const token = await createInvitation(ownerCtx, { email: "neu@example.test", role: "MEMBER" });
    const stored = await db.invitation.findFirstOrThrow();
    expect(stored.tokenHash).not.toBe(token);
    expect(stored.tokenHash).toBe(hashToken(token));
  });

  it("werden mit passender E-Mail angenommen, nur einmal", async () => {
    const { ownerCtx, workspace } = await setup();
    const token = await createInvitation(ownerCtx, { email: "neu@example.test", role: "MEMBER" });
    const user = await createUser("Neu", "Neu@Example.test");
    expect(await acceptInvitation(user, token)).toBe(workspace.slug);
    const ctx = await contextFor(user, workspace);
    expect(ctx.role).toBe("MEMBER");
    await expect(acceptInvitation(user, token)).rejects.toBeInstanceOf(DomainError);
  });

  it("gelten nicht für eine andere E-Mail-Adresse", async () => {
    const { ownerCtx } = await setup();
    const token = await createInvitation(ownerCtx, { email: "neu@example.test", role: "MEMBER" });
    const intruder = await createUser("Mallory");
    await expect(acceptInvitation(intruder, token)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("laufen ab", async () => {
    const { ownerCtx } = await setup();
    const token = await createInvitation(ownerCtx, { email: "neu@example.test", role: "MEMBER" });
    await db.invitation.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await findInvitation(token)).toBeNull();
  });

  it("an Admins darf nur der Owner verschicken", async () => {
    const { adminCtx } = await setup();
    await expect(createInvitation(adminCtx, { email: "x@example.test", role: "ADMIN" })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it("zählen zur Mitgliedergrenze im Free-Tarif", async () => {
    const owner = await createUser("Lena");
    const workspace = await createWorkspace(owner, { plan: "FREE" });
    const ctx = await contextFor(owner, workspace);
    await createInvitation(ctx, { email: "a@example.test", role: "MEMBER" });
    await createInvitation(ctx, { email: "b@example.test", role: "MEMBER" });
    await expect(createInvitation(ctx, { email: "c@example.test", role: "MEMBER" })).rejects.toThrow(
      /Mitgliedergrenze/,
    );
  });
});

describe("Rollen und Mitglieder", () => {
  it("Admins können andere Admins weder herabstufen noch entfernen", async () => {
    const { workspace, adminCtx } = await setup();
    const other = await createUser("Jonas");
    const membership = await addMember(workspace, other, "ADMIN");
    await expect(changeRole(adminCtx, membership.id, "MEMBER")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(removeMember(adminCtx, membership.id)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("der Owner kann Rollen ändern", async () => {
    const { ownerCtx, adminMembership } = await setup();
    await changeRole(ownerCtx, adminMembership.id, "MEMBER");
    expect((await db.membership.findUniqueOrThrow({ where: { id: adminMembership.id } })).role).toBe("MEMBER");
  });

  it("beim Entfernen wird ein laufender Timer beendet, Zeiten bleiben erhalten", async () => {
    const { ownerCtx, workspace } = await setup();
    const member = await createUser("Sara");
    const membership = await addMember(workspace, member);
    const project = await createProject(workspace);
    const memberCtx = await contextFor(member, workspace);
    await startTimer(memberCtx, { projectId: project.id, description: "" });

    await removeMember(ownerCtx, membership.id);
    expect(await getRunningEntry(memberCtx)).toBeNull();
    expect(await db.timeEntry.count({ where: { userId: member.id } })).toBe(1);
  });

  it("der Owner kann den Workspace nicht verlassen, andere schon", async () => {
    const { ownerCtx, adminCtx, workspace, admin } = await setup();
    await expect(leaveWorkspace(ownerCtx)).rejects.toBeInstanceOf(DomainError);
    await leaveWorkspace(adminCtx);
    expect(await db.membership.count({ where: { workspaceId: workspace.id, userId: admin.id } })).toBe(0);
  });
});
