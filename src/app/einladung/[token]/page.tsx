import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { ButtonLink, Card } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/permissions";
import { findInvitation } from "@/server/members";
import { getCurrentUser } from "@/server/session";
import { signOut } from "@/app/(auth)/actions";
import { AcceptButton } from "./accept-button";

export const metadata: Metadata = { title: "Einladung", robots: { index: false } };

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invitation, user] = await Promise.all([findInvitation(token), getCurrentUser()]);
  const here = `/einladung/${token}`;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      <Card className="w-full max-w-sm p-6">
        {!invitation ? (
          <>
            <h1 className="text-xl font-semibold">Einladung ungültig</h1>
            <p className="mt-2 text-sm text-zinc-500">
              Der Link ist abgelaufen, wurde schon benutzt oder zurückgezogen. Bitte frag nach einer neuen Einladung.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">Einladung zu {invitation.workspace.name}</h1>
            <p className="mt-2 text-sm text-zinc-500">
              {invitation.invitedBy.name} lädt <strong className="text-zinc-700">{invitation.email}</strong> als{" "}
              {ROLE_LABEL[invitation.role]} ein.
            </p>
            <div className="mt-6">
              {!user ? (
                <div className="space-y-2">
                  <ButtonLink href={`/registrieren?weiter=${encodeURIComponent(here)}`} className="w-full">
                    Konto anlegen und beitreten
                  </ButtonLink>
                  <ButtonLink
                    href={`/anmelden?weiter=${encodeURIComponent(here)}`}
                    variant="secondary"
                    className="w-full"
                  >
                    Ich habe schon ein Konto
                  </ButtonLink>
                </div>
              ) : user.email.toLowerCase() === invitation.email.toLowerCase() ? (
                <AcceptButton token={token} />
              ) : (
                <div className="space-y-3 text-sm">
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
                    Du bist als {user.email} angemeldet. Die Einladung gilt aber für {invitation.email}.
                  </p>
                  <form action={signOut}>
                    <button className="text-brand-700 font-medium hover:underline">
                      Abmelden und mit anderem Konto fortfahren
                    </button>
                  </form>
                </div>
              )}
            </div>
          </>
        )}
      </Card>
    </main>
  );
}
