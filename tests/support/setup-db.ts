import { afterAll, beforeEach, inject } from "vitest";

// Muss vor dem ersten Import von "@/lib/db" gesetzt sein.
process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
process.env.DATABASE_URL = inject("databaseUrl");

const { db } = await import("@/lib/db");

beforeEach(async () => {
  // Jeder Test beginnt mit leeren Tabellen (nur in der temporären Testdatenbank).
  await db.$executeRawUnsafe(
    `TRUNCATE "time_entry", "project", "client", "invitation", "membership", "workspace",
      "session", "account", "verification", "rate_limit", "user" CASCADE`,
  );
});

afterAll(async () => {
  await db.$disconnect();
});
