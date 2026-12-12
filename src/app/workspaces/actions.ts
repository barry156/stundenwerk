"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/forms";
import { fieldErrors, workspaceSchema } from "@/lib/validation";
import { DomainError } from "@/server/errors";
import { acceptInvitation } from "@/server/members";
import { requireUser } from "@/server/session";
import { createWorkspace } from "@/server/workspaces";

export async function createWorkspaceAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = workspaceSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  let slug: string;
  try {
    ({ slug } = await createWorkspace(user.id, parsed.data.name));
  } catch (error) {
    if (error instanceof DomainError) return { error: error.message };
    throw error;
  }
  redirect(`/w/${slug}`);
}

export async function acceptInvitationAction(token: string): Promise<ActionState> {
  const user = await requireUser();
  let slug: string;
  try {
    slug = await acceptInvitation(user, token);
  } catch (error) {
    if (error instanceof DomainError) return { error: error.message };
    throw error;
  }
  redirect(`/w/${slug}`);
}
