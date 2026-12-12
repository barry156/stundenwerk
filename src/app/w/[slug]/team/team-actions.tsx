"use client";

import { useState, useTransition } from "react";
import { leaveWorkspaceAction, revokeInvitationAction } from "@/app/w/[slug]/actions";
import { Button } from "@/components/ui";

export function RevokeButton({ slug, id, email }: { slug: string; id: string; email: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      onClick={() => startTransition(async () => void (await revokeInvitationAction(slug, id)))}
      disabled={pending}
      className="rounded px-2 py-1 text-sm text-zinc-600 hover:bg-zinc-100 disabled:opacity-50"
      aria-label={`Einladung an ${email} zurückziehen`}
    >
      Zurückziehen
    </button>
  );
}

export function LeaveButton({ slug }: { slug: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div>
      <Button
        variant="danger"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Workspace wirklich verlassen?")) return;
          startTransition(async () => {
            const result = await leaveWorkspaceAction(slug);
            setError(result?.error ?? null);
          });
        }}
      >
        Workspace verlassen
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
