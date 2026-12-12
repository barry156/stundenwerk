"use client";

import { useActionState } from "react";
import { FormMessage, initialState, SubmitButton } from "@/components/forms";
import { acceptInvitationAction } from "@/app/workspaces/actions";

export function AcceptButton({ token }: { token: string }) {
  const [state, action] = useActionState(async () => acceptInvitationAction(token), initialState);
  return (
    <form action={action} className="space-y-3">
      <FormMessage state={state} />
      <SubmitButton className="w-full" pendingText="Wird angenommen …">
        Einladung annehmen
      </SubmitButton>
    </form>
  );
}
