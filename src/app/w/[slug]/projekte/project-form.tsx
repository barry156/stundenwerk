"use client";

import { createProjectAction, updateProjectAction } from "@/app/w/[slug]/actions";
import { errorProps, FormMessage, SubmitButton, useActionForm } from "@/components/forms";
import { Field, Input, Select } from "@/components/ui";

export type ProjectDefaults = {
  name: string;
  clientId: string;
  color: string;
  billable: boolean;
  hourlyRate: string;
  budgetHours: string;
};

export const COLORS = ["#2563eb", "#db2777", "#16a34a", "#f59e0b", "#7c3aed", "#0891b2", "#dc2626", "#71717a"];

export function ProjectForm({
  slug,
  clients,
  defaults,
  projectId,
  onDone,
}: {
  slug: string;
  clients: { id: string; name: string }[];
  defaults: ProjectDefaults;
  projectId?: string;
  onDone?: () => void;
}) {
  const action = projectId ? updateProjectAction.bind(null, slug, projectId) : createProjectAction.bind(null, slug);
  const { state, pending, formProps } = useActionForm(action, { resetOnSuccess: !projectId, onSuccess: onDone });
  const id = (name: string) => `${projectId ?? "new"}-project-${name}`;

  return (
    <form {...formProps} className="space-y-4">
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-6">
        <Field label="Name" htmlFor={id("name")} error={state.fieldErrors?.name} className="sm:col-span-3">
          <Input
            id={id("name")}
            name="name"
            required
            maxLength={80}
            defaultValue={defaults.name}
            {...errorProps(state, "name", id("name"))}
          />
        </Field>
        <Field label="Kunde" htmlFor={id("clientId")} className="sm:col-span-3">
          <Select id={id("clientId")} name="clientId" defaultValue={defaults.clientId}>
            <option value="">Ohne Kunde</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Stundensatz (€)"
          htmlFor={id("hourlyRate")}
          error={state.fieldErrors?.hourlyRate}
          className="sm:col-span-2"
        >
          <Input
            id={id("hourlyRate")}
            name="hourlyRate"
            inputMode="decimal"
            placeholder="z. B. 85"
            defaultValue={defaults.hourlyRate}
            {...errorProps(state, "hourlyRate", id("hourlyRate"))}
          />
        </Field>
        <Field
          label="Budget (Stunden)"
          htmlFor={id("budgetHours")}
          error={state.fieldErrors?.budgetHours}
          hint="Leer = ohne Budget"
          className="sm:col-span-2"
        >
          <Input
            id={id("budgetHours")}
            name="budgetHours"
            inputMode="decimal"
            defaultValue={defaults.budgetHours}
            {...errorProps(state, "budgetHours", id("budgetHours"))}
          />
        </Field>
        <fieldset className="sm:col-span-2">
          <legend className="mb-1 block text-sm font-medium text-zinc-700">Farbe</legend>
          <div className="flex flex-wrap gap-2 pt-1">
            {COLORS.map((color) => (
              <label key={color} className="cursor-pointer">
                <input
                  type="radio"
                  name="color"
                  value={color}
                  defaultChecked={color === defaults.color}
                  className="peer sr-only"
                />
                <span
                  className="peer-focus-visible:ring-brand-600 block size-6 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-zinc-900 peer-focus-visible:ring-2"
                  style={{ backgroundColor: color }}
                />
                <span className="sr-only">{color}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <label className="flex items-center gap-2 text-sm text-zinc-700">
        <input type="checkbox" name="billable" defaultChecked={defaults.billable} className="accent-brand-600 size-4" />
        Zeiten auf diesem Projekt sind standardmäßig abrechenbar
      </label>
      <div className="flex gap-2">
        <SubmitButton pending={pending}>{projectId ? "Speichern" : "Projekt anlegen"}</SubmitButton>
        {projectId && onDone && (
          <button type="button" onClick={onDone} className="px-3 text-sm text-zinc-600 hover:text-zinc-900">
            Abbrechen
          </button>
        )}
      </div>
    </form>
  );
}
