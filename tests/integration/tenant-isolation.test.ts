import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { deleteEntry, listEntries, startTimer } from "@/server/entries";
import { NotFoundError } from "@/server/errors";
import { listProjects, updateProject } from "@/server/projects";
import { buildReport } from "@/server/reports";
import { findContext } from "@/server/tenant";
import { contextFor, createEntry, createProject, createUser, createWorkspace } from "../support/factories";

const projectInput = {
  name: "Neu",
  clientId: null,
  color: "#000000",
  billable: true,
  hourlyRate: 0,
  budgetHours: null,
};

async function twoWorkspaces() {
  const alice = await createUser("Alice");
  const bob = await createUser("Bob");
  const a = await createWorkspace(alice, { name: "Alpha" });
  const b = await createWorkspace(bob, { name: "Beta" });
  const projectB = await createProject(b, { name: "Geheim" });
  const entryB = await createEntry(b, projectB, bob, new Date("2026-12-01T09:00:00Z"), 60);
  return { alice, bob, a, b, projectB, entryB, ctxA: await contextFor(alice, a) };
}

describe("Mandantentrennung", () => {
  it("gibt ohne Mitgliedschaft keinen Kontext", async () => {
    const { alice, b } = await twoWorkspaces();
    expect(await findContext(alice.id, b.slug)).toBeNull();
  });

  it("listet nur Projekte und Einträge des eigenen Workspaces", async () => {
    const { ctxA } = await twoWorkspaces();
    expect(await listProjects(ctxA)).toEqual([]);
    expect(await listEntries(ctxA, { from: "2026-12-01", to: "2026-12-31" })).toEqual([]);
  });

  it("behandelt fremde IDs als nicht gefunden", async () => {
    const { ctxA, projectB, entryB } = await twoWorkspaces();
    await expect(updateProject(ctxA, projectB.id, projectInput)).rejects.toBeInstanceOf(NotFoundError);
    await expect(startTimer(ctxA, { projectId: projectB.id, description: "" })).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteEntry(ctxA, entryB.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(await db.timeEntry.count({ where: { id: entryB.id } })).toBe(1);
  });

  it("zählt fremde Zeiten nicht im Bericht", async () => {
    const { ctxA } = await twoWorkspaces();
    const report = await buildReport(ctxA, { from: "2026-12-01", to: "2026-12-31" });
    expect(report.totalMinutes).toBe(0);
  });
});
