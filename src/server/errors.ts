/** Fachlicher Fehler mit einer Meldung, die der Nutzer sehen darf. */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "Dafür fehlen dir die Rechte.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/** Datensatz existiert nicht oder gehört zu einem anderen Workspace (bewusst nicht unterschieden). */
export class NotFoundError extends DomainError {
  constructor(message = "Nicht gefunden.") {
    super(message);
    this.name = "NotFoundError";
  }
}

/** Prisma meldet Verletzungen von Unique-Constraints mit dem Code P2002. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
