import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { DEMO_ACCOUNTS, DEMO_MODE } from "@/lib/demo";
import { getCurrentUser } from "@/server/session";
import { signInDemo } from "../actions";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Anmelden" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ weiter?: string }> }) {
  if (await getCurrentUser()) redirect("/workspaces");
  const { weiter } = await searchParams;

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h1 className="mb-6 text-xl font-semibold">Anmelden</h1>
        <SignInForm next={weiter} />
      </Card>

      {DEMO_MODE && (
        <Card className="p-6">
          <h2 className="font-semibold">Demo ausprobieren</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Ein Klick meldet dich im Beispiel-Workspace „Pixelwerk Studio“ an. Die Daten werden alle 24 Stunden
            zurückgesetzt.
          </p>
          <div className="mt-4 space-y-2">
            {DEMO_ACCOUNTS.map((account) => (
              <form key={account.email} action={signInDemo}>
                <input type="hidden" name="email" value={account.email} />
                <button
                  type="submit"
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ring-1 ring-zinc-200 hover:bg-zinc-50"
                >
                  <span className="font-medium">{account.name}</span>
                  <span className="text-zinc-500">{account.role}</span>
                </button>
              </form>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
