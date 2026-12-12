import { describe, expect, it } from "vitest";
import { createEntry as createManualEntry, deleteEntry, listEntries, startTimer, updateEntry } from "@/server/entries";
import { DomainError, NotFoundError } from "@/server/errors";
import { addMember, contextFor, createEntry, createProject, createUser, createWorkspace } from "../support/factories";

const december = { from: "2026-12-01", to: "2026-12-31" };

async function team() {
  const owner = await createUser("Lena");
  const admin = await createUser("Tim");
  const member = await createUser("Sara");
  const workspace = await createWorkspace(owner);
  await addMember(workspace, admin, "ADMIN");
  await addMember(workspace, member, "MEMBER");
  const project = await createProject(workspace, { name: "Website" });
  const ownerEntry = await createEntry(workspace, project, owner, new Date("2026-12-02T08:00:00Z"), 120);
  const memberEntry = await createEntry(workspace, project, member, new Date("2026-12-02T09:00:00Z"), 60);
  return {
    workspace,
    project,
    member,
    ownerEntry,
    memberEntry,
    adminCtx: await contextFor(admin, workspace),
    memberCtx: await contextFor(member, workspace),
  };
}

const input = (projectId: string, overrides = {}) => ({
  projectId,
  description: "Konzept",
  date: "2026-12-03",
  start: "09:00",
  end: "10:30",
  billable: true,
  ...overrides,
});

describe("Zeiteinträge", () => {
  it("zeigt Mitgliedern nur eigene Einträge, Admins alle", async () => {
    const { adminCtx, memberCtx, member } = await team();
    expect(await listEntries(memberCtx, december)).toHaveLength(1);
    expect(await listEntries(adminCtx, december)).toHaveLength(2);
    expect(await listEntries(adminCtx, december, { userId: member.id })).toHaveLength(1);
  });

  it("ignoriert den Personenfilter für Mitglieder", async () => {
    const { memberCtx, adminCtx } = await team();
    const entries = await listEntries(memberCtx, december, { userId: adminCtx.userId });
    expect(entries.every((e) => e.userId === memberCtx.userId)).toBe(true);
  });

  it("speichert manuelle Einträge in Berliner Zeit", async () => {
    const { memberCtx, project } = await team();
    await createManualEntry(memberCtx, input(project.id));
    const [entry] = await listEntries(memberCtx, { from: "2026-12-03", to: "2026-12-03" });
    expect(entry.startedAt.toISOString()).toBe("2026-12-03T08:00:00.000Z");
    expect(entry.endedAt?.toISOString()).toBe("2026-12-03T09:30:00.000Z");
  });

  it("lehnt Zeiten in der Zukunft ab", async () => {
    const { memberCtx, project } = await team();
    await expect(createManualEntry(memberCtx, input(project.id, { date: "2099-01-01" }))).rejects.toBeInstanceOf(
      DomainError,
    );
  });

  it("lässt Mitglieder fremde Einträge weder ändern noch löschen", async () => {
    const { memberCtx, ownerEntry, project } = await team();
    await expect(updateEntry(memberCtx, ownerEntry.id, input(project.id))).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteEntry(memberCtx, ownerEntry.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("lässt Admins fremde Einträge ändern", async () => {
    const { adminCtx, memberEntry, project, memberCtx } = await team();
    await updateEntry(adminCtx, memberEntry.id, input(project.id, { description: "korrigiert" }));
    const [entry] = await listEntries(memberCtx, { from: "2026-12-03", to: "2026-12-03" });
    expect(entry.description).toBe("korrigiert");
  });

  it("bearbeitet laufende Timer erst nach dem Stoppen", async () => {
    const { memberCtx, project } = await team();
    const { id } = await startTimer(memberCtx, { projectId: project.id, description: "" });
    await expect(updateEntry(memberCtx, id, input(project.id))).rejects.toBeInstanceOf(DomainError);
  });
});
