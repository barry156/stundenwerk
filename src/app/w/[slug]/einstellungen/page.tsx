import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, CardHeader, PageHeader, cn } from "@/components/ui";
import type { Plan } from "@/generated/prisma/enums";
import { isDemoWorkspace } from "@/lib/demo";
import { can } from "@/lib/permissions";
import { PLAN_LIMITS } from "@/lib/plans";
import { requireWorkspace } from "@/server/tenant";
import { DeleteForm, PlanButton, RenameForm } from "./settings-forms";

export const metadata: Metadata = { title: "Einstellungen" };

const PLANS: { plan: Plan; name: string; price: string; features: string[] }[] = [
  {
    plan: "FREE",
    name: "Free",
    price: "0 €",
    features: [
      `${PLAN_LIMITS.FREE.activeProjects} aktive Projekte`,
      `${PLAN_LIMITS.FREE.members} Mitglieder`,
      "Berichte und CSV-Export",
    ],
  },
  {
    plan: "PRO",
    name: "Pro",
    price: "9 € pro Person/Monat",
    features: ["Unbegrenzt viele Projekte", `bis ${PLAN_LIMITS.PRO.members} Mitglieder`, "Berichte und CSV-Export"],
  },
];

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  if (!can(ctx.role, "members:manage")) notFound();
  const locked = isDemoWorkspace(ctx.slug);
  const isOwner = ctx.role === "OWNER" && !locked;

  return (
    <>
      <PageHeader title="Einstellungen" />
      <div className="max-w-3xl space-y-6">
        <Card>
          <CardHeader title="Workspace" description={`Kurzname in der Adresse: ${ctx.slug}`} />
          <div className="p-5">
            {locked ? (
              <p className="text-sm text-zinc-500">Der Name des Demo-Workspaces kann nicht geändert werden.</p>
            ) : (
              <RenameForm slug={ctx.slug} name={ctx.name} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Tarif"
            description="Portfolio-Demo: Es gibt keinen Zahlungsanbieter, der Wechsel ist sofort und kostenlos. Die Grenzen werden aber wirklich geprüft."
          />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {PLANS.map((p) => {
              const current = ctx.plan === p.plan;
              return (
                <div
                  key={p.plan}
                  className={cn("rounded-xl p-5 ring-1", current ? "bg-brand-50/50 ring-brand-600" : "ring-zinc-200")}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">{p.name}</h3>
                    {current && <Badge color="brand">aktuell</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-zinc-500">{p.price}</p>
                  <ul className="mt-4 space-y-1 text-sm text-zinc-700">
                    {p.features.map((f) => (
                      <li key={f}>✓ {f}</li>
                    ))}
                  </ul>
                  {!current && isOwner && (
                    <div className="mt-4">
                      <PlanButton
                        slug={ctx.slug}
                        plan={p.plan}
                        label={p.plan === "PRO" ? "Zu Pro wechseln" : "Zu Free wechseln"}
                        variant={p.plan === "PRO" ? "primary" : "secondary"}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {!isOwner && (
            <p className="px-5 pb-5 text-sm text-zinc-500">
              {locked
                ? "Im Demo-Workspace sind Tarif und Löschen gesperrt. Lege einen eigenen Workspace an, um sie auszuprobieren."
                : "Nur die Inhaberin oder der Inhaber kann den Tarif ändern."}
            </p>
          )}
        </Card>

        {isOwner && (
          <Card className="ring-red-200">
            <CardHeader
              title="Workspace löschen"
              description="Löscht alle Projekte, Kunden, Zeiten und Mitgliedschaften. Das kann nicht rückgängig gemacht werden."
            />
            <div className="p-5">
              <DeleteForm slug={ctx.slug} />
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
