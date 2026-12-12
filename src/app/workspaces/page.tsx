import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Badge, Card, CardHeader } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/permissions";
import { PLAN_LABEL } from "@/lib/plans";
import { requireUser } from "@/server/session";
import { listWorkspaces } from "@/server/workspaces";
import { signOut } from "../(auth)/actions";
import { CreateWorkspaceForm } from "./create-workspace-form";

export const metadata: Metadata = { title: "Workspaces" };

export default async function WorkspacesPage() {
  const user = await requireUser();
  const workspaces = await listWorkspaces(user.id);

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <form action={signOut}>
          <button className="text-sm text-zinc-500 hover:text-zinc-900">Abmelden</button>
        </form>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">Hallo {user.name.split(" ")[0]}!</h1>
      <p className="mt-1 text-sm text-zinc-500">Wähle einen Workspace oder lege einen neuen an.</p>

      {workspaces.length > 0 && (
        <Card className="mt-6">
          <ul className="divide-y divide-zinc-100">
            {workspaces.map((w) => (
              <li key={w.slug}>
                <Link href={`/w/${w.slug}`} className="flex items-center justify-between px-5 py-4 hover:bg-zinc-50">
                  <div>
                    <p className="font-medium">{w.name}</p>
                    <p className="text-sm text-zinc-500">
                      {ROLE_LABEL[w.role]} · {w.memberCount} {w.memberCount === 1 ? "Mitglied" : "Mitglieder"}
                    </p>
                  </div>
                  <Badge color={w.plan === "PRO" ? "brand" : "gray"}>{PLAN_LABEL[w.plan]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Neuer Workspace" description="Du wirst Inhaber:in und kannst danach dein Team einladen." />
        <div className="p-5">
          <CreateWorkspaceForm />
        </div>
      </Card>
    </main>
  );
}
