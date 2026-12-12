// Startet eine lokale PostgreSQL-Instanz ohne Docker (nur für die Entwicklung).
// Daten liegen in .data/postgres, Port 54329. Beenden mit Strg+C.
import fs from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

const databaseDir = new URL("../.data/postgres", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const pg = new EmbeddedPostgres({
  databaseDir,
  user: "postgres",
  password: "postgres",
  port: 54329,
  persistent: true,
  autoRehydrateSymlinks: true,
});

if (!fs.existsSync(`${databaseDir}/PG_VERSION`)) {
  await pg.initialise();
}
await pg.start();
for (const name of ["stundenwerk_dev"]) {
  try {
    await pg.createDatabase(name);
  } catch {
    // existiert bereits
  }
}
console.log("PostgreSQL läuft auf postgresql://postgres:postgres@localhost:54329");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
