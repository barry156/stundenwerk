"use client";

import { Button } from "@/components/ui";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-semibold">Etwas ist schiefgelaufen</h1>
      <p className="mt-2 text-sm text-zinc-500">Bitte versuche es noch einmal.</p>
      <Button onClick={reset} className="mt-6">
        Erneut versuchen
      </Button>
    </main>
  );
}
