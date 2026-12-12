import Link from "next/link";
import { Logo } from "@/components/logo";
import { NavLinks, type NavItem } from "@/components/nav-links";
import { Badge } from "@/components/ui";
import { DEMO_MODE } from "@/lib/demo";
import { can, ROLE_LABEL } from "@/lib/permissions";
import { PLAN_LABEL } from "@/lib/plans";
import { requireWorkspace } from "@/server/tenant";
import { signOut } from "@/app/(auth)/actions";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const base = `/w/${ctx.slug}`;

  const items: NavItem[] = [
    { href: base, label: "Übersicht", exact: true },
    { href: `${base}/zeiten`, label: "Zeiten" },
    { href: `${base}/projekte`, label: "Projekte" },
    { href: `${base}/berichte`, label: "Berichte" },
    { href: `${base}/team`, label: "Team" },
    ...(can(ctx.role, "members:manage") ? [{ href: `${base}/einstellungen`, label: "Einstellungen" }] : []),
  ];

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-zinc-200 bg-white md:fixed md:inset-y-0 md:flex md:w-60 md:flex-col md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-4 py-4 md:block">
          <Link href="/workspaces" aria-label="Zur Workspace-Auswahl">
            <Logo />
          </Link>
          <form action={signOut} className="md:hidden">
            <button className="text-sm text-zinc-500 hover:text-zinc-900">Abmelden</button>
          </form>
          <div className="hidden md:mt-5 md:block">
            <p className="truncate text-sm font-semibold text-zinc-900">{ctx.name}</p>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
              {ROLE_LABEL[ctx.role]} <Badge color={ctx.plan === "PRO" ? "brand" : "gray"}>{PLAN_LABEL[ctx.plan]}</Badge>
            </p>
          </div>
        </div>
        <nav aria-label="Workspace" className="px-3 pb-3 md:flex-1">
          <NavLinks items={items} />
        </nav>
        <div className="hidden border-t border-zinc-100 px-4 py-4 md:block">
          <p className="truncate text-sm font-medium text-zinc-900">{ctx.user.name}</p>
          <p className="truncate text-xs text-zinc-500">{ctx.user.email}</p>
          <div className="mt-3 flex gap-3 text-sm">
            <Link href="/workspaces" className="text-zinc-500 hover:text-zinc-900">
              Workspaces
            </Link>
            <form action={signOut}>
              <button className="text-zinc-500 hover:text-zinc-900">Abmelden</button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex-1 md:pl-60">
        {DEMO_MODE && (
          <div className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
            Demo-Modus: Daten werden alle 24 Stunden zurückgesetzt. Bitte keine echten Daten eingeben.
          </div>
        )}
        <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}
