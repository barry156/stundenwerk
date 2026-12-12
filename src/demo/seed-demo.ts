import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, DEMO_WORKSPACE_SLUG } from "@/lib/demo";
import { addDays, berlinToUtc, startOfWeek, toDateString } from "@/lib/time";

/** Kleiner Zufallsgenerator mit festem Startwert: jede Demo sieht gleich aus. */
function seededRandom(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

const TASKS: Record<string, string[]> = {
  "Relaunch Website": [
    "Startseite gestalten",
    "Abstimmung mit Kunde",
    "Bildauswahl",
    "Kontaktformular",
    "Responsive-Tests",
  ],
  "Online-Shop": ["Produktimport", "Checkout anpassen", "Zahlungsarten testen", "Kategorieseiten", "Fehlerbehebung"],
  "SEO-Betreuung": ["Keyword-Recherche", "Monatsbericht", "Meta-Texte überarbeiten", "Ladezeit optimieren"],
  "Interne Organisation": ["Teammeeting", "Angebot schreiben", "Weiterbildung", "Buchhaltung vorbereiten"],
};

/**
 * Legt den Demo-Workspace "Pixelwerk Studio" an: drei Personen mit verschiedenen Rollen,
 * Kunden, Projekte und rund sechs Wochen erfasste Zeiten bis gestern.
 */
export async function seedDemo(db: Prisma.TransactionClient, now = new Date()) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const users = [];
  for (const account of DEMO_ACCOUNTS) {
    const id = randomUUID();
    users.push(
      await db.user.create({
        data: {
          id,
          name: account.name,
          email: account.email,
          emailVerified: true,
          accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password: passwordHash } },
        },
      }),
    );
  }
  const [lena, tim, sara] = users;

  const workspace = await db.workspace.create({
    data: {
      name: "Pixelwerk Studio",
      slug: DEMO_WORKSPACE_SLUG,
      plan: "PRO",
      createdAt: now, // Grundlage für ensureFreshDemo
      memberships: {
        create: [
          { userId: lena.id, role: "OWNER" },
          { userId: tim.id, role: "ADMIN" },
          { userId: sara.id, role: "MEMBER" },
        ],
      },
    },
  });

  const client = (name: string) => db.client.create({ data: { workspaceId: workspace.id, name } });
  const [krause, lindner, weber] = await Promise.all([
    client("Bäckerei Krause"),
    client("Modehaus Lindner"),
    client("Kanzlei Weber"),
  ]);

  const project = (data: {
    name: string;
    clientId?: string;
    color: string;
    hourlyRateCents: number;
    budgetMinutes?: number;
    billable?: boolean;
  }) => db.project.create({ data: { workspaceId: workspace.id, ...data } });

  const projects = await Promise.all([
    project({
      name: "Relaunch Website",
      clientId: krause.id,
      color: "#2563eb",
      hourlyRateCents: 9500,
      budgetMinutes: 200 * 60,
    }),
    project({
      name: "Online-Shop",
      clientId: lindner.id,
      color: "#db2777",
      hourlyRateCents: 9000,
      budgetMinutes: 240 * 60,
    }),
    project({ name: "SEO-Betreuung", clientId: weber.id, color: "#16a34a", hourlyRateCents: 8000 }),
    project({ name: "Interne Organisation", color: "#71717a", hourlyRateCents: 0, billable: false }),
  ]);
  await project({ name: "Altes Kampagnenprojekt", color: "#f59e0b", hourlyRateCents: 7500 }).then((p) =>
    db.project.update({ where: { id: p.id }, data: { archivedAt: now } }),
  );

  // Schwerpunkte pro Person (Gewichte für Relaunch, Shop, SEO, Intern)
  const focus = [
    [2, 1, 2, 3],
    [1, 4, 1, 1],
    [4, 2, 1, 1],
  ];

  const random = seededRandom(42);
  const today = toDateString(now);
  const firstDay = addDays(startOfWeek(today), -35);
  const entries: Prisma.TimeEntryCreateManyInput[] = [];

  for (let day = firstDay; day < today; day = addDays(day, 1)) {
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;

    users.forEach((user, index) => {
      if (random() < 0.08) return; // Urlaub oder krank
      let minuteOfDay = 8 * 60 + Math.floor(random() * 6) * 10 + index * 15;
      const blocks = 2 + Math.floor(random() * 3);
      for (let b = 0; b < blocks; b++) {
        const weights = focus[index];
        let pick = random() * weights.reduce((a, c) => a + c, 0);
        const projectIndex = weights.findIndex((w) => (pick -= w) < 0);
        const p = projects[projectIndex];
        const length = 45 + Math.floor(random() * 10) * 15;
        const tasks = TASKS[p.name];
        const start = berlinToUtc(
          day,
          `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`,
        );
        entries.push({
          workspaceId: workspace.id,
          projectId: p.id,
          userId: user.id,
          description: tasks[Math.floor(random() * tasks.length)],
          startedAt: start,
          endedAt: new Date(start.getTime() + length * 60_000),
          billable: p.billable,
        });
        minuteOfDay += length + (b === 1 ? 45 : 10); // Mittagspause nach dem zweiten Block
        if (minuteOfDay > 18 * 60) break;
      }
    });
  }
  await db.timeEntry.createMany({ data: entries });

  return { workspaceSlug: workspace.slug, entries: entries.length };
}

/** Löscht alle Daten (nur im Demo-Modus aufrufen) und legt die Demo neu an. */
export async function resetDemo(db: Prisma.TransactionClient, now = new Date()) {
  await db.$executeRawUnsafe(
    `TRUNCATE "time_entry", "project", "client", "invitation", "membership", "workspace",
      "session", "account", "verification", "rate_limit", "user" CASCADE`,
  );
  return seedDemo(db, now);
}

const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Hält die Demo frisch, ohne Cron-Job: Fehlt der Demo-Workspace oder ist er älter als
 * 24 Stunden, wird alles zurückgesetzt. Ein Advisory Lock sorgt dafür, dass bei
 * gleichzeitigen Anmeldungen nur eine Anfrage zurücksetzt; die anderen warten und
 * sehen danach die frischen Daten.
 */
export async function ensureFreshDemo(db: PrismaClient, now = new Date()): Promise<"fresh" | "reset"> {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(4711)`;
      const workspace = await tx.workspace.findUnique({
        where: { slug: DEMO_WORKSPACE_SLUG },
        select: { createdAt: true },
      });
      if (workspace && now.getTime() - workspace.createdAt.getTime() < MAX_AGE_MS) return "fresh";
      await resetDemo(tx, now);
      return "reset";
    },
    { timeout: 60_000, maxWait: 60_000 },
  );
}
