"use client";

import { errorProps, FormMessage, SubmitButton, useActionForm } from "@/components/forms";
import { Field, Input } from "@/components/ui";
import { createWorkspaceAction } from "./actions";

export function CreateWorkspaceForm() {
  const { state, pending, formProps } = useActionForm(createWorkspaceAction);
  return (
    <form {...formProps} className="space-y-4">
      <FormMessage state={state} />
      <Field
        label="Name des Workspaces"
        htmlFor="name"
        error={state.fieldErrors?.name}
        hint="Zum Beispiel der Name deiner Agentur oder deines Teams."
      >
        <Input
          id="name"
          name="name"
          required
          maxLength={60}
          placeholder="Meine Agentur"
          {...errorProps(state, "name")}
        />
      </Field>
      <SubmitButton pending={pending} pendingText="Wird angelegt …">
        Workspace anlegen
      </SubmitButton>
    </form>
  );
}
