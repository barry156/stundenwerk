import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/** DATABASE_URL, oder POSTGRES_URL, wie sie manche Vercel-Integrationen setzen. */
export const databaseUrl = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

function createClient() {
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  return new PrismaClient({ adapter });
}

// Im Dev-Modus lädt Next.js Module neu: eine einzige Instanz verhindert zu viele Verbindungen.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
