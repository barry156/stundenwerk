import type { Metadata } from "next";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui";
import { isDemoWorkspace } from "@/lib/demo";
import { can, canChangeRole, canRemoveMember, ROLE_LABEL } from "@/lib/permissions";
import { PLAN_LIMITS } from "@/lib/plans";
import { formatDate } from "@/lib/time";
import { listMembers, listPendingInvitations } from "@/server/members";
import { requireWorkspace } from "@/server/tenant";
import { InviteForm } from "./invite-form";
import { MemberRow } from "./member-row";
import { LeaveButton, RevokeButton } from "./team-actions";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const canManage = can(ctx.role, "members:manage");
  const [members, invitations] = await Promise.all([
    listMembers(ctx),
    canManage ? listPendingInvitations(ctx) : Promise.resolve([]),
  ]);
  const limit = PLAN_LIMITS[ctx.plan].members;
  const locked = isDemoWorkspace(ctx.slug);

  return (
    <>
      <PageHeader
        title="Team"
        description={`${members.length} von ${limit} möglichen Mitgliedern im aktuellen Tarif.`}
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader
              title="Mitglieder"
              description={
                locked
                  ? "In der Demo sind Rollen und Mitglieder gesperrt, damit alle Demo-Konten funktionieren."
                  : undefined
              }
            />
            <ul className="divide-y divide-zinc-100">
              {members.map((m) => {
                const isSelf = m.user.id === ctx.userId;
                return (
                  <MemberRow
                    key={m.id}
                    slug={ctx.slug}
                    member={m}
                    isSelf={isSelf}
                    canChange={
                      !locked &&
                      !isSelf &&
                      canManage &&
                      canChangeRole(ctx.role, m.role, m.role === "ADMIN" ? "MEMBER" : "ADMIN")
                    }
                    canRemove={!locked && !isSelf && canManage && canRemoveMember(ctx.role, m.role)}
                  />
                );
              })}
            </ul>
          </Card>

          {canManage && invitations.length > 0 && (
            <Card>
              <CardHeader title="Offene Einladungen" />
              <ul className="divide-y divide-zinc-100">
                {invitations.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{inv.email}</p>
                      <p className="text-xs text-zinc-500">
                        von {inv.invitedBy.name} · gültig bis {formatDate(inv.expiresAt)}
                      </p>
                    </div>
                    <Badge>{ROLE_LABEL[inv.role]}</Badge>
                    <RevokeButton slug={ctx.slug} id={inv.id} email={inv.email} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          {canManage && (
            <Card>
              <CardHeader
                title="Person einladen"
                description="Ohne E-Mail-Versand: du bekommst einen Link zum Weitergeben."
              />
              <div className="p-5">
                <InviteForm slug={ctx.slug} canInviteAdmins={ctx.role === "OWNER"} />
              </div>
            </Card>
          )}
          <Card className="p-5 text-sm text-zinc-600">
            <h2 className="mb-2 font-semibold text-zinc-900">Rollen</h2>
            <dl className="space-y-2">
              <div>
                <dt className="inline font-medium text-zinc-800">Mitglied:</dt>{" "}
                <dd className="inline">erfasst eigene Zeiten und sieht eigene Berichte.</dd>
              </div>
              <div>
                <dt className="inline font-medium text-zinc-800">Admin:</dt>{" "}
                <dd className="inline">verwaltet Projekte, Kunden und Mitglieder, sieht alle Zeiten und Beträge.</dd>
              </div>
              <div>
                <dt className="inline font-medium text-zinc-800">Inhaber:in:</dt>{" "}
                <dd className="inline">zusätzlich Tarif, Admins und Löschen des Workspaces.</dd>
              </div>
            </dl>
          </Card>
          {ctx.role !== "OWNER" && !locked && (
            <Card className="p-5">
              <LeaveButton slug={ctx.slug} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
