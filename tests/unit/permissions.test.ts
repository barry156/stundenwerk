import { describe, expect, it } from "vitest";
import { can, canChangeRole, canEditEntry, canRemoveMember, hasRole } from "@/lib/permissions";
import { limitReached } from "@/lib/plans";

describe("Rollen", () => {
  it("ordnet die Rollen", () => {
    expect(hasRole("OWNER", "ADMIN")).toBe(true);
    expect(hasRole("MEMBER", "ADMIN")).toBe(false);
  });

  it("erlaubt Mitgliedern keine Verwaltung", () => {
    expect(can("MEMBER", "projects:manage")).toBe(false);
    expect(can("MEMBER", "entries:view-all")).toBe(false);
    expect(can("ADMIN", "projects:manage")).toBe(true);
    expect(can("ADMIN", "workspace:billing")).toBe(false);
    expect(can("OWNER", "workspace:delete")).toBe(true);
  });

  it("erlaubt eigene Einträge immer, fremde nur Admins", () => {
    expect(canEditEntry("MEMBER", "u1", "u1")).toBe(true);
    expect(canEditEntry("MEMBER", "u1", "u2")).toBe(false);
    expect(canEditEntry("ADMIN", "u1", "u2")).toBe(true);
  });

  it("schützt den Owner und begrenzt Admins", () => {
    expect(canChangeRole("OWNER", "MEMBER", "ADMIN")).toBe(true);
    expect(canChangeRole("ADMIN", "MEMBER", "ADMIN")).toBe(false);
    expect(canChangeRole("ADMIN", "ADMIN", "MEMBER")).toBe(false);
    expect(canChangeRole("OWNER", "OWNER", "MEMBER")).toBe(false);
    expect(canRemoveMember("ADMIN", "MEMBER")).toBe(true);
    expect(canRemoveMember("ADMIN", "ADMIN")).toBe(false);
    expect(canRemoveMember("OWNER", "OWNER")).toBe(false);
  });
});

describe("Tarifgrenzen", () => {
  it("begrenzt den Free-Tarif", () => {
    expect(limitReached("FREE", "activeProjects", 2)).toBe(false);
    expect(limitReached("FREE", "activeProjects", 3)).toBe(true);
    expect(limitReached("PRO", "activeProjects", 500)).toBe(false);
  });
});
