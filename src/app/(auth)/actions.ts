"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAPIError } from "better-auth/api";
import { z } from "zod";
import type { ActionState } from "@/components/forms";
import { ensureFreshDemo } from "@/demo/seed-demo";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEMO_ACCOUNTS, DEMO_MODE, DEMO_PASSWORD, DEMO_WORKSPACE_SLUG } from "@/lib/demo";
import { fieldErrors } from "@/lib/validation";

/** Nur relative Pfade innerhalb der App zulassen (kein Open Redirect über ?weiter=https://…). */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/workspaces";
}

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Bitte eine gültige E-Mail-Adresse eingeben.")),
  password: z.string().min(1, "Bitte gib dein Passwort ein."),
});

export async function signIn(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    await auth.api.signInEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
    if (isAPIError(error)) {
      return {
        error:
          error.status === "TOO_MANY_REQUESTS"
            ? "Zu viele Versuche. Bitte warte eine Minute."
            : "E-Mail-Adresse oder Passwort ist falsch.",
      };
    }
    throw error;
  }
  redirect(safeNext(formData.get("next")));
}

export async function signInDemo(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  if (!DEMO_MODE || !DEMO_ACCOUNTS.some((a) => a.email === email)) redirect("/anmelden");
  // Legt die Demo beim ersten Aufruf an und setzt sie zurück, wenn sie älter als 24 Stunden ist.
  await ensureFreshDemo(db);
  await auth.api.signInEmail({ body: { email, password: DEMO_PASSWORD }, headers: await headers() });
  redirect(`/w/${DEMO_WORKSPACE_SLUG}`);
}

const signUpSchema = z.object({
  name: z.string().trim().min(2, "Bitte gib deinen Namen ein.").max(60, "Höchstens 60 Zeichen."),
  email: z.string().trim().toLowerCase().pipe(z.email("Bitte eine gültige E-Mail-Adresse eingeben.")),
  password: z.string().min(10, "Mindestens 10 Zeichen.").max(128, "Höchstens 128 Zeichen."),
});

export async function signUp(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    await auth.api.signUpEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
    if (isAPIError(error)) {
      if (error.status === "TOO_MANY_REQUESTS") return { error: "Zu viele Versuche. Bitte warte einige Minuten." };
      // Bewusst allgemein formuliert, damit nicht abgefragt werden kann, welche Adressen registriert sind.
      return {
        error: "Registrierung nicht möglich. Ist die Adresse vielleicht schon registriert? Dann melde dich an.",
      };
    }
    throw error;
  }
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/anmelden");
}
