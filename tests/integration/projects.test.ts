import { describe, expect, it } from "vitest";
import { DomainError, ForbiddenError, NotFoundError } from "@/server/errors";
import { createClient, createProject, listProjects, setProjectArchived, updateProject } from "@/server/projects";
import { addMember, contextFor, createEntry, createUser, createWorkspace } from "../support/factories";

const input = (name: string, overrides = {}) => ({
  name,
  clientId: null as string | null,
  color: "#2563eb",
  billable: true,
  hourlyRate: 8500,
  budgetHours: 600 as number | null,
  ...overrides,
});

async function setup(plan: "FREE" | "PRO" = "FREE") {
  const owner = await createUser("Lena");
  const member = await createUser("Sara");
  const workspace = await createWorkspace(owner, { plan });
  await addMember(workspace, member);
  return { workspace, owner, ctx: await contextFor(owner, workspace), memberCtx: await contextFor(member, workspace) };
}

describe("Projekte", () => {
  it("dürfen Mitglieder nicht anlegen", async () => {
    const { memberCtx } = await setup();
    await expect(createProject(memberCtx, input("Website"))).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("zeigen die erfasste Zeit", async () => {
    const { ctx, workspace, owner } = await setup();
    const { id } = await createProject(ctx, input("Website"));
    await createEntry(workspace, { id }, owner, new Date("2026-12-01T08:00:00Z"), 90);
    await createEntry(workspace, { id }, owner, new Date("2026-12-02T08:00:00Z"), 30);
    const [project] = await listProjects(ctx);
    expect(project).toMatchObject({ name: "Website", trackedMinutes: 120, hourlyRateCents: 8500, budgetMinutes: 600 });
  });

  it("begrenzen den Free-Tarif auf 3 aktive Projekte", async () => {
    const { ctx } = await setup();
    for (const name of ["A", "B", "C"]) await createProject(ctx, input(name));
    await expect(createProject(ctx, input("D"))).rejects.toThrow(/höchstens 3 aktive Projekte/);
  });

  it("zählen archivierte Projekte nicht zur Grenze, prüfen sie aber beim Wiederherstellen", async () => {
    const { ctx } = await setup();
    const a = await createProject(ctx, input("A"));
    await createProject(ctx, input("B"));
    await createProject(ctx, input("C"));
    await setProjectArchived(ctx, a.id, true);
    await createProject(ctx, input("D"));
    await expect(setProjectArchived(ctx, a.id, false)).rejects.toBeInstanceOf(DomainError);
  });

  it("haben im Pro-Tarif keine Projektgrenze", async () => {
    const { ctx } = await setup("PRO");
    for (const name of ["A", "B", "C", "D", "E"]) await createProject(ctx, input(name));
    expect(await listProjects(ctx)).toHaveLength(5);
  });

  it("melden doppelte Namen verständlich", async () => {
    const { ctx } = await setup();
    await createProject(ctx, input("Website"));
    await expect(createProject(ctx, input("Website"))).rejects.toThrow("Ein Projekt mit diesem Namen gibt es bereits.");
  });

  it("akzeptieren keine Kunden aus anderen Workspaces", async () => {
    const { ctx } = await setup();
    const other = await setup();
    const foreignClient = await createClient(other.ctx, "Fremdkunde");
    const { id } = await createProject(ctx, input("Website"));
    await expect(updateProject(ctx, id, input("Website", { clientId: foreignClient.id }))).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
