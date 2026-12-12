"use client";

import { useState, useTransition } from "react";
import { changeRoleAction, removeMemberAction } from "@/app/w/[slug]/actions";
import { initialState } from "@/components/forms";
import { Badge } from "@/components/ui";
import type { Role } from "@/generated/prisma/enums";
import { ROLE_LABEL } from "@/lib/permissions";

export function MemberRow({
  slug,
  member,
  isSelf,
  canChange,
  canRemove,
}: {
  slug: string;
  member: { id: string; role: Role; user: { name: string; email: string } };
  isSelf: boolean;
  canChange: boolean;
  canRemove: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function setRole(role: string) {
    const formData = new FormData();
    formData.set("role", role);
    startTransition(async () => {
      const result = await changeRoleAction(slug, member.id, initialState, formData);
      setError(result.error ?? null);
    });
  }

  function remove() {
    if (!window.confirm(`${member.user.name} aus dem Workspace entfernen? Erfasste Zeiten bleiben erhalten.`)) return;
    startTransition(async () => {
      const result = await removeMemberAction(slug, member.id);
      setError(result.error ?? null);
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-zinc-900">
          {member.user.name} {isSelf && <span className="font-normal text-zinc-500">(du)</span>}
        </p>
        <p className="truncate text-xs text-zinc-500">{member.user.email}</p>
      </div>
      {canChange ? (
        <select
          aria-label={`Rolle von ${member.user.name}`}
          value={member.role}
          disabled={pending}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-lg border-0 py-1 pr-8 pl-2 text-sm ring-1 ring-zinc-300"
        >
          <option value="MEMBER">Mitglied</option>
          <option value="ADMIN">Admin</option>
        </select>
      ) : (
        <Badge color={member.role === "OWNER" ? "brand" : member.role === "ADMIN" ? "amber" : "gray"}>
          {ROLE_LABEL[member.role]}
        </Badge>
      )}
      {canRemove && (
        <button
          onClick={remove}
          disabled={pending}
          className="rounded px-2 py-1 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          Entfernen
        </button>
      )}
      {error && (
        <p role="alert" className="w-full text-sm text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}
