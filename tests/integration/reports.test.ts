import { describe, expect, it } from "vitest";
import { buildReport, exportRows } from "@/server/reports";
import { addMember, contextFor, createEntry, createProject, createUser, createWorkspace } from "../support/factories";

const december = { from: "2026-12-01", to: "2026-12-31" };

async function setup() {
  const owner = await createUser("Lena");
  const member = await createUser("Sara");
  const workspace = await createWorkspace(owner, { plan: "PRO" });
  await addMember(workspace, member);
  const website = await createProject(workspace, { name: "Website", hourlyRateCents: 9000, budgetMinutes: 600 });
  const intern = await createProject(workspace, { name: "Intern", hourlyRateCents: 0, billable: false });

  await createEntry(workspace, website, owner, new Date("2026-12-01T08:00:00Z"), 90); // 135 €
  await createEntry(workspace, website, member, new Date("2026-12-01T10:00:00Z"), 61); // 91,50 €
  await createEntry(workspace, website, member, new Date("2026-12-02T10:00:00Z"), 30, false); // nicht abrechenbar
  await createEntry(workspace, intern, owner, new Date("2026-12-02T08:00:00Z"), 45, false);
  // 23:30 UTC am 2.12. ist in Berlin schon der 3.12.
  await createEntry(workspace, website, owner, new Date("2026-12-02T23:30:00Z"), 20); // 30 €
  // außerhalb des Zeitraums
  await createEntry(workspace, website, owner, new Date("2026-11-30T08:00:00Z"), 600);

  return { ownerCtx: await contextFor(owner, workspace), memberCtx: await contextFor(member, workspace), member };
}

describe("Berichte", () => {
  it("summiert Zeiten und Beträge für das Team", async () => {
    const { ownerCtx } = await setup();
    const report = await buildReport(ownerCtx, december);
    expect(report.teamView).toBe(true);
    expect(report.totalMinutes).toBe(90 + 61 + 30 + 45 + 20);
    expect(report.billableMinutes).toBe(90 + 61 + 20);
    expect(report.amountCents).toBe(13500 + 9150 + 3000);
    expect(report.byProject[0]).toMatchObject({ name: "Website", minutes: 201, amountCents: 25650 });
    expect(report.byMember.map((m) => m.name)).toEqual(["Lena", "Sara"]);
  });

  it("ordnet Einträge dem Kalendertag in Berliner Zeit zu", async () => {
    const { ownerCtx } = await setup();
    const { byDay } = await buildReport(ownerCtx, december);
    expect(byDay).toHaveLength(31);
    expect(byDay.find((d) => d.day === "2026-12-02")?.minutes).toBe(30 + 45);
    expect(byDay.find((d) => d.day === "2026-12-03")?.minutes).toBe(20);
  });

  it("zeigt Mitgliedern nur eigene Zeiten und keine Beträge", async () => {
    const { memberCtx } = await setup();
    const report = await buildReport(memberCtx, december, { userId: "egal" });
    expect(report.teamView).toBe(false);
    expect(report.totalMinutes).toBe(91);
    expect(report.amountCents).toBe(0);
    expect(report.byMember).toHaveLength(1);
  });

  it("filtert für Admins nach Person", async () => {
    const { ownerCtx, member } = await setup();
    const report = await buildReport(ownerCtx, december, { userId: member.id });
    expect(report.totalMinutes).toBe(91);
  });

  it("liefert im Export dieselbe Summe wie der Bericht", async () => {
    const { ownerCtx } = await setup();
    const rows = await exportRows(ownerCtx, december);
    const report = await buildReport(ownerCtx, december);
    expect(rows).toHaveLength(5);
    expect(rows.reduce((sum, r) => sum + (r.amountCents ?? 0), 0)).toBe(report.amountCents);
    expect(rows.reduce((sum, r) => sum + r.minutes, 0)).toBe(report.totalMinutes);
  });
});
