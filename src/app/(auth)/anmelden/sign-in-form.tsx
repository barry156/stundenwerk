"use client";

import Link from "next/link";
import { errorProps, FormMessage, SubmitButton, useActionForm } from "@/components/forms";
import { Field, Input } from "@/components/ui";
import { signIn } from "../actions";

export function SignInForm({ next }: { next?: string }) {
  const { state, pending, formProps } = useActionForm(signIn);
  return (
    <form {...formProps} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormMessage state={state} />
      <Field label="E-Mail" htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required {...errorProps(state, "email")} />
      </Field>
      <Field label="Passwort" htmlFor="password" error={state.fieldErrors?.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          {...errorProps(state, "password")}
        />
      </Field>
      <SubmitButton pending={pending} className="w-full" pendingText="Anmeldung läuft …">
        Anmelden
      </SubmitButton>
      <p className="text-center text-sm text-zinc-500">
        Noch kein Konto?{" "}
        <Link
          href={next ? `/registrieren?weiter=${encodeURIComponent(next)}` : "/registrieren"}
          className="text-brand-700 font-medium hover:underline"
        >
          Registrieren
        </Link>
      </p>
    </form>
  );
}
