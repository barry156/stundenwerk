"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { startTimerAction, stopTimerAction } from "@/app/w/[slug]/actions";
import { FormMessage, initialState, SubmitButton, useActionForm } from "./forms";
import { ColorDot, Input, Select } from "./ui";

export type ProjectOption = { id: string; name: string; color: string; clientName: string | null };
type Running = { startedAt: Date; description: string; project: { name: string; color: string } };

function elapsed(since: Date, now: number) {
  const seconds = Math.max(0, Math.floor((now - since.getTime()) / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function RunningTimer({ slug, running }: { slug: string; running: Running }) {
  const [now, setNow] = useState(() => Date.now());
  const [state, stop] = useActionState(async () => stopTimerAction(slug), initialState);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <form action={stop} className="flex flex-wrap items-center gap-4">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium text-zinc-900">
          <ColorDot color={running.project.color} /> {running.project.name}
        </p>
        <p className="truncate text-sm text-zinc-500">{running.description || "Ohne Beschreibung"}</p>
      </div>
      <p className="font-mono text-3xl font-semibold text-zinc-900 tabular-nums" aria-live="off">
        {elapsed(running.startedAt, now)}
      </p>
      <SubmitButton variant="danger" pendingText="Stoppt …">
        ■ Stoppen
      </SubmitButton>
      {state.error && (
        <div className="w-full">
          <FormMessage state={state} />
        </div>
      )}
    </form>
  );
}

function StartTimer({ slug, projects }: { slug: string; projects: ProjectOption[] }) {
  const { state, pending, formProps } = useActionForm(startTimerAction.bind(null, slug));

  if (projects.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        Es gibt noch keine aktiven Projekte.{" "}
        <Link href={`/w/${slug}/projekte`} className="text-brand-700 font-medium hover:underline">
          Projekt anlegen
        </Link>
      </p>
    );
  }

  return (
    <form {...formProps} className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="timer-description">
          Woran arbeitest du?
        </label>
        <Input
          id="timer-description"
          name="description"
          maxLength={200}
          placeholder="Woran arbeitest du?"
          className="sm:flex-1"
        />
        <label className="sr-only" htmlFor="timer-project">
          Projekt
        </label>
        <Select id="timer-project" name="projectId" required defaultValue="" className="sm:w-64">
          <option value="" disabled>
            Projekt wählen …
          </option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.clientName ? ` · ${p.clientName}` : ""}
            </option>
          ))}
        </Select>
        <SubmitButton pending={pending} pendingText="Startet …">
          ▶ Starten
        </SubmitButton>
      </div>
      {state.fieldErrors?.projectId && <p className="text-sm text-red-600">{state.fieldErrors.projectId}</p>}
      <FormMessage state={state} />
    </form>
  );
}

export function Timer({
  slug,
  running,
  projects,
}: {
  slug: string;
  running: Running | null;
  projects: ProjectOption[];
}) {
  return running ? <RunningTimer slug={slug} running={running} /> : <StartTimer slug={slug} projects={projects} />;
}
