import { execSync } from "node:child_process";
import { Client } from "pg";
import type { TestProject } from "vitest/node";

/**
 * Legt für jeden Testlauf eine eigene, leere Datenbank an, spielt die Migrationen ein
 * und löscht genau diese Datenbank am Ende wieder. Server: TEST_DATABASE_URL
 * (Standard: lokale Instanz aus `npm run db:local`).
 */
const serverUrl = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:54329/postgres";

export default async function setup(project: TestProject) {
  const name = `stundenwerk_test_${Date.now()}`;
  const admin = new Client({ connectionString: serverUrl });
  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  await admin.end();

  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  const databaseUrl = url.toString();

  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe",
  });
  project.provide("databaseUrl", databaseUrl);

  return async () => {
    const cleanup = new Client({ connectionString: serverUrl });
    await cleanup.connect();
    await cleanup.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await cleanup.end();
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}
