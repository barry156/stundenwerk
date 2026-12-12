# Stundenwerk

Zeiterfassung als SaaS für Agenturen und kleine Teams: Timer, Projekte mit Stundensatz und Budget, Berichte mit abrechenbaren Beträgen, CSV-Export und Teams mit Rollen. Jeder Workspace ist ein eigener Mandant, dessen Daten streng von den anderen getrennt sind.

**Live-Demo:** [stundenwerk-ecru.vercel.app](https://stundenwerk-ecru.vercel.app) – Anmeldung mit einem Klick über die Demo-Konten.

![Übersicht mit laufendem Timer und Wochenstunden](docs/uebersicht.jpg)

## Funktionen

- **Timer und Nachtragen**: Zeit per Klick starten und stoppen oder nachträglich eintragen. Gespeichert wird in UTC, angezeigt und eingegeben in Berliner Zeit (auch über die Zeitumstellung hinweg).
- **Projekte und Kunden**: Stundensatz, Stundenbudget mit Fortschrittsbalken, Archivieren.
- **Berichte**: Stunden und Beträge nach Projekt, Person und Tag; Zeiträume wie „letzter Monat“ oder frei wählbar; CSV-Export für Excel.
- **Teams**: Einladungslinks mit Ablaufdatum, Rollen Inhaber:in, Admin und Mitglied.
- **Tarife**: Free (3 aktive Projekte, 3 Mitglieder) und Pro. Es gibt keinen Zahlungsanbieter, der Wechsel ist eine Demo, die Grenzen werden aber serverseitig geprüft.
- **Demo-Modus**: drei Demo-Konten mit Beispieldaten; die Demo setzt sich bei der ersten Demo-Anmeldung nach 24 Stunden selbst zurück.

![Bericht mit Stunden pro Tag und abrechenbarem Betrag](docs/berichte.jpg)

## Technik

| Bereich           | Eingesetzt                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| Frontend          | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript, Tailwind CSS 4, Recharts |
| Backend           | Server Actions und Route Handlers, Zod zur Validierung                                                     |
| Datenbank         | PostgreSQL mit Prisma 7 (Driver Adapter `@prisma/adapter-pg`)                                              |
| Authentifizierung | Better Auth (E-Mail und Passwort, Sitzungen in der Datenbank, Rate Limiting)                               |
| Tests             | Vitest: Unit-Tests und Integrationstests gegen echtes PostgreSQL                                           |
| CI                | GitHub Actions: Prettier, ESLint, TypeScript, Tests, Migrationsprüfung, Build                              |

## Architektur und Entscheidungen

```
src/
  app/            Seiten, Layouts, Server Actions (app/w/[slug]/actions.ts), Route Handlers
  components/     UI-Bausteine und Client Components (Timer, Formulare, Diagramm)
  server/         Datenzugriffsschicht: jede Funktion bekommt einen WorkspaceContext
  lib/            reine Funktionen: Zeit, Geld, CSV, Rechte, Tarife, Validierung
  demo/           Demo-Daten und Zurücksetzen
prisma/           Schema, Migrationen, Seed
tests/            unit/ und integration/
```

- **Mandantentrennung in einer Schicht**: Seiten und Server Actions holen sich mit `requireWorkspace(slug)` einen Kontext (Person, Workspace, Rolle). Alle Funktionen in `src/server` filtern mit dessen `workspaceId`. Fremde IDs werden wie nicht vorhandene behandelt (404 statt 403), damit nicht erkennbar ist, was in anderen Workspaces existiert.
- **Server Actions sind öffentliche Endpunkte**: jede Action prüft Anmeldung, Mitgliedschaft und Rolle selbst. Ein ausgeblendeter Button ersetzt keine Prüfung.
- **Regeln in der Datenbank**: ein partieller Unique-Index erlaubt pro Person nur einen laufenden Timer (auch bei gleichzeitigen Klicks), Check-Constraints verhindern ein Ende vor dem Start und negative Sätze.
- **Berichte in SQL**: Summen pro Projekt, Person und Kalendertag rechnet PostgreSQL (`AT TIME ZONE 'Europe/Berlin'`). Beträge werden pro Eintrag gerundet und dann summiert, damit Bericht und CSV-Export auf den Cent übereinstimmen.
- **Geld und Zeit als ganze Zahlen**: Stundensätze in Cent, Budgets in Minuten.
- **Einladungen**: in der Datenbank steht nur der SHA-256-Hash des Tokens. Annehmen kann nur das Konto mit der eingeladenen E-Mail-Adresse.
- **CSV-Export**: Semikolon und UTF-8 mit BOM für deutsches Excel; Zellen, die mit `=`, `+`, `-` oder `@` beginnen, werden entschärft (CSV-Injection).

## Lokal starten

Voraussetzung: Node.js 22 oder neuer. Docker ist nicht nötig, eine lokale PostgreSQL-Instanz startet über das Paket `embedded-postgres`.

```bash
npm install
cp .env.example .env              # BETTER_AUTH_SECRET setzen, für die Demo DEMO_MODE="true"
npm run db:local                  # PostgreSQL auf Port 54329 (eigenes Terminal)
npx prisma migrate deploy
npm run db:seed                   # Demo-Workspace „Pixelwerk Studio“
npm run dev                       # http://localhost:3000
```

### Demo-Konten

Mit `DEMO_MODE="true"` erscheinen auf der Anmeldeseite Buttons für drei Konten im Workspace „Pixelwerk Studio“:

| Person        | Rolle     | sieht                                                |
| ------------- | --------- | ---------------------------------------------------- |
| Lena Hoffmann | Inhaberin | alles, inkl. Tarif                                   |
| Tim Wagner    | Admin     | alle Zeiten und Beträge, verwaltet Projekte und Team |
| Sara Yilmaz   | Mitglied  | nur eigene Zeiten, keine Beträge                     |

Im Demo-Workspace sind Rollen, Mitglieder, Tarif und Löschen gesperrt, damit die Demo für alle funktioniert. Wer das ausprobieren möchte, registriert sich und legt einen eigenen Workspace an.

## Tests

```bash
npm run test:unit          # reine Funktionen
npm run test:integration   # Datenzugriffsschicht gegen PostgreSQL
npm run check              # Lint, TypeScript und alle Tests
```

Die Integrationstests legen pro Lauf eine eigene Datenbank an, spielen die Migrationen ein und löschen sie am Ende wieder. Geprüft werden unter anderem die Mandantentrennung, die Rollen, die Tarifgrenzen, der Timer (auch die Datenbankregel), Einladungen und die Berichtssummen inklusive Zeitzonen.

## Deployment

Die Demo läuft auf Vercel mit Prisma Postgres (beides im kostenlosen Tarif). Build-Befehl: `npm run vercel-build` (generiert den Prisma Client und spielt die Migrationen ein).

| Variable             | Zweck                                                                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | PostgreSQL-Verbindung (die Vercel-Integration setzt sie automatisch)                                                               |
| `DEMO_MODE`          | `true` für die öffentliche Demo                                                                                                    |
| `BETTER_AUTH_SECRET` | Schlüssel für Sitzungen. Im Demo-Modus optional: fehlt er, wird er aus `DATABASE_URL` abgeleitet. Für echten Betrieb immer setzen. |
| `BETTER_AUTH_URL`    | optional; auf Vercel wird die Produktionsdomain automatisch verwendet                                                              |
| `CRON_SECRET`        | optional; schützt `/api/cron/demo-reset` für ein Zurücksetzen per Cron                                                             |

Ohne Cron-Job hält sich die Demo selbst aktuell: Bei einer Demo-Anmeldung prüft `ensureFreshDemo`, ob die Daten älter als 24 Stunden sind, und setzt sie dann zurück. Ein PostgreSQL-Advisory-Lock verhindert, dass gleichzeitige Anmeldungen doppelt zurücksetzen.
