import Link from "next/link";
import { Logo } from "@/components/logo";
import { ButtonLink, Card } from "@/components/ui";
import { DEMO_MODE } from "@/lib/demo";
import { getCurrentUser } from "@/server/session";

const FEATURES = [
  {
    title: "Timer und Nachtragen",
    text: "Zeit per Klick starten und stoppen oder nachträglich eintragen – in Berliner Zeit, auch über die Zeitumstellung hinweg.",
  },
  {
    title: "Projekte mit Budget",
    text: "Kunden, Stundensätze und Stundenbudgets. Ein Balken zeigt, wann ein Projekt sein Budget überschreitet.",
  },
  {
    title: "Berichte und CSV",
    text: "Stunden und abrechenbare Beträge nach Projekt, Person und Tag. Export für Excel inklusive.",
  },
  {
    title: "Teams mit Rollen",
    text: "Einladungslinks, Rollen Inhaber:in, Admin und Mitglied. Jeder Workspace ist streng von den anderen getrennt.",
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          {user ? (
            <ButtonLink href="/workspaces">Zur App</ButtonLink>
          ) : (
            <>
              <Link href="/anmelden" className="px-3 py-2 text-sm font-medium text-zinc-700 hover:text-zinc-900">
                Anmelden
              </Link>
              <ButtonLink href="/registrieren">Kostenlos starten</ButtonLink>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-5xl px-4 pt-16 pb-12 text-center">
          <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl">
            Zeiterfassung für Agenturen und kleine Teams
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-zinc-600">
            Erfasse Arbeitszeit auf Projekte, behalte Budgets im Blick und sieh am Monatsende sofort, was abgerechnet
            werden kann.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {DEMO_MODE && <ButtonLink href="/anmelden">Demo ansehen</ButtonLink>}
            <ButtonLink href="/registrieren" variant={DEMO_MODE ? "secondary" : "primary"}>
              Eigenen Workspace anlegen
            </ButtonLink>
          </div>
          {DEMO_MODE && (
            <p className="mt-3 text-sm text-zinc-500">Demo-Konten mit Beispieldaten, ohne Registrierung.</p>
          )}
        </section>

        <section aria-labelledby="features" className="mx-auto max-w-5xl px-4 pb-20">
          <h2 id="features" className="sr-only">
            Funktionen
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <Card key={f.title} className="p-6">
                <h3 className="font-semibold text-zinc-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{f.text}</p>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-100 py-6 text-center text-sm text-zinc-500">
        Portfolio-Projekt mit Next.js, Prisma und PostgreSQL ·{" "}
        <a href="https://github.com/barry156/stundenwerk" className="font-medium text-zinc-700 hover:underline">
          Quellcode auf GitHub
        </a>
      </footer>
    </div>
  );
}
