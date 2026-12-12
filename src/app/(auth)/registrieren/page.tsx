import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { getCurrentUser } from "@/server/session";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Registrieren" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ weiter?: string }> }) {
  if (await getCurrentUser()) redirect("/workspaces");
  const { weiter } = await searchParams;
  return (
    <Card className="p-6">
      <h1 className="text-xl font-semibold">Konto anlegen</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-500">Kostenlos, ohne Zahlungsdaten.</p>
      <SignUpForm next={weiter} />
    </Card>
  );
}
