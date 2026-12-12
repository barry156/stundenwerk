"use client";

import { useState, useTransition } from "react";
import { archiveProjectAction } from "@/app/w/[slug]/actions";
import { Badge, ColorDot, Progress } from "@/components/ui";
import { formatEuro } from "@/lib/money";
import { formatDuration } from "@/lib/time";
import { ProjectForm } from "./project-form";

type Project = {
  id: string;
  name: string;
  color: string;
  billable: boolean;
  hourlyRateCents: number;
  budgetMinutes: number | null;
  archivedAt: Date | null;
  clientId: string | null;
  clientName: string | null;
  trackedMinutes: number;
};

export function ProjectRow({
  slug,
  project,
  clients,
  canManage,
}: {
  slug: string;
  project: Project;
  clients: { id: string; name: string }[];
  canManage: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const archived = project.archivedAt !== null;

  function toggleArchive() {
    startTransition(async () => {
      const result = await archiveProjectAction(slug, project.id, !archived);
      setError(result.error ?? null);
    });
  }

  if (editing) {
    return (
      <li className="bg-zinc-50 px-5 py-4">
        <ProjectForm
          slug={slug}
          clients={clients}
          projectId={project.id}
          onDone={() => setEditing(false)}
          defaults={{
            name: project.name,
            clientId: project.clientId ?? "",
            color: project.color,
            billable: project.billable,
            hourlyRate: (project.hourlyRateCents / 100).toLocaleString("de-DE"),
            budgetHours: project.budgetMinutes ? String(project.budgetMinutes / 60).replace(".", ",") : "",
          }}
        />
      </li>
    );
  }

  return (
    <li className={`flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 ${archived ? "opacity-60" : ""}`}>
      <div className="flex min-w-48 flex-1 items-center gap-3">
        <ColorDot color={project.color} />
        <div className="min-w-0">
          <p className="truncate font-medium text-zinc-900">{project.name}</p>
          <p className="truncate text-sm text-zinc-500">{project.clientName ?? "Ohne Kunde"}</p>
        </div>
        {archived && <Badge>archiviert</Badge>}
      </div>
      <dl className="flex items-center gap-6 text-sm">
        <div className="w-20">
          <dt className="text-xs text-zinc-500">Erfasst</dt>
          <dd className="text-zinc-900 tabular-nums">{formatDuration(project.trackedMinutes)} h</dd>
        </div>
        <div className="w-20">
          <dt className="text-xs text-zinc-500">Satz</dt>
          <dd className="text-zinc-900 tabular-nums">
            {project.billable ? formatEuro(project.hourlyRateCents) : "intern"}
          </dd>
        </div>
        <div className="w-28">
          <dt className="text-xs text-zinc-500">Budget</dt>
          <dd>
            {project.budgetMinutes ? (
              <Progress
                value={project.trackedMinutes / project.budgetMinutes}
                label={`Budget ${project.name}: ${formatDuration(project.trackedMinutes)} von ${formatDuration(project.budgetMinutes)} Stunden`}
              />
            ) : (
              <span className="text-zinc-400">–</span>
            )}
          </dd>
        </div>
      </dl>
      {canManage && (
        <div className="flex gap-1">
          {!archived && (
            <button
              onClick={() => setEditing(true)}
              className="rounded px-2 py-1 text-sm text-zinc-600 hover:bg-zinc-100"
            >
              Bearbeiten
            </button>
          )}
          <button
            onClick={toggleArchive}
            disabled={pending}
            className="rounded px-2 py-1 text-sm text-zinc-600 hover:bg-zinc-100 disabled:opacity-50"
          >
            {archived ? "Wiederherstellen" : "Archivieren"}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="w-full text-sm text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}
