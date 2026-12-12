"use client";

import { useState, useTransition } from "react";
import { deleteEntryAction } from "@/app/w/[slug]/actions";
import { EntryForm } from "@/components/entry-form";
import type { ProjectOption } from "@/components/timer";
import { Badge, ColorDot } from "@/components/ui";
import { durationMinutes, formatDuration, toDateString, toTimeString } from "@/lib/time";

type Entry = {
  id: string;
  description: string;
  startedAt: Date;
  endedAt: Date | null;
  billable: boolean;
  user: { name: string };
  project: { id: string; name: string; color: string };
};

export function EntryRow({
  slug,
  entry,
  projects,
  canEdit,
  showUser,
}: {
  slug: string;
  entry: Entry;
  projects: ProjectOption[];
  canEdit: boolean;
  showUser: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const running = entry.endedAt === null;

  function remove() {
    if (!window.confirm("Diesen Eintrag wirklich löschen?")) return;
    startTransition(async () => {
      const result = await deleteEntryAction(slug, entry.id);
      if (result.error) setError(result.error);
    });
  }

  if (editing) {
    // Archivierte Projekte stehen nicht in der Auswahl: das aktuelle Projekt trotzdem anbieten.
    const options = projects.some((p) => p.id === entry.project.id)
      ? projects
      : [{ ...entry.project, clientName: null }, ...projects];
    return (
      <li className="bg-zinc-50 px-5 py-4">
        <EntryForm
          slug={slug}
          entryId={entry.id}
          projects={options}
          onDone={() => setEditing(false)}
          defaults={{
            projectId: entry.project.id,
            description: entry.description,
            date: toDateString(entry.startedAt),
            start: toTimeString(entry.startedAt),
            end: toTimeString(entry.endedAt!),
            billable: entry.billable,
          }}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <ColorDot color={entry.project.color} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-zinc-900">{entry.description || "Ohne Beschreibung"}</p>
          <p className="truncate text-xs text-zinc-500">
            {entry.project.name}
            {showUser && ` · ${entry.user.name}`}
          </p>
        </div>
      </div>
      {!entry.billable && <Badge>nicht abrechenbar</Badge>}
      <span className="text-sm text-zinc-500 tabular-nums">
        {toTimeString(entry.startedAt)}–{running ? "läuft" : toTimeString(entry.endedAt!)}
      </span>
      <span className="w-14 text-right text-sm font-medium tabular-nums">
        {running ? (
          <Badge color="green">läuft</Badge>
        ) : (
          formatDuration(durationMinutes(entry.startedAt, entry.endedAt!))
        )}
      </span>
      {canEdit && (
        <div className="flex gap-1">
          {!running && (
            <button
              onClick={() => setEditing(true)}
              className="rounded px-2 py-1 text-sm text-zinc-600 hover:bg-zinc-100"
              aria-label={`Eintrag ${entry.description || entry.project.name} bearbeiten`}
            >
              Bearbeiten
            </button>
          )}
          <button
            onClick={remove}
            disabled={pending}
            className="rounded px-2 py-1 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
            aria-label={`Eintrag ${entry.description || entry.project.name} löschen`}
          >
            Löschen
          </button>
        </div>
      )}
      {error && (
        <p className="w-full text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
