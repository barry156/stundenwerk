import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedDemo } from "../src/demo/seed-demo";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const existing = await db.workspace.findUnique({ where: { slug: "pixelwerk-studio" } });
if (existing) {
  console.log("Demo-Daten sind bereits vorhanden.");
} else {
  const result = await seedDemo(db);
  console.log(`Demo angelegt: Workspace ${result.workspaceSlug}, ${result.entries} Zeiteinträge.`);
}
await db.$disconnect();
