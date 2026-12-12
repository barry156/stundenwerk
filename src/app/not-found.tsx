import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <p className="text-brand-600 text-sm font-semibold">404</p>
      <h1 className="mt-2 text-2xl font-semibold">Seite nicht gefunden</h1>
      <p className="mt-2 text-sm text-zinc-500">Die Seite existiert nicht oder du hast keinen Zugriff darauf.</p>
      <ButtonLink href="/workspaces" className="mt-6">
        Zu meinen Workspaces
      </ButtonLink>
    </main>
  );
}
