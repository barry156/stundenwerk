"use client";

import { useTransition } from "react";
import { createClientAction, deleteClientAction } from "@/app/w/[slug]/actions";
import { errorProps, FormMessage, SubmitButton, useActionForm } from "@/components/forms";
import { Input } from "@/components/ui";

export function ClientList({
  slug,
  clients,
  canManage,
}: {
  slug: string;
  clients: { id: string; name: string; _count: { projects: number } }[];
  canManage: boolean;
}) {
  const { state, pending, formProps } = useActionForm(createClientAction.bind(null, slug), { resetOnSuccess: true });
  const [deleting, startTransition] = useTransition();

  function remove(id: string, name: string) {
    if (!window.confirm(`Kunde „${name}“ löschen? Die Projekte bleiben erhalten, nur ohne Kunde.`)) return;
    startTransition(async () => {
      await deleteClientAction(slug, id);
    });
  }

  return (
    <div>
      {clients.length === 0 ? (
        <p className="px-5 py-4 text-sm text-zinc-500">Noch keine Kunden.</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {clients.map((c) => (
            <li key={c.id} className="flex items-center justify-between px-5 py-3 text-sm">
              <span>
                <span className="font-medium text-zinc-900">{c.name}</span>
                <span className="text-zinc-500">
                  {" "}
                  · {c._count.projects} {c._count.projects === 1 ? "Projekt" : "Projekte"}
                </span>
              </span>
              {canManage && (
                <button
                  onClick={() => remove(c.id, c.name)}
                  disabled={deleting}
                  className="rounded px-2 py-1 text-red-600 hover:bg-red-50"
                  aria-label={`Kunde ${c.name} löschen`}
                >
                  Löschen
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canManage && (
        <form {...formProps} className="space-y-2 border-t border-zinc-100 px-5 py-4">
          <FormMessage state={state} />
          <label htmlFor="client-name" className="block text-sm font-medium text-zinc-700">
            Neuer Kunde
          </label>
          <div className="flex gap-2">
            <Input id="client-name" name="name" required maxLength={80} {...errorProps(state, "name", "client-name")} />
            <SubmitButton pending={pending} variant="secondary">
              Hinzufügen
            </SubmitButton>
          </div>
          {state.fieldErrors?.name && (
            <p id="client-name-error" className="text-sm text-red-600">
              {state.fieldErrors.name}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
