"use client";

import { createEntryAction, updateEntryAction } from "@/app/w/[slug]/actions";
import { errorProps, FormMessage, SubmitButton, useActionForm } from "./forms";
import { Field, Input, Select } from "./ui";
import type { ProjectOption } from "./timer";

export type EntryDefaults = {
  projectId: string;
  description: string;
  date: string;
  start: string;
  end: string;
  billable: boolean;
};

/** Formular zum Nachtragen (ohne entryId) oder Bearbeiten eines Eintrags. */
export function EntryForm({
  slug,
  projects,
  defaults,
  entryId,
  onDone,
}: {
  slug: string;
  projects: (ProjectOption & { billable?: boolean })[];
  defaults: EntryDefaults;
  entryId?: string;
  onDone?: () => void;
}) {
  const bound = entryId ? updateEntryAction.bind(null, slug, entryId) : createEntryAction.bind(null, slug);
  const { state, pending, formProps } = useActionForm(bound, { resetOnSuccess: !entryId, onSuccess: onDone });
  const id = (name: string) => `${entryId ?? "new"}-${name}`;

  return (
    <form {...formProps} className="space-y-4">
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-6">
        <Field label="Projekt" htmlFor={id("projectId")} error={state.fieldErrors?.projectId} className="sm:col-span-3">
          <Select
            id={id("projectId")}
            name="projectId"
            defaultValue={defaults.projectId}
            required
            {...errorProps(state, "projectId", id("projectId"))}
          >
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
        </Field>
        <Field
          label="Beschreibung"
          htmlFor={id("description")}
          error={state.fieldErrors?.description}
          className="sm:col-span-3"
        >
          <Input id={id("description")} name="description" maxLength={200} defaultValue={defaults.description} />
        </Field>
        <Field label="Datum" htmlFor={id("date")} error={state.fieldErrors?.date} className="sm:col-span-2">
          <Input
            id={id("date")}
            name="date"
            type="date"
            required
            defaultValue={defaults.date}
            {...errorProps(state, "date", id("date"))}
          />
        </Field>
        <Field label="Von" htmlFor={id("start")} error={state.fieldErrors?.start} className="sm:col-span-1">
          <Input
            id={id("start")}
            name="start"
            type="time"
            required
            defaultValue={defaults.start}
            {...errorProps(state, "start", id("start"))}
          />
        </Field>
        <Field label="Bis" htmlFor={id("end")} error={state.fieldErrors?.end} className="sm:col-span-1">
          <Input
            id={id("end")}
            name="end"
            type="time"
            required
            defaultValue={defaults.end}
            {...errorProps(state, "end", id("end"))}
          />
        </Field>
        <div className="flex items-end sm:col-span-2">
          <label className="flex items-center gap-2 pb-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              name="billable"
              defaultChecked={defaults.billable}
              className="accent-brand-600 size-4 rounded border-zinc-300"
            />
            Abrechenbar
          </label>
        </div>
      </div>
      <div className="flex gap-2">
        <SubmitButton pending={pending}>{entryId ? "Speichern" : "Eintrag hinzufügen"}</SubmitButton>
        {onDone && entryId && (
          <button type="button" onClick={onDone} className="px-3 text-sm text-zinc-600 hover:text-zinc-900">
            Abbrechen
          </button>
        )}
      </div>
    </form>
  );
}
