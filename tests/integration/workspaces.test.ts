import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { DomainError, ForbiddenError } from "@/server/errors";
import { changePlan, createWorkspace as create, deleteWorkspace, listWorkspaces } from "@/server/workspaces";
import { addMember, contextFor, createProject, createUser, createWorkspace } from "../support/factories";

describe("Workspaces", () => {
  it("bekommen einen eindeutigen Kurznamen und die anlegende Person wird Owner", async () => {
    const user = await createUser("Lena");
    const first = await create(user.id, "Pixel & Co");
    const second = await create(user.id, "Pixel & Co");
    expect(first.slug).toBe("pixel-co");
    expect(second.slug).toBe("pixel-co-2");
    const list = await listWorkspaces(user.id);
    expect(list.map((w) => w.role)).toEqual(["OWNER", "OWNER"]);
  });

  it("Tarifwechsel nur durch den Owner", async () => {
    const owner = await createUser("Lena");
    const admin = await createUser("Tim");
    const workspace = await createWorkspace(owner);
    await addMember(workspace, admin, "ADMIN");
    await expect(changePlan(await contextFor(admin, workspace), "PRO")).rejects.toBeInstanceOf(ForbiddenError);
    await changePlan(await contextFor(owner, workspace), "PRO");
    expect((await db.workspace.findUniqueOrThrow({ where: { id: workspace.id } })).plan).toBe("PRO");
  });

  it("kein Wechsel zu Free, solange die Grenzen überschritten sind", async () => {
    const owner = await createUser("Lena");
    const workspace = await createWorkspace(owner, { plan: "PRO" });
    for (const name of ["A", "B", "C", "D"]) await createProject(workspace, { name });
    await expect(changePlan(await contextFor(owner, workspace), "FREE")).rejects.toBeInstanceOf(DomainError);
  });

  it("Löschen verlangt den Kurznamen als Bestätigung", async () => {
    const owner = await createUser("Lena");
    const workspace = await createWorkspace(owner);
    const ctx = await contextFor(owner, workspace);
    await expect(deleteWorkspace(ctx, "falsch")).rejects.toBeInstanceOf(DomainError);
    await deleteWorkspace(ctx, workspace.slug);
    expect(await db.workspace.count()).toBe(0);
  });
});
