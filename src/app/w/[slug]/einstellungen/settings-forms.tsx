"use client";

import { useState, useTransition } from "react";
import { changePlanAction, deleteWorkspaceAction, renameWorkspaceAction } from "@/app/w/[slug]/actions";
import { errorProps, FormMessage, SubmitButton, useActionForm } from "@/components/forms";
import { Button, Field, Input } from "@/components/ui";
import type { Plan } from "@/generated/prisma/enums";

export function RenameForm({ slug, name }: { slug: string; name: string }) {
  const { state, pending, formProps } = useActionForm(renameWorkspaceAction.bind(null, slug));
  return (
    <form {...formProps} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Name" htmlFor="workspace-name" error={state.fieldErrors?.name}>
        <Input
          id="workspace-name"
          name="name"
          defaultValue={name}
          required
          maxLength={60}
          {...errorProps(state, "name", "workspace-name")}
        />
      </Field>
      <SubmitButton pending={pending}>Speichern</SubmitButton>
    </form>
  );
}

export function PlanButton({
  slug,
  plan,
  label,
  variant,
}: {
  slug: string;
  plan: Plan;
  label: string;
  variant: "primary" | "secondary";
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div>
      <Button
        variant={variant}
        disabled={pending}
        className="w-full"
        onClick={() =>
          startTransition(async () => {
            const result = await changePlanAction(slug, plan);
            setError(result.error ?? null);
          })
        }
      >
        {pending ? "Wird geändert …" : label}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function DeleteForm({ slug }: { slug: string }) {
  const { state, pending, formProps } = useActionForm(deleteWorkspaceAction.bind(null, slug));
  return (
    <form {...formProps} className="space-y-4">
      <FormMessage state={state} />
      <Field label={`Zur Bestätigung „${slug}“ eingeben`} htmlFor="confirmation">
        <Input id="confirmation" name="confirmation" autoComplete="off" required />
      </Field>
      <SubmitButton pending={pending} variant="danger" pendingText="Wird gelöscht …">
        Workspace endgültig löschen
      </SubmitButton>
    </form>
  );
}
