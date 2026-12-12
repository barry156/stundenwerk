"use client";

import Link from "next/link";
import { errorProps, FormMessage, SubmitButton, useActionForm } from "@/components/forms";
import { Field, Input } from "@/components/ui";
import { signUp } from "../actions";

export function SignUpForm({ next }: { next?: string }) {
  const { state, pending, formProps } = useActionForm(signUp);
  return (
    <form {...formProps} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormMessage state={state} />
      <Field label="Name" htmlFor="name" error={state.fieldErrors?.name}>
        <Input id="name" name="name" autoComplete="name" required {...errorProps(state, "name")} />
      </Field>
      <Field label="E-Mail" htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required {...errorProps(state, "email")} />
      </Field>
      <Field label="Passwort" htmlFor="password" error={state.fieldErrors?.password} hint="Mindestens 10 Zeichen.">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          {...errorProps(state, "password")}
        />
      </Field>
      <SubmitButton pending={pending} className="w-full" pendingText="Konto wird angelegt …">
        Konto anlegen
      </SubmitButton>
      <p className="text-center text-sm text-zinc-500">
        Schon registriert?{" "}
        <Link
          href={next ? `/anmelden?weiter=${encodeURIComponent(next)}` : "/anmelden"}
          className="text-brand-700 font-medium hover:underline"
        >
          Anmelden
        </Link>
      </p>
    </form>
  );
}
