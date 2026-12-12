import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { getRunningEntry, startTimer, stopTimer } from "@/server/entries";
import { DomainError } from "@/server/errors";
import { setProjectArchived } from "@/server/projects";
import { contextFor, createProject, createUser, createWorkspace } from "../support/factories";

async function setup() {
  const owner = await createUser("Lena");
  const workspace = await createWorkspace(owner);
  const project = await createProject(workspace, { name: "Website", billable: false });
  return { owner, workspace, project, ctx: await contextFor(owner, workspace) };
}

describe("Timer", () => {
  it("startet einen Timer und übernimmt die Abrechenbarkeit des Projekts", async () => {
    const { ctx, project } = await setup();
    await startTimer(ctx, { projectId: project.id, description: "Layout" });
    const running = await getRunningEntry(ctx);
    expect(running?.project.id).toBe(project.id);
    expect(running?.description).toBe("Layout");
    expect(running?.billable).toBe(false);
  });

  it("beendet den laufenden Timer, wenn ein neuer startet", async () => {
    const { ctx, project, workspace } = await setup();
    const other = await createProject(workspace, { name: "Shop" });
    await startTimer(ctx, { projectId: project.id, description: "" });
    await startTimer(ctx, { projectId: other.id, description: "" });
    const entries = await db.timeEntry.findMany({ orderBy: { createdAt: "asc" } });
    expect(entries).toHaveLength(2);
    expect(entries[0].endedAt).not.toBeNull();
    expect(entries[1].endedAt).toBeNull();
  });

  it("verhindert per Datenbank zwei laufende Timer pro Person", async () => {
    const { ctx, project, owner, workspace } = await setup();
    await startTimer(ctx, { projectId: project.id, description: "" });
    await expect(
      db.timeEntry.create({
        data: { workspaceId: workspace.id, projectId: project.id, userId: owner.id, startedAt: new Date() },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("stoppt den Timer, auch bei doppeltem Klick nur einmal", async () => {
    const { ctx, project } = await setup();
    await startTimer(ctx, { projectId: project.id, description: "" });
    await stopTimer(ctx);
    const [entry] = await db.timeEntry.findMany();
    expect(entry.endedAt!.getTime()).toBeGreaterThan(entry.startedAt.getTime());
    expect(await stopTimer(ctx)).toBeNull();
    expect((await db.timeEntry.findFirstOrThrow()).endedAt).toEqual(entry.endedAt);
  });

  it("bucht nicht auf archivierte Projekte und stoppt beim Archivieren", async () => {
    const { ctx, project } = await setup();
    await startTimer(ctx, { projectId: project.id, description: "" });
    await setProjectArchived(ctx, project.id, true);
    expect(await getRunningEntry(ctx)).toBeNull();
    await expect(startTimer(ctx, { projectId: project.id, description: "" })).rejects.toBeInstanceOf(DomainError);
  });
});
