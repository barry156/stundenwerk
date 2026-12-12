import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { can } from "@/lib/permissions";
import { PLAN_LIMITS } from "@/lib/plans";
import { listClients, listProjects } from "@/server/projects";
import { requireWorkspace } from "@/server/tenant";
import { ClientList } from "./clients";
import { ProjectForm } from "./project-form";
import { ProjectRow } from "./project-row";

export const metadata: Metadata = { title: "Projekte" };

export default async function ProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ archiv?: string }>;
}) {
  const { slug } = await params;
  const showArchived = (await searchParams).archiv === "1";
  const ctx = await requireWorkspace(slug);
  const canManage = can(ctx.role, "projects:manage");
  const [projects, clients] = await Promise.all([
    listProjects(ctx, { includeArchived: showArchived }),
    listClients(ctx),
  ]);
  const activeCount = projects.filter((p) => !p.archivedAt).length;
  const limit = PLAN_LIMITS[ctx.plan].activeProjects;

  return (
    <>
      <PageHeader
        title="Projekte"
        description={
          Number.isFinite(limit)
            ? `${activeCount} von ${limit} aktiven Projekten im Free-Tarif.`
            : `${activeCount} aktive Projekte.`
        }
        action={
          <Link
            href={showArchived ? `/w/${ctx.slug}/projekte` : `/w/${ctx.slug}/projekte?archiv=1`}
            className="text-brand-700 text-sm font-medium hover:underline"
          >
            {showArchived ? "Archivierte ausblenden" : "Archivierte anzeigen"}
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            {projects.length === 0 ? (
              <EmptyState title="Noch keine Projekte">
                {canManage ? "Lege rechts dein erstes Projekt an." : "Admins können Projekte anlegen."}
              </EmptyState>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {projects.map((project) => (
                  <ProjectRow
                    key={project.id}
                    slug={ctx.slug}
                    project={project}
                    clients={clients}
                    canManage={canManage}
                  />
                ))}
              </ul>
            )}
          </Card>
          {canManage && (
            <Card>
              <CardHeader title="Neues Projekt" />
              <div className="p-5">
                <ProjectForm
                  slug={ctx.slug}
                  clients={clients}
                  defaults={{
                    name: "",
                    clientId: "",
                    color: "#2563eb",
                    billable: true,
                    hourlyRate: "",
                    budgetHours: "",
                  }}
                />
              </div>
            </Card>
          )}
        </div>
        <Card className="self-start">
          <CardHeader title="Kunden" />
          <ClientList slug={ctx.slug} clients={clients} canManage={canManage} />
        </Card>
      </div>
    </>
  );
}
