"use client";

import { useState } from "react";
import { inviteAction } from "@/app/w/[slug]/actions";
import { errorProps, FormMessage, SubmitButton, useActionForm } from "@/components/forms";
import { Field, Input, Select } from "@/components/ui";

export function InviteForm({ slug, canInviteAdmins }: { slug: string; canInviteAdmins: boolean }) {
  const { state, pending, formProps } = useActionForm(inviteAction.bind(null, slug), { resetOnSuccess: true });
  const [copied, setCopied] = useState(false);
  const link = state.token ? `${window.location.origin}/einladung/${state.token}` : null;

  return (
    <div className="space-y-4">
      <form {...formProps} className="space-y-4">
        <FormMessage state={state} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="E-Mail-Adresse"
            htmlFor="invite-email"
            error={state.fieldErrors?.email}
            className="sm:col-span-2"
          >
            <Input
              id="invite-email"
              name="email"
              type="email"
              required
              {...errorProps(state, "email", "invite-email")}
            />
          </Field>
          <Field label="Rolle" htmlFor="invite-role">
            <Select id="invite-role" name="role" defaultValue="MEMBER">
              <option value="MEMBER">Mitglied</option>
              {canInviteAdmins && <option value="ADMIN">Admin</option>}
            </Select>
          </Field>
        </div>
        <SubmitButton pending={pending}>Einladungslink erstellen</SubmitButton>
      </form>

      {link && (
        <div className="rounded-lg bg-emerald-50 p-4 text-sm" role="status">
          <p className="font-medium text-emerald-900">
            Einladung erstellt. Schicke diesen Link an die Person (7 Tage gültig):
          </p>
          <div className="mt-2 flex gap-2">
            <Input
              readOnly
              value={link}
              aria-label="Einladungslink"
              onFocus={(e) => e.currentTarget.select()}
              className="font-mono text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              }}
              className="shrink-0 rounded-lg bg-white px-3 text-sm font-medium ring-1 ring-emerald-200 hover:bg-emerald-100"
            >
              {copied ? "Kopiert" : "Kopieren"}
            </button>
          </div>
          <p className="mt-2 text-xs text-emerald-800">
            Der Link wird nur jetzt angezeigt. Gespeichert ist nur ein Hash davon.
          </p>
        </div>
      )}
    </div>
  );
}
