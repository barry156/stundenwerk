import type { Role } from "@/generated/prisma/enums";

/** Rangfolge der Rollen: höhere Zahl = mehr Rechte. */
const RANK: Record<Role, number> = { MEMBER: 1, ADMIN: 2, OWNER: 3 };

export function hasRole(role: Role, minimum: Role): boolean {
  return RANK[role] >= RANK[minimum];
}

export type Action =
  | "projects:manage" // Projekte und Kunden anlegen, ändern, archivieren
  | "members:manage" // einladen, Rollen ändern, entfernen
  | "entries:view-all" // Zeiten aller Mitglieder sehen
  | "entries:edit-all" // Zeiten anderer Mitglieder ändern
  | "reports:view-all" // Berichte über das ganze Team inkl. Beträge
  | "workspace:billing" // Tarif wechseln
  | "workspace:delete";

const MINIMUM_ROLE: Record<Action, Role> = {
  "projects:manage": "ADMIN",
  "members:manage": "ADMIN",
  "entries:view-all": "ADMIN",
  "entries:edit-all": "ADMIN",
  "reports:view-all": "ADMIN",
  "workspace:billing": "OWNER",
  "workspace:delete": "OWNER",
};

export function can(role: Role, action: Action): boolean {
  return hasRole(role, MINIMUM_ROLE[action]);
}

/** Eigene Einträge darf jede Person bearbeiten, fremde nur Admins und Owner. */
export function canEditEntry(role: Role, actorId: string, entryUserId: string): boolean {
  return actorId === entryUserId || can(role, "entries:edit-all");
}

/**
 * Wer darf wem welche Rolle geben? Admins verwalten nur Mitglieder,
 * nur der Owner vergibt oder entzieht die Admin-Rolle. Die Owner-Rolle selbst
 * wird hier nicht vergeben (genau ein Owner pro Workspace).
 */
export function canChangeRole(actorRole: Role, targetRole: Role, newRole: Role): boolean {
  if (targetRole === "OWNER" || newRole === "OWNER") return false;
  if (actorRole === "OWNER") return true;
  if (actorRole === "ADMIN") return targetRole === "MEMBER" && newRole === "MEMBER";
  return false;
}

export function canRemoveMember(actorRole: Role, targetRole: Role): boolean {
  if (targetRole === "OWNER") return false;
  if (actorRole === "OWNER") return true;
  return actorRole === "ADMIN" && targetRole === "MEMBER";
}

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Inhaber:in",
  ADMIN: "Admin",
  MEMBER: "Mitglied",
};
