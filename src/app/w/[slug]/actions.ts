"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/forms";
import type { Plan } from "@/generated/prisma/enums";
import {
  clientSchema,
  entrySchema,
  fieldErrors,
  invitationSchema,
  projectSchema,
  roleSchema,
  timerSchema,
  workspaceSchema,
} from "@/lib/validation";
import * as entries from "@/server/entries";
import { DomainError } from "@/server/errors";
import * as members from "@/server/members";
import * as projects from "@/server/projects";
import { requireWorkspace } from "@/server/tenant";
import * as workspaces from "@/server/workspaces";

/**
 * Jede Action prüft selbst Anmeldung und Mitgliedschaft (requireWorkspace) –
 * Server Actions sind öffentliche Endpunkte, ein ausgeblendeter Button schützt nichts.
 * Fachliche Fehler werden als Meldung zurückgegeben, alles andere wird weitergeworfen.
 */
async function run(slug: string, fn: () => Promise<void | ActionState>): Promise<ActionState> {
  try {
    const result = await fn();
    revalidatePath(`/w/${slug}`, "layout");
    return result ?? { ok: true };
  } catch (error) {
    if (error instanceof DomainError) return { error: error.message };
    throw error;
  }
}

const checkbox = (formData: FormData, name: string) => formData.get(name) === "on";

// --- Timer und Zeiteinträge ---------------------------------------------------

export async function startTimerAction(slug: string, _: ActionState, formData: FormData) {
  const ctx = await requireWorkspace(slug);
  const parsed = timerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  return run(slug, async () => {
    await entries.startTimer(ctx, parsed.data);
  });
}

export async function stopTimerAction(slug: string) {
  const ctx = await requireWorkspace(slug);
  return run(slug, async () => {
    await entries.stopTimer(ctx);
  });
}

function parseEntry(formData: FormData) {
  return entrySchema.safeParse({
    projectId: formData.get("projectId"),
    description: formData.get("description") ?? "",
    date: formData.get("date"),
    start: formData.get("start"),
    end: formData.get("end"),
    billable: checkbox(formData, "billable"),
  });
}

export async function createEntryAction(slug: string, _: ActionState, formData: FormData) {
  const ctx = await requireWorkspace(slug);
  const parsed = parseEntry(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  return run(slug, async () => {
    await entries.createEntry(ctx, parsed.data);
    return { ok: true, message: "Eintrag gespeichert." };
  });
}

export async function updateEntryAction(slug: string, id: string, _: ActionState, formData: FormData) {
  const ctx = await requireWorkspace(slug);
  const parsed = parseEntry(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  return run(slug, async () => {
    await entries.updateEntry(ctx, id, parsed.data);
  });
}

export async function deleteEntryAction(slug: string, id: string) {
  const ctx = await requireWorkspace(slug);
  return run(slug, async () => {
    await entries.deleteEntry(ctx, id);
  });
}

// --- Projekte und Kunden ------------------------------------------------------

function parseProject(formData: FormData) {
  return projectSchema.safeParse({
    name: formData.get("name"),
    clientId: formData.get("clientId") ?? "",
    color: formData.get("color"),
    billable: checkbox(formData, "billable"),
    hourlyRate: formData.get("hourlyRate") ?? "",
    budgetHours: formData.get("budgetHours") ?? "",
  });
}

export async function createProjectAction(slug: string, _: ActionState, formData: FormData) {
  const ctx = await requireWorkspace(slug);
  const parsed = parseProject(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  return run(slug, async () => {
    await projects.createProject(ctx, parsed.data);
    return { ok: true, message: `Projekt „${parsed.data.name}“ angelegt.` };
  });
}

export async function updateProjectAction(slug: string, id: string, _: ActionState, formData: FormData) {
  const ctx = await requireWorkspace(slug);
  const parsed = parseProject(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  return run(slug, async () => {
    await projects.updateProject(ctx, id, parsed.data);
  });
}

export async function archiveProjectAction(slug: string, id: string, archived: boolean) {
  const ctx = await requireWorkspace(slug);
  return run(slug, async () => {
    await projects.setProjectArchived(ctx, id, archived);
  });
}

export async function createClientAction(slug: string, _: ActionState, formData: FormData) {
  const ctx = await requireWorkspace(slug);
  const parsed = clientSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  return run(slug, async () => {
    await projects.createClient(ctx, parsed.data.name);
    return { ok: true, message: `Kunde „${parsed.data.name}“ angelegt.` };
  });
}

export async function deleteClientAction(slug: string, id: string) {
  const ctx = await requireWorkspace(slug);
  return run(slug, async () => {
    await projects.deleteClient(ctx, id);
  });
}

// --- Team ---------------------------------------------------------------------

export async function inviteAction(slug: string, _: ActionState, formData: FormData) {
  const ctx = await requireWorkspace(slug);
  const parsed = invitationSchema.safeParse({ email: formData.get("email"), role: formData.get("role") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  return run(slug, async () => {
    const token = await members.createInvitation(ctx, parsed.data);
    // Kein E-Mail-Versand in dieser Demo: der Link wird einmalig angezeigt und kann geteilt werden.
    return { ok: true, token };
  });
}

export async function revokeInvitationAction(slug: string, id: string) {
  const ctx = await requireWorkspace(slug);
  return run(slug, async () => {
    await members.revokeInvitation(ctx, id);
  });
}

export async function changeRoleAction(slug: string, membershipId: string, _: ActionState, formData: FormData) {
  const ctx = await requireWorkspace(slug);
  const role = roleSchema.safeParse(formData.get("role"));
  if (!role.success) return { error: "Ungültige Rolle." };
  return run(slug, async () => {
    await members.changeRole(ctx, membershipId, role.data);
  });
}

export async function removeMemberAction(slug: string, membershipId: string) {
  const ctx = await requireWorkspace(slug);
  return run(slug, async () => {
    await members.removeMember(ctx, membershipId);
  });
}

export async function leaveWorkspaceAction(slug: string): Promise<ActionState> {
  const ctx = await requireWorkspace(slug);
  const result = await run(slug, async () => {
    await members.leaveWorkspace(ctx);
  });
  if (result.error) return result;
  redirect("/workspaces");
}

// --- Einstellungen ------------------------------------------------------------

export async function renameWorkspaceAction(slug: string, _: ActionState, formData: FormData) {
  const ctx = await requireWorkspace(slug);
  const parsed = workspaceSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  return run(slug, async () => {
    await workspaces.renameWorkspace(ctx, parsed.data.name);
    return { ok: true, message: "Gespeichert." };
  });
}

export async function changePlanAction(slug: string, plan: Plan) {
  const ctx = await requireWorkspace(slug);
  return run(slug, async () => {
    await workspaces.changePlan(ctx, plan);
  });
}

export async function deleteWorkspaceAction(slug: string, _: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireWorkspace(slug);
  try {
    await workspaces.deleteWorkspace(ctx, String(formData.get("confirmation") ?? ""));
  } catch (error) {
    if (error instanceof DomainError) return { error: error.message };
    throw error;
  }
  redirect("/workspaces");
}
