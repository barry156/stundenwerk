import { describe, expect, it } from "vitest";
import { ensureFreshDemo } from "@/demo/seed-demo";
import { db } from "@/lib/db";
import { DEMO_WORKSPACE_SLUG } from "@/lib/demo";

const now = new Date("2026-12-14T10:00:00Z");
const hours = (h: number) => new Date(now.getTime() + h * 60 * 60 * 1000);

describe("Demo zurücksetzen", () => {
  it("legt die Demo beim ersten Aufruf an", async () => {
    expect(await ensureFreshDemo(db, now)).toBe("reset");
    const workspace = await db.workspace.findUniqueOrThrow({
      where: { slug: DEMO_WORKSPACE_SLUG },
      include: { _count: { select: { memberships: true, timeEntries: true } } },
    });
    expect(workspace._count.memberships).toBe(3);
    expect(workspace._count.timeEntries).toBeGreaterThan(100);
    // Keine Einträge in der Zukunft
    expect(await db.timeEntry.count({ where: { startedAt: { gt: now } } })).toBe(0);
  });

  it("lässt frische Daten in Ruhe und setzt nach 24 Stunden zurück", async () => {
    await ensureFreshDemo(db, now);
    await db.client.create({
      data: { name: "Von Besuchern angelegt", workspace: { connect: { slug: DEMO_WORKSPACE_SLUG } } },
    });

    expect(await ensureFreshDemo(db, hours(23))).toBe("fresh");
    expect(await db.client.count({ where: { name: "Von Besuchern angelegt" } })).toBe(1);

    expect(await ensureFreshDemo(db, hours(25))).toBe("reset");
    expect(await db.client.count({ where: { name: "Von Besuchern angelegt" } })).toBe(0);
  });

  it("setzt bei gleichzeitigen Aufrufen nur einmal zurück", async () => {
    const results = await Promise.all([ensureFreshDemo(db, now), ensureFreshDemo(db, now), ensureFreshDemo(db, now)]);
    expect(results.filter((r) => r === "reset")).toHaveLength(1);
    expect(await db.workspace.count({ where: { slug: DEMO_WORKSPACE_SLUG } })).toBe(1);
  });
});
